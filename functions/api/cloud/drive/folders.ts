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
  createDriveFolder,
  ensureAppRootFolder,
  getDriveFileMetadata,
  getValidGoogleAccessToken,
  isValidDriveId,
  sanitizeDriveFileName,
  upsertDriveMetadata,
} from '../../_google';

export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const bodyRes = await readSafeJsonBody(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const folderName = sanitizeDriveFileName(bodyRes.data.name);
  if (!folderName) {
    return cloudJsonResponse({ error: 'Invalid folder name.', code: 'INVALID_FOLDER_NAME' }, 400);
  }

  const rawParentId = typeof bodyRes.data.parentId === 'string' ? bodyRes.data.parentId.trim() : '';
  if (rawParentId && rawParentId !== 'root' && !isValidDriveId(rawParentId)) {
    return cloudJsonResponse({ error: 'Invalid parent folder identifier.', code: 'INVALID_FOLDER_ID' }, 400);
  }

  const cloudUserId = auth.session.user.id;

  try {
    const { accessToken, connection } = await getValidGoogleAccessToken(env, cloudUserId);
    const rootFolderId = await ensureAppRootFolder(
      env,
      cloudUserId,
      connection.id,
      accessToken,
      connection.root_folder_id
    );

    let targetParent = rootFolderId;
    if (rawParentId && rawParentId !== 'root') {
      const parentMeta = await getDriveFileMetadata(accessToken, rawParentId);
      if (parentMeta.mimeType !== DRIVE_FOLDER_MIME || parentMeta.trashed) {
        return cloudJsonResponse({ error: 'Parent folder not found.', code: 'INVALID_FOLDER_ID' }, 404);
      }
      targetParent = parentMeta.id;
    }

    const folder = await createDriveFolder(accessToken, folderName, targetParent);
    await upsertDriveMetadata(env, cloudUserId, folder, 'app');

    const res = cloudJsonResponse(
      {
        ok: true,
        folder: {
          id: folder.id,
          name: folder.name,
          mimeType: folder.mimeType,
          isFolder: true,
          parentId: folder.parents?.[0] ?? targetParent,
        },
      },
      201
    );
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to create folder in Google Drive.', code: 'DRIVE_FOLDER_CREATE_FAILED' },
      500
    );
  }
}
