import {
  CfContext,
  jsonResponse,
  readRegistry,
  sanitizeShortString,
  verifyAdminRequest,
  writeRegistry,
} from '../../_shared';

export async function onRequestDelete(context: CfContext): Promise<Response> {
  const auth = await verifyAdminRequest(context.request, context.env);
  if (!auth.ok) {
    return jsonResponse({ error: auth.error }, 401);
  }

  const rawId = Array.isArray(context.params.id) ? context.params.id[0] : context.params.id;
  const id = sanitizeShortString(rawId, 80);
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return jsonResponse({ error: 'Invalid profile ID.' }, 400);
  }

  const existing = await readRegistry(context.env);
  const next = existing.filter((w) => w.id !== id);
  if (next.length !== existing.length) {
    await writeRegistry(context.env, next);
  }
  return jsonResponse({ ok: true, removed: next.length !== existing.length });
}
