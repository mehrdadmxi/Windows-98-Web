import { CfContext } from '../../_shared';
import {
  cloudJsonResponse,
  readSafeJsonBody,
  requireCloudSession,
  withSessionCookie,
} from '../../_cloudAuth';
import {
  DRIVE_FOLDER_MIME,
  GoogleCloudError,
  ensureAppRootFolder,
  fetchAndCacheDriveQuota,
  getDriveFileMetadata,
  getValidGoogleAccessToken,
  isValidDriveId,
  listDriveFiles,
  upsertDriveMetadata,
} from '../../_google';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env);
  if (!auth.ok) return auth.response;

  const cloudUserId = auth.session.user.id;
  const reqUrl = new URL(request.url);
  const rawParentId = reqUrl.searchParams.get('parentId')?.trim() || '';
  const search = reqUrl.searchParams.get('search')?.trim() || '';
  const pageToken = reqUrl.searchParams.get('pageToken')?.trim() || null;
  const includeQuota = reqUrl.searchParams.get('includeQuota') === '1';
  const rawPageSize = Number(reqUrl.searchParams.get('pageSize') || '50');
  const pageSize = Number.isFinite(rawPageSize) ? Math.min(100, Math.max(1, Math.floor(rawPageSize))) : 50;

  if (rawParentId && rawParentId !== 'root' && !isValidDriveId(rawParentId)) {
    return cloudJsonResponse({ error: 'Invalid folder identifier.', code: 'INVALID_FOLDER_ID' }, 400);
  }

  try {
    const { accessToken, connection } = await getValidGoogleAccessToken(env, cloudUserId);
    const rootFolderId = await ensureAppRootFolder(
      env,
      cloudUserId,
      connection.id,
      accessToken,
      connection.root_folder_id
    );

    const targetParent = search
      ? rawParentId && rawParentId !== 'root'
        ? rawParentId
        : null
      : !rawParentId || rawParentId === 'root'
        ? rootFolderId
        : rawParentId;

    const { files, nextPageToken } = await listDriveFiles(accessToken, {
      parentId: targetParent,
      search: search || null,
      pageSize,
      pageToken,
    });

    // Keep D1 metadata cache synchronized for the authenticated user (no file content stored)
    for (const f of files) {
      await upsertDriveMetadata(env, cloudUserId, f, 'app');
    }

    let quota = {
      limitBytes: connection.quota_limit_bytes,
      usedBytes: connection.quota_used_bytes,
      checkedAt: connection.quota_checked_at,
    };

    if (includeQuota) {
      const fresh = await fetchAndCacheDriveQuota(env, cloudUserId, connection.id, accessToken);
      quota = { limitBytes: fresh.limitBytes, usedBytes: fresh.usedBytes, checkedAt: Date.now() };
    }

    const res = cloudJsonResponse({
      rootFolderId,
      parentId: targetParent,
      files: files.map((f) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        isFolder: f.mimeType === DRIVE_FOLDER_MIME,
        sizeBytes: f.size ? Number(f.size) || 0 : 0,
        parentId: f.parents?.[0] ?? null,
        modifiedTime: f.modifiedTime ? Date.parse(f.modifiedTime) || null : null,
      })),
      nextPageToken,
      quota,
    });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to list Google Drive files.', code: 'DRIVE_LIST_FAILED' },
      500
    );
  }
}

/**
 * Register a user-selected Google Picker file after verifying actual access
 * via Google Drive API using the authenticated user's own token.
 */
export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const bodyRes = await readSafeJsonBody(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const fileId = typeof bodyRes.data.fileId === 'string' ? bodyRes.data.fileId.trim() : '';
  if (!isValidDriveId(fileId)) {
    return cloudJsonResponse({ error: 'Invalid Google Drive file identifier.', code: 'INVALID_FILE_ID' }, 400);
  }

  try {
    const { accessToken } = await getValidGoogleAccessToken(env, auth.session.user.id);
    // Verify access directly with Google Drive API under this user's token
    const meta = await getDriveFileMetadata(accessToken, fileId);
    if (meta.trashed) {
      return cloudJsonResponse({ error: 'Selected file is in trash.', code: 'FILE_TRASHED' }, 404);
    }

    await upsertDriveMetadata(env, auth.session.user.id, meta, 'picker');

    const res = cloudJsonResponse({
      ok: true,
      file: {
        id: meta.id,
        name: meta.name,
        mimeType: meta.mimeType,
        isFolder: meta.mimeType === DRIVE_FOLDER_MIME,
        sizeBytes: meta.size ? Number(meta.size) || 0 : 0,
        parentId: meta.parents?.[0] ?? null,
        modifiedTime: meta.modifiedTime ? Date.parse(meta.modifiedTime) || null : null,
        source: 'picker',
      },
    });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to register selected Google Drive file.', code: 'PICKER_REGISTER_FAILED' },
      500
    );
  }
}
