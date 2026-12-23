import { CfContext, jsonResponse } from '../_shared';
import {
  fetchWithSafeRedirects,
  getCachedReader,
  parseHtmlToReader,
  readTextLimited,
  setCachedReader,
  validatePublicHttpUrl,
} from './_utils';

const MAX_READER_BYTES = 524288;
const TIMEOUT_MS = 6500;
const READER_CACHE_CONTROL = 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const rawTarget = (reqUrl.searchParams.get('url') || '').trim();
  const validated = validatePublicHttpUrl(rawTarget);
  if (!validated) {
    return jsonResponse({ error: 'Only public http:// and https:// URLs are supported.' }, 400);
  }

  const cacheKey = validated.toString();
  const cached = getCachedReader(cacheKey);
  if (cached) {
    return jsonResponse(cached, 200, READER_CACHE_CONTROL);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const fetched = await fetchWithSafeRedirects(
      validated,
      'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      controller.signal
    );
    if (!fetched) {
      return jsonResponse({ error: 'Could not reach this website safely.' }, 502);
    }

    const { res, finalUrl } = fetched;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html') && !ct.includes('application/xhtml') && !ct.includes('text/plain') && ct) {
      return jsonResponse(
        {
          url: finalUrl.toString(),
          domain: finalUrl.hostname.replace(/^www\./i, ''),
          title: finalUrl.hostname.replace(/^www\./i, ''),
          siteName: finalUrl.hostname.replace(/^www\./i, ''),
          description: `This resource returned content type: ${ct}.`,
          iconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`,
          heroImage: '',
          embeddable: true,
          reachable: res.ok,
          statusCode: res.status,
          dir: 'ltr',
          blocks: [{ type: 'p', text: `Preview mode supports web pages (HTML/text). This URL returned ${ct}.` }],
          links: [],
          images: [],
        },
        200,
        READER_CACHE_CONTROL
      );
    }

    const body = await readTextLimited(res, MAX_READER_BYTES);
    if (ct.includes('text/plain')) {
      const textPayload = {
        url: finalUrl.toString(),
        domain: finalUrl.hostname.replace(/^www\./i, ''),
        title: finalUrl.hostname.replace(/^www\./i, ''),
        siteName: finalUrl.hostname.replace(/^www\./i, ''),
        description: '',
        iconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`,
        heroImage: '',
        embeddable: true,
        reachable: res.ok,
        statusCode: res.status,
        dir: (/[\u0600-\u06FF]/.test(body.slice(0, 400)) ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
        blocks: body
          .split(/\n{2,}/)
          .slice(0, 80)
          .map((p) => ({ type: 'p' as const, text: p.trim().slice(0, 1800) }))
          .filter((b) => b.text.length > 0),
        links: [],
        images: [],
      };
      if (res.ok) setCachedReader(cacheKey, textPayload);
      return jsonResponse(textPayload, 200, res.ok ? READER_CACHE_CONTROL : 'no-store');
    }

    const payload = parseHtmlToReader(body, finalUrl, res.headers, res.status);
    if (payload.reachable) {
      setCachedReader(cacheKey, payload);
      setCachedReader(finalUrl.toString(), payload);
    }
    return jsonResponse(payload, 200, payload.reachable ? READER_CACHE_CONTROL : 'no-store');
  } catch {
    return jsonResponse({ error: 'Timed out or failed while loading this page.' }, 502);
  } finally {
    clearTimeout(timer);
  }
}
