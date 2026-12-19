import { CfContext } from '../../_shared';
import {
  cloudJsonResponse,
  requireCloudSession,
  withSessionCookie,
} from '../../_cloudAuth';
import {
  DRIVE_FOLDER_MIME,
  GoogleCloudError,
  downloadFileFromDrive,
  getDriveFileMetadata,
  getValidGoogleAccessToken,
  isValidDriveId,
  sanitizeDriveFileName,
  upsertDriveMetadata,
} from '../../_google';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;

  const auth = await requireCloudSession(request, env);
  if (!auth.ok) return auth.response;

  const reqUrl = new URL(request.url);
  const fileId = reqUrl.searchParams.get('fileId')?.trim() || '';
  if (!isValidDriveId(fileId)) {
    return cloudJsonResponse({ error: 'Invalid file identifier.', code: 'INVALID_FILE_ID' }, 400);
  }

  const cloudUserId = auth.session.user.id;

  try {
    const { accessToken } = await getValidGoogleAccessToken(env, cloudUserId);

    // Ownership check in D1 cache if present; also enforced by Drive API under this user's token
    const meta = await getDriveFileMetadata(accessToken, fileId);
    if (meta.trashed) {
      return cloudJsonResponse({ error: 'File not found.', code: 'DRIVE_FILE_NOT_FOUND' }, 404);
    }
    if (meta.mimeType === DRIVE_FOLDER_MIME) {
      return cloudJsonResponse({ error: 'Folders cannot be downloaded directly.', code: 'IS_FOLDER' }, 400);
    }

    const upstream = await downloadFileFromDrive(accessToken, fileId);
    await upsertDriveMetadata(env, cloudUserId, meta, 'app');

    const safeName = sanitizeDriveFileName(meta.name) || 'download';
    const encodedName = encodeURIComponent(safeName).replace(/['()*]/g, (c) =>
      `%${c.charCodeAt(0).toString(16).toUpperCase()}`
    );
    const asciiName = safeName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');

    const headers = new Headers({
      'Content-Type': meta.mimeType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });

    const contentLength = upstream.headers.get('Content-Length');
    if (contentLength) {
      headers.set('Content-Length', contentLength);
    }

    const res = new Response(upstream.body, { status: 200, headers });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to download file from Google Drive.', code: 'DRIVE_DOWNLOAD_FAILED' },
      500
    );
  }
}
