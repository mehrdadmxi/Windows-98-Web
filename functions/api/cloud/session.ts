import { CfContext } from '../_shared';
import {
  cloudJsonResponse,
  isCloudStorageEnabled,
  readCloudSession,
  withSessionCookie,
} from '../_cloudAuth';
import { getGoogleConnection, hasDriveScope } from '../_google';

interface ProfileLinkRow {
  local_profile_id: string;
  local_profile_name: string | null;
  device_label: string | null;
  sync_enabled: number;
  linked_at: number;
  last_synced_at: number | null;
}

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;

  if (!isCloudStorageEnabled(env)) {
    return cloudJsonResponse({
      enabled: false,
      authenticated: false,
    });
  }

  const session = await readCloudSession(request, env);
  if (!session) {
    return cloudJsonResponse({
      enabled: true,
      authenticated: false,
    });
  }

  const db = env.D1!;
  const [conn, linksRes] = await Promise.all([
    getGoogleConnection(env, session.user.id),
    db
      .prepare(
        `SELECT local_profile_id, local_profile_name, device_label, sync_enabled, linked_at, last_synced_at
         FROM profile_cloud_links
         WHERE cloud_user_id = ?
         ORDER BY linked_at DESC`
      )
      .bind(session.user.id)
      .all<ProfileLinkRow>(),
  ]);

  const res = cloudJsonResponse({
    enabled: true,
    authenticated: true,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
    user: {
      email: session.user.email,
      emailVerified: Boolean(session.user.email_verified),
      displayName: session.user.display_name,
      pictureUrl: session.user.picture_url,
    },
    drive: {
      connected: Boolean(conn && conn.status === 'connected' && hasDriveScope(conn.scopes)),
      status: conn?.status ?? 'disconnected',
      googleEmail: conn?.google_email ?? null,
      rootFolderId: conn?.root_folder_id ?? null,
      quota: conn
        ? {
            limitBytes: conn.quota_limit_bytes,
            usedBytes: conn.quota_used_bytes,
            checkedAt: conn.quota_checked_at,
          }
        : null,
    },
    linkedProfiles: (linksRes.results || []).map((l) => ({
      localProfileId: l.local_profile_id,
      localProfileName: l.local_profile_name,
      deviceLabel: l.device_label,
      syncEnabled: Boolean(l.sync_enabled),
      linkedAt: l.linked_at,
      lastSyncedAt: l.last_synced_at,
    })),
  });

  return withSessionCookie(res, session);
}
