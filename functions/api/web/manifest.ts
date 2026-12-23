import { CfContext, jsonResponse } from '../_shared';

const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 262144;
const MAX_MANIFEST_BYTES = 65536;
const FETCH_TIMEOUT_MS = 6000;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.azure.com',
  'metadata',
  'instance-data',
]);

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa')
  ) {
    return true;
  }

  // IPv6 checks
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      host === '0:0:0:0:0:0:0:1' ||
      host === '0:0:0:0:0:0:0:0' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:') ||
      host.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  // Reject decimal/hex single-token numeric IP literals (e.g. 2130706433, 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return true;
  }

  // IPv4 checks
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b, c, d] = ipv4Match.slice(1).map((n) => Number(n));
    if ([a, b, c, d].some((n) => !Number.isFinite(n) || n < 0 || n > 255)) return true;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    ) {
      return true;
    }
  }

  // Require a dot in standard hostnames (blocks bare internal names like "redis", "db")
  if (!host.includes('.')) return true;

  return false;
}

function validatePublicHttpUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decodeBasicEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, code) => {
      const num = Number(code);
      return Number.isFinite(num) && num >= 32 && num <= 126 ? String.fromCharCode(num) : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeBasicEntities(val);
  }
  return attrs;
}

async function readTextLimited(res: Response, maxBytes: number): Promise<string> {
  const body = res.body;
  if (!body) {
    const txt = await res.text();
    return txt.slice(0, maxBytes);
  }
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let total = 0;
  let out = '';
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        const remaining = maxBytes - total;
        const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
        out += decoder.decode(slice, { stream: true });
        total += slice.byteLength;
      }
    }
    out += decoder.decode();
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancel error
    }
  }
  return out;
}

async function fetchWithSafeRedirects(
  initialUrl: URL,
  accept: string,
  signal: AbortSignal
): Promise<{ res: Response; finalUrl: URL } | null> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: accept,
        'User-Agent': 'Mozilla/5.0 (compatible; WebAppInspector/1.0)',
      },
      signal,
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) return null;
      const nextRaw = new URL(location, currentUrl).toString();
      const validated = validatePublicHttpUrl(nextRaw);
      if (!validated) return null;
      currentUrl = validated;
      continue;
    }
    return { res, finalUrl: currentUrl };
  }
  return null;
}

function checkFrameEmbeddable(headers: Headers): { embeddable: boolean; reason?: string } {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase().trim();
  if (xfo.includes('deny')) {
    return { embeddable: false, reason: 'X-Frame-Options: DENY' };
  }
  if (xfo.includes('sameorigin')) {
    return { embeddable: false, reason: 'X-Frame-Options: SAMEORIGIN' };
  }
  if (xfo.includes('allow-from')) {
    return { embeddable: false, reason: 'X-Frame-Options: ALLOW-FROM' };
  }

  const csp = headers.get('content-security-policy') || '';
  const faMatch = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i);
  if (faMatch) {
    const directive = faMatch[1].trim().toLowerCase();
    if (directive === "'none'") {
      return { embeddable: false, reason: "CSP frame-ancestors 'none'" };
    }
    const tokens = directive.split(/\s+/).filter(Boolean);
    const allowsAny = tokens.some((t) => t === '*' || t === 'https:' || t === 'http:');
    if (!allowsAny) {
      return { embeddable: false, reason: 'CSP frame-ancestors restricted' };
    }
  }

  return { embeddable: true };
}

function resolveSafeAssetUrl(href: string | undefined, baseUrl: URL): string {
  if (!href) return '';
  try {
    const resolved = new URL(href.trim(), baseUrl);
    return validatePublicHttpUrl(resolved.toString()) ? resolved.toString() : '';
  } catch {
    return '';
  }
}

export async function onRequestGet(context: CfContext): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const rawTarget = (reqUrl.searchParams.get('url') || '').trim();
  const validated = validatePublicHttpUrl(rawTarget);
  if (!validated) {
    return jsonResponse({ error: 'Only public http:// and https:// URLs are supported.' }, 400);
  }

  const hostFallbackTitle = validated.hostname.replace(/^www\./i, '');
  const faviconFallback = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(validated.hostname)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const fetched = await fetchWithSafeRedirects(
      validated,
      'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      controller.signal
    );
    if (!fetched) {
      return jsonResponse({
        url: validated.toString(),
        title: hostFallbackTitle,
        description: '',
        iconUrl: faviconFallback,
        embeddable: true,
        reachable: false,
      });
    }

    const { res, finalUrl } = fetched;
    const frameCheck = checkFrameEmbeddable(res.headers);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    let title = finalUrl.hostname.replace(/^www\./i, '');
    let description = '';
    let iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`;
    let manifestUrl = '';

    if (res.ok && (contentType.includes('text/html') || contentType.includes('application/xhtml') || !contentType)) {
      const html = await readTextLimited(res, MAX_HTML_BYTES);

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch?.[1]) {
        const cleaned = decodeBasicEntities(titleMatch[1]).slice(0, 80);
        if (cleaned) title = cleaned;
      }

      const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
      let ogTitle = '';
      let ogDesc = '';
      let ogImage = '';
      for (const tag of metaTags) {
        const attrs = parseAttributes(tag);
        const name = (attrs.name || '').toLowerCase();
        const prop = (attrs.property || '').toLowerCase();
        const content = attrs.content || '';
        if (!content) continue;
        if (name === 'description' && !description) description = content.slice(0, 200);
        if (name === 'application-name' && !ogTitle) ogTitle = content.slice(0, 64);
        if (prop === 'og:title' && !ogTitle) ogTitle = content.slice(0, 64);
        if (prop === 'og:description' && !ogDesc) ogDesc = content.slice(0, 200);
        if (prop === 'og:image' && !ogImage) ogImage = content;
      }
      if (!description && ogDesc) description = ogDesc;
      if (title === finalUrl.hostname.replace(/^www\./i, '') && ogTitle) title = ogTitle;

      const linkTags = html.match(/<link\b[^>]*>/gi) || [];
      let bestIcon = '';
      let bestIconScore = 0;
      for (const tag of linkTags) {
        const attrs = parseAttributes(tag);
        const rel = (attrs.rel || '').toLowerCase();
        const href = attrs.href || '';
        if (!href) continue;

        if (rel === 'manifest' && !manifestUrl) {
          manifestUrl = resolveSafeAssetUrl(href, finalUrl);
          continue;
        }

        if (rel.includes('apple-touch-icon') || rel.includes('icon')) {
          const resolved = resolveSafeAssetUrl(href, finalUrl);
          if (!resolved) continue;
          let score = rel.includes('apple-touch-icon') ? 100 : 20;
          const sizes = attrs.sizes || '';
          const sizeNum = parseInt(sizes.split('x')[0] || '0', 10);
          if (Number.isFinite(sizeNum) && sizeNum > 0) score += Math.min(sizeNum, 512);
          if (score > bestIconScore) {
            bestIconScore = score;
            bestIcon = resolved;
          }
        }
      }

      if (bestIcon) {
        iconUrl = bestIcon;
      } else if (ogImage) {
        const safeOg = resolveSafeAssetUrl(ogImage, finalUrl);
        if (safeOg) iconUrl = safeOg;
      }

      // Optionally read Web App Manifest for crisp PWA name & icon
      if (manifestUrl) {
        try {
          const mRes = await fetchWithSafeRedirects(
            new URL(manifestUrl),
            'application/manifest+json,application/json;q=0.9,*/*;q=0.5',
            controller.signal
          );
          if (mRes && mRes.res.ok) {
            const rawManifest = await readTextLimited(mRes.res, MAX_MANIFEST_BYTES);
            const parsed = JSON.parse(rawManifest) as {
              short_name?: unknown;
              name?: unknown;
              description?: unknown;
              icons?: Array<{ src?: unknown; sizes?: unknown }>;
            };
            if (typeof parsed.short_name === 'string' && parsed.short_name.trim()) {
              title = parsed.short_name.trim().slice(0, 48);
            } else if (typeof parsed.name === 'string' && parsed.name.trim()) {
              title = parsed.name.trim().slice(0, 48);
            }
            if (!description && typeof parsed.description === 'string' && parsed.description.trim()) {
              description = parsed.description.trim().slice(0, 200);
            }
            if (Array.isArray(parsed.icons) && parsed.icons.length > 0) {
              let bestManifestIcon = '';
              let bestSize = 0;
              for (const ic of parsed.icons) {
                if (!ic || typeof ic.src !== 'string') continue;
                const resolved = resolveSafeAssetUrl(ic.src, mRes.finalUrl);
                if (!resolved) continue;
                const sz = typeof ic.sizes === 'string' ? parseInt(ic.sizes.split('x')[0] || '0', 10) : 0;
                const score = Number.isFinite(sz) ? sz : 16;
                if (score >= bestSize) {
                  bestSize = score;
                  bestManifestIcon = resolved;
                }
              }
              if (bestManifestIcon) iconUrl = bestManifestIcon;
            }
          }
        } catch {
          // Ignore manifest parse/fetch failures
        }
      }
    }

    return jsonResponse(
      {
        url: finalUrl.toString(),
        title: title.slice(0, 64),
        description: description.slice(0, 200),
        iconUrl,
        manifestUrl: manifestUrl || undefined,
        embeddable: frameCheck.embeddable,
        frameBlockReason: frameCheck.reason,
        reachable: res.ok,
      },
      200,
      res.ok ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400' : 'no-store'
    );
  } catch {
    return jsonResponse({
      url: validated.toString(),
      title: hostFallbackTitle,
      description: '',
      iconUrl: faviconFallback,
      embeddable: true,
      reachable: false,
    });
  } finally {
    clearTimeout(timer);
  }
}
