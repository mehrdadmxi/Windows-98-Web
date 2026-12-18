import { jsonResponse } from '../_shared';

export async function onRequestPost(): Promise<Response> {
  return jsonResponse({ ok: true });
}
