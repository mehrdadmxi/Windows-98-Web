export interface ReaderBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote';
  text: string;
}

export interface ReaderLink {
  text: string;
  url: string;
}

export interface ReaderImage {
  src: string;
  alt: string;
}

export interface ReaderPayload {
  url: string;
  domain: string;
  title: string;
  siteName: string;
  description: string;
  iconUrl: string;
  heroImage: string;
  embeddable: boolean;
  frameBlockReason?: string;
  reachable: boolean;
  statusCode: number;
  dir: 'rtl' | 'ltr';
  blocks: ReaderBlock[];
  links: ReaderLink[];
  images: ReaderImage[];
}

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  iconUrl: string;
  source: 'web' | 'wiki-fa' | 'wiki-en';
}

const MAX_REDIRECTS = 4;
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.azure.com',
  'metadata',
  'instance-data',
]);

export function isPrivateOrBlockedHost(hostname: string): boolean {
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

  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      host === '0:0:0:0:0:0:0:1' ||
      host === '0:0:0:0:0:0:0:0' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:') ||
      host.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return true;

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

  if (!host.includes('.')) return true;
  return false;
}

export function validatePublicHttpUrl(raw: string): URL | null {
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

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&zwnj;/gi, '\u200c')
    .replace(/&zwj;/gi, '\u200d')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&hellip;/gi, '…')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

export function parseTagAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(tag)) !== null) {
    attrs[match[1].toLowerCase()] = decodeHtmlEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

export function resolveSafePublicUrl(href: string | undefined, baseUrl: URL): string {
  if (!href) return '';
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#') || /^(javascript|data|vbscript|mailto|tel):/i.test(trimmed)) {
    return '';
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    return validatePublicHttpUrl(resolved.toString()) ? resolved.toString() : '';
  } catch {
    return '';
  }
}

export async function readTextLimited(res: Response, maxBytes: number): Promise<string> {
  const body = res.body;
  if (!body) {
    return (await res.text()).slice(0, maxBytes);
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
      // ignore cancel errors
    }
  }
  return out;
}

export async function fetchWithSafeRedirects(
  initialUrl: URL,
  accept: string,
  signal: AbortSignal,
  userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
): Promise<{ res: Response; finalUrl: URL } | null> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: accept,
        'Accept-Language': 'fa,en-US;q=0.9,en;q=0.8',
        'User-Agent': userAgent,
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

export function checkFrameEmbeddable(headers: Headers): { embeddable: boolean; reason?: string } {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase().trim();
  if (xfo.includes('deny')) return { embeddable: false, reason: 'X-Frame-Options: DENY' };
  if (xfo.includes('sameorigin')) return { embeddable: false, reason: 'X-Frame-Options: SAMEORIGIN' };
  if (xfo.includes('allow-from')) return { embeddable: false, reason: 'X-Frame-Options: ALLOW-FROM' };

  const csp = headers.get('content-security-policy') || '';
  const faMatch = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i);
  if (faMatch) {
    const directive = faMatch[1].trim().toLowerCase();
    if (directive === "'none'") return { embeddable: false, reason: "CSP frame-ancestors 'none'" };
    const tokens = directive.split(/\s+/).filter(Boolean);
    const allowsAny = tokens.some((t) => t === '*' || t === 'https:' || t === 'http:');
    if (!allowsAny) return { embeddable: false, reason: 'CSP frame-ancestors restricted' };
  }
  return { embeddable: true };
}

function detectRtl(html: string, sampleText: string): 'rtl' | 'ltr' {
  const htmlDirMatch = html.match(/<html\b[^>]*\bdir\s*=\s*["']?(rtl|ltr)/i);
  if (htmlDirMatch) return htmlDirMatch[1].toLowerCase() === 'rtl' ? 'rtl' : 'ltr';
  const persianArabicChars = (sampleText.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) || []).length;
  const latinChars = (sampleText.match(/[A-Za-z]/g) || []).length;
  return persianArabicChars > latinChars * 0.4 && persianArabicChars >= 8 ? 'rtl' : 'ltr';
}

export function parseHtmlToReader(
  html: string,
  finalUrl: URL,
  headers: Headers,
  statusCode: number
): ReaderPayload {
  const domain = finalUrl.hostname.replace(/^www\./i, '');
  const frameCheck = checkFrameEmbeddable(headers);
  let title = domain;
  let siteName = domain;
  let description = '';
  let heroImage = '';
  let iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`;

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    const cleaned = decodeHtmlEntities(titleMatch[1]).slice(0, 140);
    if (cleaned) title = cleaned;
  }

  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = parseTagAttrs(tag);
    const name = (attrs.name || '').toLowerCase();
    const prop = (attrs.property || '').toLowerCase();
    const content = attrs.content || '';
    if (!content) continue;
    if (name === 'description' && !description) description = content.slice(0, 320);
    if (prop === 'og:description' && !description) description = content.slice(0, 320);
    if (prop === 'og:site_name' && siteName === domain) siteName = content.slice(0, 64);
    if (prop === 'og:title' && title === domain) title = content.slice(0, 140);
    if ((prop === 'og:image' || name === 'twitter:image') && !heroImage) {
      heroImage = resolveSafePublicUrl(content, finalUrl);
    }
  }

  let bestIconScore = 0;
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const attrs = parseTagAttrs(tag);
    const rel = (attrs.rel || '').toLowerCase();
    const href = attrs.href || '';
    if (!href) continue;
    if (rel.includes('apple-touch-icon') || rel.includes('icon')) {
      const resolved = resolveSafePublicUrl(href, finalUrl);
      if (!resolved) continue;
      let score = rel.includes('apple-touch-icon') ? 100 : 20;
      const sz = parseInt((attrs.sizes || '').split('x')[0] || '0', 10);
      if (Number.isFinite(sz) && sz > 0) score += Math.min(sz, 512);
      if (score > bestIconScore) {
        bestIconScore = score;
        iconUrl = resolved;
      }
    }
  }

  // Strip noise before extracting structured blocks & links
  const cleanedBodySource = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

  // Prefer <article> or <main> if large enough, else full <body>
  let bodyHtml = cleanedBodySource;
  const bodyMatch = cleanedBodySource.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch?.[1]) bodyHtml = bodyMatch[1];

  const mainCandidate =
    bodyHtml.match(/<article\b[^>]*>([\s\S]{300,}?)<\/article>/i)?.[1] ||
    bodyHtml.match(/<main\b[^>]*>([\s\S]{300,}?)<\/main>/i)?.[1];
  const contentHtml = mainCandidate || bodyHtml;

  // Extract ordered blocks (pure plain text — zero HTML injection!)
  const blocks: ReaderBlock[] = [];
  const seenText = new Set<string>();
  const blockRe = /<(h1|h2|h3|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let bm: RegExpExecArray | null;
  while ((bm = blockRe.exec(contentHtml)) !== null && blocks.length < 140) {
    const tag = bm[1].toLowerCase();
    const text = stripTags(bm[2]);
    if (!text) continue;
    const minLen = tag === 'li' ? 12 : tag.startsWith('h') ? 2 : 18;
    if (text.length < minLen || text.length > 1800) continue;
    if (seenText.has(text)) continue;
    seenText.add(text);
    const type: ReaderBlock['type'] =
      tag === 'blockquote' ? 'quote' : (tag as ReaderBlock['type']);
    blocks.push({ type, text });
  }

  // Fallback if page had minimal semantic tags
  if (blocks.length === 0) {
    const fallbackText = stripTags(contentHtml).slice(0, 2400);
    if (fallbackText) {
      blocks.push({ type: 'p', text: fallbackText });
    }
  }

  // Extract clickable public links for continuous in-site browsing
  const links: ReaderLink[] = [];
  const seenUrls = new Set<string>();
  const linkRe = /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))[^>]*>([\s\S]*?)<\/a>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = linkRe.exec(bodyHtml)) !== null && links.length < 60) {
    const rawHref = lm[1] ?? lm[2] ?? lm[3] ?? '';
    const resolved = resolveSafePublicUrl(rawHref, finalUrl);
    if (!resolved || resolved === finalUrl.toString()) continue;
    if (seenUrls.has(resolved)) continue;
    const label = stripTags(lm[4]).slice(0, 90);
    if (!label || label.length < 2) continue;
    seenUrls.add(resolved);
    links.push({ text: label, url: resolved });
  }

  // Extract safe public images
  const images: ReaderImage[] = [];
  const seenImgs = new Set<string>();
  if (heroImage) seenImgs.add(heroImage);
  const imgRe = /<img\b[^>]*>/gi;
  let im: RegExpExecArray | null;
  while ((im = imgRe.exec(contentHtml)) !== null && images.length < 10) {
    const attrs = parseTagAttrs(im[0]);
    const rawSrc = attrs.src || attrs['data-src'] || '';
    const src = resolveSafePublicUrl(rawSrc, finalUrl);
    if (!src || seenImgs.has(src)) continue;
    if (/\.svg(\?|$)|favicon|pixel|spacer|1x1|tracking|logo/i.test(src)) continue;
    seenImgs.add(src);
    images.push({ src, alt: (attrs.alt || '').slice(0, 120) });
  }

  const sampleText = `${title} ${description} ${blocks.slice(0, 6).map((b) => b.text).join(' ')}`;
  const dir = detectRtl(html, sampleText);

  return {
    url: finalUrl.toString(),
    domain,
    title,
    siteName,
    description,
    iconUrl,
    heroImage,
    embeddable: frameCheck.embeddable,
    frameBlockReason: frameCheck.reason,
    reachable: statusCode >= 200 && statusCode < 400,
    statusCode,
    dir,
    blocks,
    links,
    images,
  };
}

function unwrapDuckDuckGoUrl(rawHref: string): string {
  try {
    const normalized = rawHref.startsWith('//') ? `https:${rawHref}` : rawHref;
    const parsed = new URL(normalized, 'https://duckduckgo.com');
    const uddg = parsed.searchParams.get('uddg');
    const target = uddg ? decodeURIComponent(uddg) : normalized;
    if (/duckduckgo\.com\/y\.js|bing\.com\/aclick/i.test(target)) return '';
    return validatePublicHttpUrl(target) ? target : '';
  } catch {
    return '';
  }
}

export function parseDuckDuckGoHtml(html: string, maxResults = 15): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const seen = new Set<string>();
  const chunks = html.split(/class="result__body"|class='result__body'/i).slice(1);

  for (const chunk of chunks) {
    if (results.length >= maxResults) break;
    const anchorMatch = chunk.match(
      /<a\b[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
    );
    if (!anchorMatch) continue;
    const targetUrl = unwrapDuckDuckGoUrl(anchorMatch[1]);
    if (!targetUrl || seen.has(targetUrl)) continue;
    const title = stripTags(anchorMatch[2]).slice(0, 120);
    if (!title) continue;

    const snippetMatch = chunk.match(
      /class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div)>/i
    );
    const snippet = snippetMatch ? stripTags(snippetMatch[1]).slice(0, 260) : '';
    let domain = '';
    try {
      domain = new URL(targetUrl).hostname.replace(/^www\./i, '');
    } catch {
      continue;
    }

    seen.add(targetUrl);
    results.push({
      title,
      url: targetUrl,
      snippet,
      domain,
      iconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`,
      source: 'web',
    });
  }
  return results;
}

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_MAX = 80;
const READER_CACHE_TTL_MS = 5 * 60 * 1000;
const READER_CACHE_MAX = 60;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const searchMemoryCache = new Map<string, CacheEntry<WebSearchResult[]>>();
const searchInFlight = new Map<string, Promise<WebSearchResult[]>>();
const readerMemoryCache = new Map<string, CacheEntry<ReaderPayload>>();

function readTtlCache<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  // Refresh LRU order
  map.delete(key);
  map.set(key, entry);
  return entry.value;
}

function writeTtlCache<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number, maxSize: number): void {
  if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function getCachedReader(url: string): ReaderPayload | null {
  return readTtlCache(readerMemoryCache, url);
}

export function setCachedReader(url: string, payload: ReaderPayload): void {
  writeTtlCache(readerMemoryCache, url, payload, READER_CACHE_TTL_MS, READER_CACHE_MAX);
}

export async function runLiveWebSearch(query: string, signal: AbortSignal): Promise<WebSearchResult[]> {
  const trimmed = query.trim().slice(0, 160);
  if (!trimmed) return [];

  const cacheKey = trimmed.toLowerCase();
  const cached = readTtlCache(searchMemoryCache, cacheKey);
  if (cached) return cached;

  const existing = searchInFlight.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    const isPersian = /[\u0600-\u06FF]/.test(trimmed);

    const ddgPromise: Promise<WebSearchResult[]> = (async () => {
      try {
        const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmed)}`;
        const ddgRes = await fetch(ddgUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept-Language': isPersian ? 'fa,en;q=0.7' : 'en-US,en;q=0.9,fa;q=0.5',
          },
          signal,
        });
        if (!ddgRes.ok) return [];
        const ddgHtml = await readTextLimited(ddgRes, 260000);
        return parseDuckDuckGoHtml(ddgHtml, 14);
      } catch {
        return [];
      }
    })();

    const wikiHosts: Array<{ host: string; source: 'wiki-fa' | 'wiki-en'; icon: string }> = isPersian
      ? [
          { host: 'fa.wikipedia.org', source: 'wiki-fa', icon: 'https://fa.wikipedia.org/static/apple-touch/wikipedia.png' },
          { host: 'en.wikipedia.org', source: 'wiki-en', icon: 'https://en.wikipedia.org/static/apple-touch/wikipedia.png' },
        ]
      : [
          { host: 'en.wikipedia.org', source: 'wiki-en', icon: 'https://en.wikipedia.org/static/apple-touch/wikipedia.png' },
        ];

    const wikiPromises = wikiHosts.map(async (w): Promise<WebSearchResult[]> => {
      try {
        const apiUrl = `https://${w.host}/w/api.php?action=opensearch&search=${encodeURIComponent(trimmed)}&limit=5&namespace=0&format=json`;
        const resp = await fetch(apiUrl, {
          headers: { 'User-Agent': 'Windows98WebBrowser/1.0' },
          signal,
        });
        if (!resp.ok) return [];
        const data = (await resp.json()) as [string, string[], string[], string[]];
        const titles = Array.isArray(data?.[1]) ? data[1] : [];
        const descs = Array.isArray(data?.[2]) ? data[2] : [];
        const urls = Array.isArray(data?.[3]) ? data[3] : [];
        const items: WebSearchResult[] = [];
        for (let i = 0; i < titles.length; i++) {
          const u = urls[i];
          if (!u || !validatePublicHttpUrl(u)) continue;
          items.push({
            title: String(titles[i]).slice(0, 120),
            url: u,
            snippet: String(descs[i] || `Wikipedia article on ${titles[i]}`).slice(0, 240),
            domain: w.host,
            iconUrl: w.icon,
            source: w.source,
          });
        }
        return items;
      } catch {
        return [];
      }
    });

    // Run DuckDuckGo and Wikipedia sources concurrently to cut latency sharply
    const [ddgSettled, ...wikiSettled] = await Promise.allSettled([ddgPromise, ...wikiPromises]);

    const results: WebSearchResult[] = [];
    const seen = new Set<string>();
    const pushUnique = (item: WebSearchResult) => {
      if (seen.has(item.url) || results.length >= 20) return;
      seen.add(item.url);
      results.push(item);
    };

    if (ddgSettled.status === 'fulfilled') {
      for (const r of ddgSettled.value) pushUnique(r);
    }
    for (const w of wikiSettled) {
      if (w.status === 'fulfilled') {
        for (const r of w.value) pushUnique(r);
      }
    }

    if (results.length > 0) {
      writeTtlCache(searchMemoryCache, cacheKey, results, SEARCH_CACHE_TTL_MS, SEARCH_CACHE_MAX);
    }
    return results;
  })();

  searchInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    searchInFlight.delete(cacheKey);
  }
}
