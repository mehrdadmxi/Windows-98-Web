import { CfContext, jsonResponse } from '../_shared';
import { runLiveWebSearch } from './_utils';

const TIMEOUT_MS = 7500;

export async function onRequestGet(context: CfContext): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const query = (reqUrl.searchParams.get('q') || '').trim().slice(0, 160);
  if (!query) {
    return jsonResponse({ query: '', results: [] });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const results = await runLiveWebSearch(query, controller.signal);
    return jsonResponse({ query, results });
  } catch {
    return jsonResponse({ query, results: [], error: 'Search temporarily unavailable.' }, 502);
  } finally {
    clearTimeout(timer);
  }
}
