import { CfContext } from '../../_shared';
import {
  cloudJsonResponse,
  readSafeJsonBody,
  requireCloudSession,
  withSessionCookie,
} from '../../_cloudAuth';
import { generateUuid } from '../../_crypto';

const LOCAL_PROFILE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;

function sanitizeLabel(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed || null;
}

export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const bodyRes = await readSafeJsonBody(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const localProfileId =
    typeof bodyRes.data.localProfileId === 'string' ? bodyRes.data.localProfileId.trim() : '';
  if (!LOCAL_PROFILE_ID_REGEX.test(localProfileId)) {
    return cloudJsonResponse(
      { error: 'Invalid local profile identifier.', code: 'INVALID_PROFILE_ID' },
      400
    );
  }

  const localProfileName = sanitizeLabel(bodyRes.data.localProfileName, 64);
  const deviceLabel = sanitizeLabel(bodyRes.data.deviceLabel, 64);
  const now = Date.now();
  const cloudUserId = auth.session.user.id;

  try {
    await env.D1!
      .prepare(
        `INSERT INTO profile_cloud_links
           (id, cloud_user_id, local_profile_id, local_profile_name, device_label, sync_enabled, linked_at, last_synced_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)
         ON CONFLICT (cloud_user_id, local_profile_id) DO UPDATE SET
           local_profile_name = COALESCE(excluded.local_profile_name, profile_cloud_links.local_profile_name),
           device_label = COALESCE(excluded.device_label, profile_cloud_links.device_label),
           updated_at = excluded.updated_at`
      )
      .bind(generateUuid(), cloudUserId, localProfileId, localProfileName, deviceLabel, now, now)
      .run();

    const res = cloudJsonResponse({
      ok: true,
      link: {
        localProfileId,
        localProfileName,
        deviceLabel,
        syncEnabled: false,
        linkedAt: now,
      },
    });
    return withSessionCookie(res, auth.session);
  } catch {
    return cloudJsonResponse(
      { error: 'Unable to link local profile.', code: 'LINK_FAILED' },
      500
    );
  }
}

export async function onRequestDelete(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const reqUrl = new URL(request.url);
  let localProfileId = reqUrl.searchParams.get('localProfileId')?.trim() || '';

  if (!localProfileId) {
    const bodyRes = await readSafeJsonBody(request, 4096);
    if (!bodyRes.ok) return bodyRes.response;
    localProfileId = typeof bodyRes.data.localProfileId === 'string' ? bodyRes.data.localProfileId.trim() : '';
  }

  if (!LOCAL_PROFILE_ID_REGEX.test(localProfileId)) {
    return cloudJsonResponse(
      { error: 'Invalid local profile identifier.', code: 'INVALID_PROFILE_ID' },
      400
    );
  }

  try {
    const result = await env.D1!
      .prepare(`DELETE FROM profile_cloud_links WHERE cloud_user_id = ? AND local_profile_id = ?`)
      .bind(auth.session.user.id, localProfileId)
      .run();

    const res = cloudJsonResponse({
      ok: true,
      unlinked: (result.meta?.changes ?? 0) > 0,
      localProfileId,
    });
    return withSessionCookie(res, auth.session);
  } catch {
    return cloudJsonResponse(
      { error: 'Unable to unlink local profile.', code: 'UNLINK_FAILED' },
      500
    );
  }
}
