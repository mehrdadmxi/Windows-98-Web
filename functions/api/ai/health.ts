import { jsonResponse } from '../_shared';

export async function onRequestGet(): Promise<Response> {
  return jsonResponse({
    ok: true,
    models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    defaultModel: 'gemini-4-hydrogen',
  });
}
