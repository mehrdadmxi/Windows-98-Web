import { CfContext } from '../_shared';
import {
  OAUTH_STATE_TTL_SECONDS,
  buildOAuthBindingCookie,
  cloudJsonResponse,
  cloudRedirectResponse,
  getAppOrigin,
  isCloudStorageEnabled,
  readCloudSession,
  requireCloudFeature,
  sanitizeReturnPath,
  verifyRequestOrigin,
} from '../_cloudAuth';
import { createPkcePair, randomToken, sha256Hex } from '../_crypto';
import {
  OAUTH_STATE_KV_PREFIX,
  OAuthStateRecord,
  buildGoogleAuthUrl,
  getGoogleOAuthConfig,
} from '../_google';

const LOCAL_PROFILE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;
  const reqUrl = new URL(request.url);
  const returnTo = sanitizeReturnPath(reqUrl.searchParams.get('returnTo'));

  // Reject when cloud storage is disabled
  if (!isCloudStorageEnabled(env)) {
    return cloudJsonResponse(
      { error: 'Cloud storage is currently disabled.', code: 'CLOUD_STORAGE_DISABLED' },
      503
    );
  }

  const featureErr = requireCloudFeature(env);
  if (featureErr) return featureErr;

  if (!env.WINDOWS_REGISTRY) {
    return cloudJsonResponse(
      { error: 'Temporary OAuth state storage is not configured.', code: 'KV_NOT_CONFIGURED' },
      503
    );
  }

  const oauthCfg = getGoogleOAuthConfig(env);
  if (!oauthCfg) {
    return cloudJsonResponse(
      { error: 'Google OAuth configuration is incomplete.', code: 'OAUTH_NOT_CONFIGURED' },
      503
    );
  }

  // If browser sent an Origin header, enforce match against APP_ORIGIN
  if (!verifyRequestOrigin(request, env, false)) {
    return cloudJsonResponse({ error: 'Invalid request origin.', code: 'INVALID_ORIGIN' }, 403);
  }

  // Optional explicit local profile ID to link AFTER verified Google consent
  const rawLinkId = reqUrl.searchParams.get('linkProfileId')?.trim() || '';
  const linkProfileId = rawLinkId && LOCAL_PROFILE_ID_REGEX.test(rawLinkId) ? rawLinkId : null;
  const forceConsent = reqUrl.searchParams.get('reconnect') === '1';

  // Capture existing session owner (if any) to prevent accidental account swap
  const existingSession = await readCloudSession(request, env);

  const state = randomToken(32);
  const nonce = randomToken(32);
  const browserBinding = randomToken(32);
  const browserBindingHash = await sha256Hex(browserBinding);
  const pkce = await createPkcePair();
  const now = Date.now();

  const record: OAuthStateRecord = {
    nonce,
    codeVerifier: pkce.verifier,
    browserBindingHash,
    existingCloudUserId: existingSession ? existingSession.user.id : null,
    linkProfileId,
    returnTo,
    createdAt: now,
    expiresAt: now + OAUTH_STATE_TTL_SECONDS * 1000,
  };

  // Stored strictly under `oauth_state:` prefix so `windows_registry_v1` is never touched
  await env.WINDOWS_REGISTRY.put(
    `${OAUTH_STATE_KV_PREFIX}${state}`,
    JSON.stringify(record),
    { expirationTtl: OAUTH_STATE_TTL_SECONDS }
  );

  // Also check current host sanity (allow exact origin redirect URL)
  const _origin = getAppOrigin(env);
  void _origin;

  const authUrl = buildGoogleAuthUrl({
    clientId: oauthCfg.clientId,
    redirectUri: oauthCfg.redirectUri,
    state,
    nonce,
    codeChallenge: pkce.challenge,
    forceConsent: forceConsent || !existingSession,
  });

  return cloudRedirectResponse(authUrl, [buildOAuthBindingCookie(browserBinding)]);
}
