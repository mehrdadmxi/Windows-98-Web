import { CfContext } from '../_shared';
import {
  OAUTH_BINDING_COOKIE,
  buildClearOAuthBindingCookie,
  cloudJsonResponse,
  cloudRedirectResponse,
  createCloudSession,
  getAppOrigin,
  isCloudStorageEnabled,
  parseCookieHeader,
  requireCloudFeature,
  sanitizeReturnPath,
} from '../_cloudAuth';
import { generateUuid, sha256EqualStrings, sha256Hex } from '../_crypto';
import {
  GoogleCloudError,
  OAUTH_STATE_KV_PREFIX,
  OAuthStateRecord,
  ensureAppRootFolder,
  exchangeGoogleAuthCode,
  fetchAndCacheDriveQuota,
  hasDriveScope,
  storeEncryptedOAuthTokens,
  verifyGoogleIdToken,
} from '../_google';

function errorRedirect(envOrigin: string, returnTo: string, code: string): Response {
  const safePath = sanitizeReturnPath(returnTo);
  const url = new URL(safePath, envOrigin);
  url.searchParams.set('cloud', 'error');
  url.searchParams.set('cloud_error', code);
  return cloudRedirectResponse(`${url.pathname}${url.search}`, [buildClearOAuthBindingCookie()]);
}

export async function onRequestGet(context: CfContext): Promise<Response> {
  const { request, env } = context;
  const appOrigin = getAppOrigin(env);

  if (!isCloudStorageEnabled(env)) {
    return cloudJsonResponse(
      { error: 'Cloud storage is currently disabled.', code: 'CLOUD_STORAGE_DISABLED' },
      503
    );
  }

  const featureErr = requireCloudFeature(env);
  if (featureErr) return featureErr;

  if (!env.WINDOWS_REGISTRY || !env.D1) {
    return errorRedirect(appOrigin, '/', 'server_not_configured');
  }

  const reqUrl = new URL(request.url);
  const oauthError = reqUrl.searchParams.get('error');
  const stateParam = reqUrl.searchParams.get('state')?.trim() || '';
  const codeParam = reqUrl.searchParams.get('code')?.trim() || '';

  if (oauthError) {
    if (stateParam) {
      await env.WINDOWS_REGISTRY.delete(`${OAUTH_STATE_KV_PREFIX}${stateParam}`);
    }
    const mapped = oauthError === 'access_denied' ? 'cancelled' : 'oauth_error';
    return errorRedirect(appOrigin, '/', mapped);
  }

  if (!stateParam || stateParam.length < 20 || stateParam.length > 128) {
    return errorRedirect(appOrigin, '/', 'invalid_state');
  }

  const stateKey = `${OAUTH_STATE_KV_PREFIX}${stateParam}`;
  const rawState = await env.WINDOWS_REGISTRY.get(stateKey);
  // Immediately consume state (one-time use / replay protection)
  await env.WINDOWS_REGISTRY.delete(stateKey);

  if (!rawState) {
    return errorRedirect(appOrigin, '/', 'expired_or_invalid_state');
  }

  let stateRecord: OAuthStateRecord;
  try {
    stateRecord = JSON.parse(rawState) as OAuthStateRecord;
  } catch {
    return errorRedirect(appOrigin, '/', 'invalid_state');
  }

  const returnTo = sanitizeReturnPath(stateRecord.returnTo);
  if (!stateRecord.expiresAt || stateRecord.expiresAt <= Date.now()) {
    return errorRedirect(appOrigin, returnTo, 'state_expired');
  }

  // Verify browser-binding cookie matches the browser that initiated OAuth
  const bindingCookie = parseCookieHeader(request, OAUTH_BINDING_COOKIE);
  if (!bindingCookie) {
    return errorRedirect(appOrigin, returnTo, 'invalid_state_binding');
  }
  const bindingHash = await sha256Hex(bindingCookie);
  if (!(await sha256EqualStrings(bindingHash, stateRecord.browserBindingHash))) {
    return errorRedirect(appOrigin, returnTo, 'invalid_state_binding');
  }

  if (!codeParam || codeParam.length > 2048) {
    return errorRedirect(appOrigin, returnTo, 'missing_code');
  }

  try {
    // 1. Exchange code + PKCE verifier server-side
    const tokenRes = await exchangeGoogleAuthCode(env, codeParam, stateRecord.codeVerifier);
    const grantedScopes = (tokenRes.scope || '').trim();

    // 2. Verify Google ID Token signature (JWKS RS256), iss, aud, exp, and nonce
    const identity = await verifyGoogleIdToken(env, tokenRes.id_token!, stateRecord.nonce);

    // 3. Enforce required drive.file scope
    if (!hasDriveScope(grantedScopes)) {
      return errorRedirect(appOrigin, returnTo, 'missing_drive_permission');
    }

    const db = env.D1;
    const now = Date.now();

    // 4. Resolve or create cloud_users record by immutable Google `sub` (never email)
    let userRow = await db
      .prepare(`SELECT id, status FROM cloud_users WHERE google_sub = ? LIMIT 1`)
      .bind(identity.sub)
      .first<{ id: string; status: string }>();

    if (userRow && userRow.status !== 'active') {
      return errorRedirect(appOrigin, returnTo, 'account_disabled');
    }

    // Prevent silently switching/hijacking an existing cloud session with a different Google account
    if (stateRecord.existingCloudUserId && userRow && userRow.id !== stateRecord.existingCloudUserId) {
      return errorRedirect(appOrigin, returnTo, 'account_mismatch');
    }
    if (stateRecord.existingCloudUserId && !userRow) {
      return errorRedirect(appOrigin, returnTo, 'account_mismatch');
    }

    let cloudUserId: string;
    if (userRow) {
      cloudUserId = userRow.id;
      await db
        .prepare(
          `UPDATE cloud_users
           SET email = ?, email_verified = ?, display_name = ?, picture_url = ?, updated_at = ?, last_login_at = ?
           WHERE id = ? AND google_sub = ?`
        )
        .bind(
          identity.email,
          identity.emailVerified ? 1 : 0,
          identity.name,
          identity.picture,
          now,
          now,
          cloudUserId,
          identity.sub
        )
        .run();
    } else {
      cloudUserId = generateUuid();
      await db
        .prepare(
          `INSERT INTO cloud_users
             (id, google_sub, email, email_verified, display_name, picture_url, status, created_at, updated_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        )
        .bind(
          cloudUserId,
          identity.sub,
          identity.email,
          identity.emailVerified ? 1 : 0,
          identity.name,
          identity.picture,
          now,
          now,
          now
        )
        .run();
    }

    // 5. Upsert google_connections (prevent cross-sub collision)
    const existingConn = await db
      .prepare(`SELECT id, google_sub, root_folder_id FROM google_connections WHERE cloud_user_id = ? LIMIT 1`)
      .bind(cloudUserId)
      .first<{ id: string; google_sub: string; root_folder_id: string | null }>();

    if (existingConn && existingConn.google_sub !== identity.sub) {
      return errorRedirect(appOrigin, returnTo, 'connection_collision');
    }

    const connectionId = existingConn?.id || generateUuid();
    if (existingConn) {
      await db
        .prepare(
          `UPDATE google_connections
           SET google_email = ?, scopes = ?, status = 'connected', updated_at = ?, disconnected_at = NULL
           WHERE id = ? AND cloud_user_id = ?`
        )
        .bind(identity.email, grantedScopes, now, connectionId, cloudUserId)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO google_connections
             (id, cloud_user_id, google_sub, google_email, scopes, root_folder_id,
              quota_limit_bytes, quota_used_bytes, quota_checked_at, status, connected_at, updated_at, disconnected_at)
           VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, 'connected', ?, ?, NULL)`
        )
        .bind(connectionId, cloudUserId, identity.sub, identity.email, grantedScopes, now, now)
        .run();
    }

    // 6. Store encrypted OAuth tokens (AES-256-GCM + fresh random IV + owner-bound AAD)
    await storeEncryptedOAuthTokens(env, {
      connectionId,
      cloudUserId,
      googleSub: identity.sub,
      accessToken: tokenRes.access_token,
      expiresInSeconds: tokenRes.expires_in ?? 3600,
      refreshToken: tokenRes.refresh_token,
      tokenType: tokenRes.token_type,
    });

    // 7. Provision dedicated root folder "Windows 98 Web" and cache quota (best effort)
    try {
      await ensureAppRootFolder(
        env,
        cloudUserId,
        connectionId,
        tokenRes.access_token,
        existingConn?.root_folder_id ?? null
      );
      await fetchAndCacheDriveQuota(env, cloudUserId, connectionId, tokenRes.access_token);
    } catch {
      // Root folder will be retried on first Drive API call
    }

    // 8. Optional explicit local profile link if requested by the user during connect
    if (stateRecord.linkProfileId) {
      await db
        .prepare(
          `INSERT INTO profile_cloud_links
             (id, cloud_user_id, local_profile_id, local_profile_name, device_label, sync_enabled, linked_at, last_synced_at, updated_at)
           VALUES (?, ?, ?, NULL, NULL, 0, ?, NULL, ?)
           ON CONFLICT (cloud_user_id, local_profile_id) DO UPDATE SET
             updated_at = excluded.updated_at`
        )
        .bind(generateUuid(), cloudUserId, stateRecord.linkProfileId, now, now)
        .run();
    }

    // 9. Mint fresh opaque 256-bit session (prevents session fixation)
    const session = await createCloudSession(env, request, cloudUserId);

    const successUrl = new URL(returnTo, appOrigin);
    successUrl.searchParams.set('cloud', 'connected');
    return cloudRedirectResponse(`${successUrl.pathname}${successUrl.search}`, [
      buildClearOAuthBindingCookie(),
      session.cookie,
    ]);
  } catch (err) {
    if (err instanceof GoogleCloudError) {
      const safeCode = err.code.toLowerCase();
      return errorRedirect(appOrigin, returnTo, safeCode);
    }
    return errorRedirect(appOrigin, returnTo, 'callback_failed');
  }
}
