import { CfContext } from '../../../_shared';
import {
  cloudJsonResponse,
  readSafeJsonBody,
  requireCloudSession,
  withSessionCookie,
} from '../../../_cloudAuth';
import {
  DRIVE_FOLDER_MIME,
  GoogleCloudError,
  deleteDriveFile,
  getDriveFileMetadata,
  getValidGoogleAccessToken,
  isValidDriveId,
  sanitizeDriveFileName,
  updateDriveFile,
  upsertDriveMetadata,
} from '../../../_google';

function getParamId(params: Record<string, string | string[]>): string {
  const raw = Array.isArray(params.id) ? params.id[0] : params.id;
  return typeof raw === 'string' ? raw.trim() : '';
}

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env, params } = context;

  const auth = await requireCloudSession(request, env);
  if (!auth.ok) return auth.response;

  const fileId = getParamId(params);
  if (!isValidDriveId(fileId)) {
    return cloudJsonResponse({ error: 'Invalid file identifier.', code: 'INVALID_FILE_ID' }, 400);
  }

  try {
    const { accessToken } = await getValidGoogleAccessToken(env, auth.session.user.id);
    const meta = await getDriveFileMetadata(accessToken, fileId);
    await upsertDriveMetadata(env, auth.session.user.id, meta, 'app');

    const res = cloudJsonResponse({
      file: {
        id: meta.id,
        name: meta.name,
        mimeType: meta.mimeType,
        isFolder: meta.mimeType === DRIVE_FOLDER_MIME,
        sizeBytes: meta.size ? Number(meta.size) || 0 : 0,
        parentId: meta.parents?.[0] ?? null,
        modifiedTime: meta.modifiedTime ? Date.parse(meta.modifiedTime) || null : null,
        trashed: Boolean(meta.trashed),
      },
    });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to retrieve file metadata.', code: 'DRIVE_METADATA_FAILED' },
      500
    );
  }
}

export async function onRequestPatch(context: CfContext): Promise<Response> {
  const { request, env, params } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const fileId = getParamId(params);
  if (!isValidDriveId(fileId)) {
    return cloudJsonResponse({ error: 'Invalid file identifier.', code: 'INVALID_FILE_ID' }, 400);
  }

  const bodyRes = await readSafeJsonBody(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const cloudUserId = auth.session.user.id;
  const db = env.D1!;

  const hasName = bodyRes.data.name !== undefined;
  const hasParent = bodyRes.data.parentId !== undefined;
  if (!hasName && !hasParent) {
    return cloudJsonResponse({ error: 'No changes provided.', code: 'EMPTY_PATCH' }, 400);
  }

  let newName: string | undefined;
  if (hasName) {
    const safe = sanitizeDriveFileName(bodyRes.data.name);
    if (!safe) {
      return cloudJsonResponse({ error: 'Invalid file name.', code: 'INVALID_FILE_NAME' }, 400);
    }
    newName = safe;
  }

  let targetParentId: string | undefined;
  if (hasParent) {
    const rawParent = typeof bodyRes.data.parentId === 'string' ? bodyRes.data.parentId.trim() : '';
    if (!isValidDriveId(rawParent)) {
      return cloudJsonResponse({ error: 'Invalid destination folder.', code: 'INVALID_FOLDER_ID' }, 400);
    }
    if (rawParent === fileId) {
      return cloudJsonResponse({ error: 'Cannot move a folder into itself.', code: 'INVALID_MOVE' }, 400);
    }
    targetParentId = rawParent;
  }

  try {
    // Prevent renaming/moving the dedicated app root folder
    const rootCheck = await db
      .prepare(`SELECT is_app_root FROM drive_folders WHERE cloud_user_id = ? AND drive_folder_id = ? LIMIT 1`)
      .bind(cloudUserId, fileId)
      .first<{ is_app_root: number }>();
    if (rootCheck?.is_app_root === 1) {
      return cloudJsonResponse(
        { error: 'The Windows 98 Web root folder cannot be moved or renamed.', code: 'ROOT_FOLDER_PROTECTED' },
        403
      );
    }

    const { accessToken } = await getValidGoogleAccessToken(env, cloudUserId);
    const current = await getDriveFileMetadata(accessToken, fileId);

    if (targetParentId) {
      const destMeta = await getDriveFileMetadata(accessToken, targetParentId);
      if (destMeta.mimeType !== DRIVE_FOLDER_MIME || destMeta.trashed) {
        return cloudJsonResponse({ error: 'Destination folder not found.', code: 'INVALID_FOLDER_ID' }, 404);
      }
    }

    const updated = await updateDriveFile(accessToken, fileId, {
      name: newName,
      addParentId: targetParentId,
      removeParentIds: targetParentId ? (current.parents || []).filter((p) => p !== targetParentId) : undefined,
    });

    await upsertDriveMetadata(env, cloudUserId, updated, 'app');

    const res = cloudJsonResponse({
      ok: true,
      file: {
        id: updated.id,
        name: updated.name,
        mimeType: updated.mimeType,
        isFolder: updated.mimeType === DRIVE_FOLDER_MIME,
        sizeBytes: updated.size ? Number(updated.size) || 0 : 0,
        parentId: updated.parents?.[0] ?? null,
        modifiedTime: updated.modifiedTime ? Date.parse(updated.modifiedTime) || null : null,
      },
    });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to update Google Drive file.', code: 'DRIVE_UPDATE_FAILED' },
      500
    );
  }
}

export async function onRequestDelete(context: CfContext): Promise<Response> {
  const { request, env, params } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const fileId = getParamId(params);
  if (!isValidDriveId(fileId)) {
    return cloudJsonResponse({ error: 'Invalid file identifier.', code: 'INVALID_FILE_ID' }, 400);
  }

  const reqUrl = new URL(request.url);
  let confirmed = reqUrl.searchParams.get('confirm') === 'true';
  if (!confirmed) {
    const ct = (request.headers.get('Content-Type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      const bodyRes = await readSafeJsonBody(request, 1024);
      if (!bodyRes.ok) return bodyRes.response;
      confirmed = bodyRes.data.confirm === true;
    }
  }

  if (!confirmed) {
    return cloudJsonResponse(
      { error: 'Explicit confirmation is required to delete a file.', code: 'CONFIRMATION_REQUIRED' },
      400
    );
  }

  const cloudUserId = auth.session.user.id;
  const db = env.D1!;

  try {
    // Protect the root folder from accidental deletion
    const rootCheck = await db
      .prepare(`SELECT is_app_root FROM drive_folders WHERE cloud_user_id = ? AND drive_folder_id = ? LIMIT 1`)
      .bind(cloudUserId, fileId)
      .first<{ is_app_root: number }>();
    if (rootCheck?.is_app_root === 1) {
      return cloudJsonResponse(
        { error: 'The Windows 98 Web root folder cannot be deleted.', code: 'ROOT_FOLDER_PROTECTED' },
        403
      );
    }

    const { accessToken } = await getValidGoogleAccessToken(env, cloudUserId);
    // Verify file exists and is accessible under this user's own Drive token
    await getDriveFileMetadata(accessToken, fileId);
    await deleteDriveFile(accessToken, fileId);

    await db.batch([
      db.prepare(`DELETE FROM drive_files WHERE cloud_user_id = ? AND drive_file_id = ?`).bind(cloudUserId, fileId),
      db.prepare(`DELETE FROM drive_folders WHERE cloud_user_id = ? AND drive_folder_id = ?`).bind(cloudUserId, fileId),
    ]);

    const res = cloudJsonResponse({ ok: true, deleted: true, id: fileId });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to delete file from Google Drive.', code: 'DRIVE_DELETE_FAILED' },
      500
    );
  }
}
