import { CfContext, jsonResponse } from '../_shared';
import { runLiveWebSearch } from './_utils';

const TIMEOUT_MS = 6000;
const SEARCH_CACHE_CONTROL = 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const query = (reqUrl.searchParams.get('q') || '').trim().slice(0, 160);
  if (!query) {
    return jsonResponse({ query: '', results: [] }, 200, SEARCH_CACHE_CONTROL);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const results = await runLiveWebSearch(query, controller.signal);
    return jsonResponse({ query, results }, 200, results.length > 0 ? SEARCH_CACHE_CONTROL : 'no-store');
  } catch {
    return jsonResponse({ query, results: [], error: 'Search temporarily unavailable.' }, 502);
  } finally {
    clearTimeout(timer);
  }
}
