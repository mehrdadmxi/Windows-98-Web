import { CfContext } from '../_shared';
import {
  buildClearSessionCookie,
  cloudJsonResponse,
  readSafeJsonBody,
  requireCloudSession,
  revokeAllUserSessions,
} from '../_cloudAuth';
import { getGoogleConnection, revokeGoogleTokenBestEffort } from '../_google';

export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const bodyRes = await readSafeJsonBody(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  if (bodyRes.data.confirm !== true) {
    return cloudJsonResponse(
      {
        error: 'Explicit confirmation is required to disconnect Google Drive.',
        code: 'CONFIRMATION_REQUIRED',
      },
      400
    );
  }

  const cloudUserId = auth.session.user.id;
  const db = env.D1!;

  try {
    const conn = await getGoogleConnection(env, cloudUserId);
    if (conn) {
      // Best-effort revocation at Google (never deletes actual Drive files!)
      await revokeGoogleTokenBestEffort(env, cloudUserId, conn);
    }

    // Remove encrypted tokens, cached Drive metadata, connection metadata, and cloud profile links.
    // Local profiles, IndexedDB files, actual Google Drive files, and admin/KV data remain untouched.
    await db.batch([
      db.prepare(`DELETE FROM oauth_tokens WHERE cloud_user_id = ?`).bind(cloudUserId),
      db.prepare(`DELETE FROM drive_files WHERE cloud_user_id = ?`).bind(cloudUserId),
      db.prepare(`DELETE FROM drive_folders WHERE cloud_user_id = ?`).bind(cloudUserId),
      db.prepare(`DELETE FROM profile_cloud_links WHERE cloud_user_id = ?`).bind(cloudUserId),
      db.prepare(`DELETE FROM google_connections WHERE cloud_user_id = ?`).bind(cloudUserId),
    ]);

    await revokeAllUserSessions(env, cloudUserId);

    return cloudJsonResponse(
      { ok: true, disconnected: true },
      200,
      { 'Set-Cookie': buildClearSessionCookie() }
    );
  } catch {
    return cloudJsonResponse(
      { error: 'Unable to disconnect Google Drive right now.', code: 'DISCONNECT_FAILED' },
      500
    );
  }
}
