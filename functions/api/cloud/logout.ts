import { CfContext } from '../_shared';
import {
  buildClearSessionCookie,
  cloudJsonResponse,
  requireCloudSession,
  revokeCloudSession,
} from '../_cloudAuth';

export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  await revokeCloudSession(env, auth.session.sessionId, auth.session.user.id);

  return cloudJsonResponse(
    { ok: true, loggedOut: true },
    200,
    { 'Set-Cookie': buildClearSessionCookie() }
  );
}
