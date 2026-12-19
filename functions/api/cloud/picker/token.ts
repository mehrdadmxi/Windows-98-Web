import { CfContext } from '../../_shared';
import {
  cloudJsonResponse,
  requireCloudSession,
  verifyRequestOrigin,
  withSessionCookie,
} from '../../_cloudAuth';
import { GoogleCloudError, getValidGoogleAccessToken } from '../../_google';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;

  // Enforce Origin when provided on cross-site checks
  if (!verifyRequestOrigin(request, env, false)) {
    return cloudJsonResponse({ error: 'Invalid request origin.', code: 'INVALID_ORIGIN' }, 403);
  }

  const auth = await requireCloudSession(request, env);
  if (!auth.ok) return auth.response;

  const apiKey = env.GOOGLE_API_KEY?.trim() || env.GOOGLE_PICKER_API_KEY?.trim() || '';
  const projectNumber = env.GOOGLE_PROJECT_NUMBER?.trim() || env.GOOGLE_PICKER_APP_ID?.trim() || '';

  if (!apiKey || !projectNumber) {
    return cloudJsonResponse(
      { error: 'Google Picker configuration is incomplete.', code: 'PICKER_NOT_CONFIGURED' },
      503
    );
  }

  try {
    const { accessToken, expiresAt } = await getValidGoogleAccessToken(env, auth.session.user.id);

    // Return ONLY short-lived access token for in-memory Picker use.
    // Never return refresh token or client secret.
    const res = cloudJsonResponse({
      accessToken,
      expiresAt,
      apiKey,
      projectNumber,
    });
    return withSessionCookie(res, auth.session);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      return cloudJsonResponse({ error: err.message, code: err.code }, err.status);
    }
    return cloudJsonResponse(
      { error: 'Unable to prepare Google Picker session.', code: 'PICKER_TOKEN_FAILED' },
      500
    );
  }
}
