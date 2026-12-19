import { CfContext } from '../_shared';
import {
  cloudJsonResponse,
  isCloudStorageEnabled,
  readCloudSession,
  withSessionCookie,
} from '../_cloudAuth';
import { getGoogleConnection, hasDriveScope } from '../_google';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;

  if (!isCloudStorageEnabled(env)) {
    return cloudJsonResponse({
      enabled: false,
      authenticated: false,
      connected: false,
    });
  }

  const session = await readCloudSession(request, env);
  if (!session) {
    return cloudJsonResponse({
      enabled: true,
      authenticated: false,
      connected: false,
    });
  }

  const conn = await getGoogleConnection(env, session.user.id);
  const connected = Boolean(conn && conn.status === 'connected' && hasDriveScope(conn.scopes));

  const res = cloudJsonResponse({
    enabled: true,
    authenticated: true,
    connected,
    status: conn?.status ?? 'disconnected',
    googleEmail: conn?.google_email ?? null,
    hasDrivePermission: conn ? hasDriveScope(conn.scopes) : false,
    rootFolderId: conn?.root_folder_id ?? null,
    quota: conn
      ? {
          limitBytes: conn.quota_limit_bytes,
          usedBytes: conn.quota_used_bytes,
          checkedAt: conn.quota_checked_at,
        }
      : null,
    connectedAt: conn?.connected_at ?? null,
  });

  return withSessionCookie(res, session);
}
