import {
  CfContext,
  getAdminUsername,
  jsonResponse,
  readRegistry,
  verifyAdminRequest,
} from '../_shared';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const auth = await verifyAdminRequest(context.request, context.env);
  if (!auth.ok) {
    return jsonResponse({ error: auth.error }, 401);
  }

  const records = await readRegistry(context.env);
  records.sort((a, b) => b.lastLoginAt - a.lastLoginAt);
  return jsonResponse({
    windows: records,
    total: records.length,
    protectedCount: records.filter((w) => w.hasPassword).length,
    adminUsername: getAdminUsername(context.env),
  });
}
