import { CfContext } from '../../_shared';
import {
  cloudJsonResponse,
  requireCloudSession,
  withSessionCookie,
} from '../../_cloudAuth';
import {
  DRIVE_FOLDER_MIME,
  GoogleCloudError,
  MAX_UPLOAD_BYTES,
  ensureAppRootFolder,
  fetchAndCacheDriveQuota,
  getDriveFileMetadata,
  getValidGoogleAccessToken,
  isValidDriveId,
  sanitizeDriveFileName,
  sanitizeMimeType,
  uploadFileToDrive,
  upsertDriveMetadata,
} from '../../_google';

export async function onRequestPost(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env, {
    requireOrigin: true,
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    return cloudJsonResponse(
      { error: 'Content-Type must be multipart/form-data.', code: 'INVALID_CONTENT_TYPE' },
      415
    );
  }

  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES + 256 * 1024) {
    return cloudJsonResponse(
      { error: 'File exceeds the 25 MB upload limit.', code: 'FILE_TOO_LARGE' },
      413
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return cloudJsonResponse({ error: 'Invalid upload form payload.', code: 'INVALID_UPLOAD' }, 400);
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry === 'string' || typeof (fileEntry as File).arrayBuffer !== 'function') {
    return cloudJsonResponse({ error: 'A file is required for upload.', code: 'MISSING_FILE' }, 400);
  }

  const uploadedFile = fileEntry as File;
  if (uploadedFile.size > MAX_UPLOAD_BYTES) {
    return cloudJsonResponse(
      { error: 'File exceeds the 25 MB upload limit.', code: 'FILE_TOO_LARGE' },
      413
    );
  }

  const customName = formData.get('name');
  const fileName = sanitizeDriveFileName(typeof customName === 'string' && customName.trim() ? customName : uploadedFile.name);
  if (!fileName) {
    return cloudJsonResponse({ error: 'Invalid file name.', code: 'INVALID_FILE_NAME' }, 400);
  }

  const rawParentId = formData.get('parentId');
  const requestedParent = typeof rawParentId === 'string' ? rawParentId.trim() : '';
  if (requestedParent && requestedParent !== 'root' && !isValidDriveId(requestedParent)) {
    return cloudJsonResponse({ error: 'Invalid destination folder.', code: 'INVALID_FOLDER_ID' }, 400);
  }

  const rawVfsPath = formData.get('localVfsPath');
  const localVfsPath =
    typeof rawVfsPath === 'string' && rawVfsPath.trim()
      ? rawVfsPath.trim().slice(0, 260)
      : null;

  const mimeType = sanitizeMimeType(uploadedFile.type);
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

    let targetParentId = rootFolderId;
    if (requestedParent && requestedParent !== 'root') {
      const parentMeta = await getDriveFileMetadata(accessToken, requestedParent);
      if (parentMeta.mimeType !== DRIVE_FOLDER_MIME || parentMeta.trashed) {
        return cloudJsonResponse({ error: 'Destination folder was not found.', code: 'INVALID_FOLDER_ID' }, 404);
      }
      targetParentId = parentMeta.id;
    }

    const bytes = new Uint8Array(await uploadedFile.arrayBuffer());
    const created = await uploadFileToDrive(accessToken, {
      name: fileName,
      mimeType,
      parentId: targetParentId,
      data: bytes,
    });

    await upsertDriveMetadata(
      env,
      cloudUserId,
      created,
      localVfsPath ? 'desktop_sync' : 'app',
      localVfsPath
    );

    // Refresh cached quota best-effort
    try {
      await fetchAndCacheDriveQuota(env, cloudUserId, connection.id, accessToken);
    } catch {
      // Non-fatal
    }

    const res = cloudJsonResponse(
      {
        ok: true,
        file: {
          id: created.id,
          name: created.name,
          mimeType: created.mimeType,
          sizeBytes: created.size ? Number(created.size) || bytes.byteLength : bytes.byteLength,
          parentId: created.parents?.[0] ?? targetParentId,
          modifiedTime: created.modifiedTime ? Date.parse(created.modifiedTime) || Date.now() : Date.now(),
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
      { error: 'Unable to upload file to Google Drive.', code: 'DRIVE_UPLOAD_FAILED' },
      500
    );
  }
}
