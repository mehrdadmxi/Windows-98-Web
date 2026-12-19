/**
 * Google OAuth 2.0 + OIDC verification and Google Drive API v3 backend client.
 * - Uses native fetch and Web Crypto API only (zero external dependencies)
 * - Scopes strictly limited to: openid email profile https://www.googleapis.com/auth/drive.file
 * - Full RS256 ID token verification against cached Google JWKS
 * - AES-256-GCM encrypted token storage bound via AAD to (cloud_user_id, google_sub)
 */
import { CfEnv } from './_shared';
import { getAppOrigin } from './_cloudAuth';
import {
  base64UrlToBytes,
  decryptToken,
  encryptToken,
  generateUuid,
  sha256EqualStrings,
  toArrayBuffer,
} from './_crypto';

export const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
export const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
export const GOOGLE_DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
export const GOOGLE_DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
];
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const APP_ROOT_FOLDER_NAME = 'Windows 98 Web';
export const OAUTH_STATE_KV_PREFIX = 'oauth_state:';
export const GOOGLE_JWKS_KV_KEY = 'google_jwks_cache_v1';
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MiB safe Worker/Pages limit
export const DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{6,128}$/;

export class GoogleCloudError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.name = 'GoogleCloudError';
    this.code = code;
    this.status = status;
  }
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

export interface OAuthStateRecord {
  nonce: string;
  codeVerifier: string;
  browserBindingHash: string;
  existingCloudUserId: string | null;
  linkProfileId: string | null;
  returnTo: string;
  createdAt: number;
  expiresAt: number;
}

export interface GoogleConnectionRow {
  id: string;
  cloud_user_id: string;
  google_sub: string;
  google_email: string;
  scopes: string;
  root_folder_id: string | null;
  quota_limit_bytes: number | null;
  quota_used_bytes: number | null;
  quota_checked_at: number | null;
  status: string;
  connected_at: number;
  updated_at: number;
  disconnected_at: number | null;
}

interface OAuthTokenRow {
  connection_id: string;
  cloud_user_id: string;
  key_version: string;
  encrypted_refresh_token: string | null;
  refresh_iv: string | null;
  encrypted_access_token: string | null;
  access_iv: string | null;
  access_expires_at: number | null;
  token_type: string;
  updated_at: number;
}

export interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  parents?: string[];
  modifiedTime?: string;
  trashed?: boolean;
  appProperties?: Record<string, string>;
}

interface GoogleJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

export function getGoogleOAuthConfig(env: CfEnv): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() || '';
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || '';
  const appOrigin = getAppOrigin(env);
  const expectedRedirect = `${appOrigin}/api/google/callback`;
  const configuredRedirect = env.GOOGLE_REDIRECT_URI?.trim() || expectedRedirect;

  if (!clientId || !clientSecret) return null;

  // Strict redirect URI validation: must be HTTPS and match exact expected callback
  try {
    const u = new URL(configuredRedirect);
    if (u.protocol !== 'https:' || u.href !== expectedRedirect) {
      return null;
    }
  } catch {
    return null;
  }

  return { clientId, clientSecret, redirectUri: configuredRedirect };
}

export function isValidDriveId(id: unknown): id is string {
  return typeof id === 'string' && DRIVE_FILE_ID_REGEX.test(id);
}

export function sanitizeDriveFileName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\x00-\x1f\x7f\\/]+/g, ' ').trim();
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.length > 255) {
    return null;
  }
  return cleaned;
}

export function sanitizeMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return 'application/octet-stream';
  const base = raw.split(';')[0].trim().toLowerCase();
  if (!/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(base) || base.length > 127) {
    return 'application/octet-stream';
  }
  return base;
}

export function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function hasDriveScope(scopes: string): boolean {
  return scopes.split(/\s+/).includes(DRIVE_SCOPE);
}

export function buildGoogleAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
  forceConsent: boolean;
}): string {
  const url = new URL(GOOGLE_OAUTH_AUTH_URL);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', GOOGLE_OAUTH_SCOPES.join(' '));
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('include_granted_scopes', 'true');
  url.searchParams.set('state', params.state);
  url.searchParams.set('nonce', params.nonce);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('prompt', params.forceConsent ? 'consent select_account' : 'select_account');
  return url.toString();
}

export interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
}

export async function exchangeGoogleAuthCode(
  env: CfEnv,
  code: string,
  codeVerifier: string
): Promise<GoogleTokenResponse> {
  const cfg = getGoogleOAuthConfig(env);
  if (!cfg) {
    throw new GoogleCloudError('OAUTH_NOT_CONFIGURED', 'Google OAuth configuration is incomplete.', 503);
  }
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code,
    code_verifier: codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: cfg.redirectUri,
  });

  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<GoogleTokenResponse> & { error?: string };
  if (!res.ok || !data.access_token || !data.id_token) {
    if (data.error === 'invalid_grant') {
      throw new GoogleCloudError('OAUTH_INVALID_GRANT', 'Authorization code is invalid or expired.', 400);
    }
    throw new GoogleCloudError('OAUTH_TOKEN_EXCHANGE_FAILED', 'Failed to complete Google authentication.', 502);
  }
  return data as GoogleTokenResponse;
}

async function fetchGoogleJwks(env: CfEnv, forceRefresh = false): Promise<GoogleJwk[]> {
  if (!forceRefresh && env.WINDOWS_REGISTRY) {
    try {
      const cached = await env.WINDOWS_REGISTRY.get(GOOGLE_JWKS_KV_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { keys?: GoogleJwk[] };
        if (Array.isArray(parsed.keys) && parsed.keys.length > 0) {
          return parsed.keys;
        }
      }
    } catch {
      // Fall through to live JWKS fetch
    }
  }

  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) {
    throw new GoogleCloudError('JWKS_FETCH_FAILED', 'Unable to verify Google identity keys.', 502);
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new GoogleCloudError('JWKS_EMPTY', 'Google identity keys were unavailable.', 502);
  }

  if (env.WINDOWS_REGISTRY) {
    try {
      await env.WINDOWS_REGISTRY.put(GOOGLE_JWKS_KV_KEY, JSON.stringify({ keys: data.keys }), {
        expirationTtl: 3600,
      });
    } catch {
      // Non-fatal caching error
    }
  }
  return data.keys;
}

export async function verifyGoogleIdToken(
  env: CfEnv,
  idToken: string,
  expectedNonce: string
): Promise<VerifiedGoogleIdentity> {
  const cfg = getGoogleOAuthConfig(env);
  if (!cfg) {
    throw new GoogleCloudError('OAUTH_NOT_CONFIGURED', 'Google OAuth configuration is incomplete.', 503);
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Invalid Google identity token format.', 401);
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const headerBytes = base64UrlToBytes(headerB64);
  const payloadBytes = base64UrlToBytes(payloadB64);
  const sigBytes = base64UrlToBytes(sigB64);
  if (!headerBytes || !payloadBytes || !sigBytes) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Malformed Google identity token.', 401);
  }

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(new TextDecoder().decode(headerBytes)) as { alg?: string; kid?: string };
    payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as Record<string, unknown>;
  } catch {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Invalid Google identity token encoding.', 401);
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Unsupported Google identity token algorithm.', 401);
  }

  let keys = await fetchGoogleJwks(env, false);
  let jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) {
    keys = await fetchGoogleJwks(env, true);
    jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  }
  if (!jwk) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Matching Google signing key not found.', 401);
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sigOk = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    toArrayBuffer(sigBytes),
    toArrayBuffer(signingInput)
  );
  if (!sigOk) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Google identity token signature verification failed.', 401);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  const aud = payload.aud;
  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const nonce = typeof payload.nonce === 'string' ? payload.nonce : '';
  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';

  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Invalid Google token issuer.', 401);
  }
  if (aud !== cfg.clientId) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Invalid Google token audience.', 401);
  }
  if (!exp || exp <= nowSec || (iat && iat > nowSec + 300)) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Google identity token has expired.', 401);
  }
  if (!nonce || !(await sha256EqualStrings(nonce, expectedNonce))) {
    throw new GoogleCloudError('ID_TOKEN_NONCE_MISMATCH', 'Google identity nonce mismatch.', 401);
  }
  if (!sub || sub.length > 255 || !email) {
    throw new GoogleCloudError('ID_TOKEN_INVALID', 'Google identity claims are incomplete.', 401);
  }

  const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 128) || null : null;
  const rawPic = typeof payload.picture === 'string' ? payload.picture.trim() : '';
  let picture: string | null = null;
  if (rawPic) {
    try {
      const pu = new URL(rawPic);
      if (pu.protocol === 'https:') picture = pu.href.slice(0, 512);
    } catch {
      picture = null;
    }
  }

  return { sub, email, emailVerified, name, picture };
}

export async function getGoogleConnection(env: CfEnv, cloudUserId: string): Promise<GoogleConnectionRow | null> {
  if (!env.D1) return null;
  return env.D1
    .prepare(
      `SELECT id, cloud_user_id, google_sub, google_email, scopes, root_folder_id,
              quota_limit_bytes, quota_used_bytes, quota_checked_at, status,
              connected_at, updated_at, disconnected_at
       FROM google_connections
       WHERE cloud_user_id = ?
       LIMIT 1`
    )
    .bind(cloudUserId)
    .first<GoogleConnectionRow>();
}

export async function storeEncryptedOAuthTokens(
  env: CfEnv,
  params: {
    connectionId: string;
    cloudUserId: string;
    googleSub: string;
    accessToken: string;
    expiresInSeconds: number;
    refreshToken?: string;
    tokenType?: string;
  }
): Promise<void> {
  const db = env.D1!;
  const now = Date.now();
  const expiresAt = now + Math.max(60, params.expiresInSeconds) * 1000;
  const encAccess = await encryptToken(
    params.accessToken,
    env.TOKEN_ENCRYPTION_KEY,
    params.cloudUserId,
    params.googleSub,
    'access_token'
  );

  let encRefreshCipher: string | null = null;
  let encRefreshIv: string | null = null;

  if (params.refreshToken) {
    const encRefresh = await encryptToken(
      params.refreshToken,
      env.TOKEN_ENCRYPTION_KEY,
      params.cloudUserId,
      params.googleSub,
      'refresh_token'
    );
    encRefreshCipher = encRefresh.ciphertext;
    encRefreshIv = encRefresh.iv;
  }

  const existing = await db
    .prepare(
      `SELECT connection_id FROM oauth_tokens WHERE connection_id = ? AND cloud_user_id = ? LIMIT 1`
    )
    .bind(params.connectionId, params.cloudUserId)
    .first<{ connection_id: string }>();

  if (existing) {
    if (encRefreshCipher && encRefreshIv) {
      await db
        .prepare(
          `UPDATE oauth_tokens
           SET key_version = ?,
               encrypted_refresh_token = ?,
               refresh_iv = ?,
               encrypted_access_token = ?,
               access_iv = ?,
               access_expires_at = ?,
               token_type = ?,
               updated_at = ?
           WHERE connection_id = ? AND cloud_user_id = ?`
        )
        .bind(
          encAccess.keyVersion,
          encRefreshCipher,
          encRefreshIv,
          encAccess.ciphertext,
          encAccess.iv,
          expiresAt,
          params.tokenType || 'Bearer',
          now,
          params.connectionId,
          params.cloudUserId
        )
        .run();
    } else {
      await db
        .prepare(
          `UPDATE oauth_tokens
           SET key_version = ?,
               encrypted_access_token = ?,
               access_iv = ?,
               access_expires_at = ?,
               token_type = ?,
               updated_at = ?
           WHERE connection_id = ? AND cloud_user_id = ?`
        )
        .bind(
          encAccess.keyVersion,
          encAccess.ciphertext,
          encAccess.iv,
          expiresAt,
          params.tokenType || 'Bearer',
          now,
          params.connectionId,
          params.cloudUserId
        )
        .run();
    }
    return;
  }

  await db
    .prepare(
      `INSERT INTO oauth_tokens
         (connection_id, cloud_user_id, key_version, encrypted_refresh_token, refresh_iv,
          encrypted_access_token, access_iv, access_expires_at, token_type, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.connectionId,
      params.cloudUserId,
      encAccess.keyVersion,
      encRefreshCipher,
      encRefreshIv,
      encAccess.ciphertext,
      encAccess.iv,
      expiresAt,
      params.tokenType || 'Bearer',
      now
    )
    .run();
}

export async function getValidGoogleAccessToken(
  env: CfEnv,
  cloudUserId: string
): Promise<{ accessToken: string; expiresAt: number; connection: GoogleConnectionRow }> {
  const db = env.D1!;
  const conn = await getGoogleConnection(env, cloudUserId);
  if (!conn || conn.status !== 'connected') {
    throw new GoogleCloudError('DRIVE_NOT_CONNECTED', 'Google Drive is not connected.', 401);
  }
  if (!hasDriveScope(conn.scopes)) {
    throw new GoogleCloudError(
      'DRIVE_PERMISSION_MISSING',
      'Google Drive file permission is missing. Please reconnect your Google account.',
      403
    );
  }

  const tok = await db
    .prepare(
      `SELECT connection_id, cloud_user_id, key_version, encrypted_refresh_token, refresh_iv,
              encrypted_access_token, access_iv, access_expires_at, token_type, updated_at
       FROM oauth_tokens
       WHERE connection_id = ? AND cloud_user_id = ?
       LIMIT 1`
    )
    .bind(conn.id, cloudUserId)
    .first<OAuthTokenRow>();

  if (!tok) {
    throw new GoogleCloudError('TOKEN_MISSING', 'Google credentials are missing. Please reconnect.', 401);
  }

  const now = Date.now();
  if (
    tok.encrypted_access_token &&
    tok.access_iv &&
    tok.access_expires_at &&
    tok.access_expires_at > now + 120_000
  ) {
    const accessToken = await decryptToken(
      tok.encrypted_access_token,
      tok.access_iv,
      tok.key_version,
      env.TOKEN_ENCRYPTION_KEY,
      cloudUserId,
      conn.google_sub,
      'access_token'
    );
    return { accessToken, expiresAt: tok.access_expires_at, connection: conn };
  }

  if (!tok.encrypted_refresh_token || !tok.refresh_iv) {
    await db
      .prepare(`UPDATE google_connections SET status = 'revoked', updated_at = ? WHERE id = ? AND cloud_user_id = ?`)
      .bind(now, conn.id, cloudUserId)
      .run();
    throw new GoogleCloudError('REFRESH_TOKEN_MISSING', 'Google session expired. Please reconnect your account.', 401);
  }

  const cfg = getGoogleOAuthConfig(env);
  if (!cfg) {
    throw new GoogleCloudError('OAUTH_NOT_CONFIGURED', 'Google OAuth configuration is incomplete.', 503);
  }

  const refreshToken = await decryptToken(
    tok.encrypted_refresh_token,
    tok.refresh_iv,
    tok.key_version,
    env.TOKEN_ENCRYPTION_KEY,
    cloudUserId,
    conn.google_sub,
    'refresh_token'
  );

  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<GoogleTokenResponse> & { error?: string };
  if (!res.ok || !data.access_token) {
    if (data.error === 'invalid_grant') {
      await db.batch([
        db
          .prepare(`UPDATE google_connections SET status = 'revoked', updated_at = ? WHERE id = ? AND cloud_user_id = ?`)
          .bind(now, conn.id, cloudUserId),
        db
          .prepare(`DELETE FROM oauth_tokens WHERE connection_id = ? AND cloud_user_id = ?`)
          .bind(conn.id, cloudUserId),
      ]);
      throw new GoogleCloudError('REFRESH_TOKEN_REVOKED', 'Google Drive access was revoked. Please reconnect.', 401);
    }
    throw new GoogleCloudError('TOKEN_REFRESH_FAILED', 'Unable to refresh Google Drive access.', 502);
  }

  const expiresIn = data.expires_in ?? 3600;
  await storeEncryptedOAuthTokens(env, {
    connectionId: conn.id,
    cloudUserId,
    googleSub: conn.google_sub,
    accessToken: data.access_token,
    expiresInSeconds: expiresIn,
    refreshToken: data.refresh_token,
    tokenType: data.token_type,
  });

  return {
    accessToken: data.access_token,
    expiresAt: now + Math.max(60, expiresIn) * 1000,
    connection: conn,
  };
}

export async function revokeGoogleTokenBestEffort(env: CfEnv, cloudUserId: string, conn: GoogleConnectionRow): Promise<void> {
  if (!env.D1) return;
  const tok = await env.D1
    .prepare(
      `SELECT key_version, encrypted_refresh_token, refresh_iv, encrypted_access_token, access_iv
       FROM oauth_tokens WHERE connection_id = ? AND cloud_user_id = ? LIMIT 1`
    )
    .bind(conn.id, cloudUserId)
    .first<OAuthTokenRow>();
  if (!tok) return;

  let tokenToRevoke: string | null = null;
  try {
    if (tok.encrypted_refresh_token && tok.refresh_iv) {
      tokenToRevoke = await decryptToken(
        tok.encrypted_refresh_token,
        tok.refresh_iv,
        tok.key_version,
        env.TOKEN_ENCRYPTION_KEY,
        cloudUserId,
        conn.google_sub,
        'refresh_token'
      );
    } else if (tok.encrypted_access_token && tok.access_iv) {
      tokenToRevoke = await decryptToken(
        tok.encrypted_access_token,
        tok.access_iv,
        tok.key_version,
        env.TOKEN_ENCRYPTION_KEY,
        cloudUserId,
        conn.google_sub,
        'access_token'
      );
    }
  } catch {
    return;
  }

  if (!tokenToRevoke) return;
  try {
    await fetch(GOOGLE_OAUTH_REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: tokenToRevoke }).toString(),
    });
  } catch {
    // Best-effort revocation; local D1 records are still removed
  }
}

async function driveJsonFetch<T>(accessToken: string, url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    if (res.status === 401) {
      throw new GoogleCloudError('DRIVE_TOKEN_EXPIRED', 'Google Drive authorization expired.', 401);
    }
    if (res.status === 403) {
      throw new GoogleCloudError('DRIVE_PERMISSION_DENIED', 'Access denied for this Google Drive resource.', 403);
    }
    if (res.status === 404) {
      throw new GoogleCloudError('DRIVE_FILE_NOT_FOUND', 'File not found in Google Drive.', 404);
    }
    throw new GoogleCloudError('DRIVE_API_ERROR', 'Google Drive request failed.', 502);
  }
  return (await res.json()) as T;
}

export async function fetchAndCacheDriveQuota(
  env: CfEnv,
  cloudUserId: string,
  connectionId: string,
  accessToken: string
): Promise<{ limitBytes: number | null; usedBytes: number | null }> {
  const url = `${GOOGLE_DRIVE_API_BASE}/about?fields=storageQuota(limit,usage)`;
  const data = await driveJsonFetch<{ storageQuota?: { limit?: string; usage?: string } }>(accessToken, url);
  const limitRaw = data.storageQuota?.limit;
  const usageRaw = data.storageQuota?.usage;
  const limitBytes = limitRaw !== undefined && Number.isFinite(Number(limitRaw)) ? Math.max(0, Number(limitRaw)) : null;
  const usedBytes = usageRaw !== undefined && Number.isFinite(Number(usageRaw)) ? Math.max(0, Number(usageRaw)) : null;

  const now = Date.now();
  await env.D1!
    .prepare(
      `UPDATE google_connections
       SET quota_limit_bytes = ?, quota_used_bytes = ?, quota_checked_at = ?, updated_at = ?
       WHERE id = ? AND cloud_user_id = ?`
    )
    .bind(limitBytes, usedBytes, now, now, connectionId, cloudUserId)
    .run();

  return { limitBytes, usedBytes };
}

export async function ensureAppRootFolder(
  env: CfEnv,
  cloudUserId: string,
  connectionId: string,
  accessToken: string,
  knownRootId: string | null
): Promise<string> {
  const db = env.D1!;
  const now = Date.now();

  // 1. Verify existing root folder if recorded
  if (knownRootId && isValidDriveId(knownRootId)) {
    try {
      const existing = await driveJsonFetch<DriveApiFile>(
        accessToken,
        `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(knownRootId)}?fields=id,name,mimeType,trashed`
      );
      if (existing.id && existing.mimeType === DRIVE_FOLDER_MIME && !existing.trashed) {
        await db
          .prepare(
            `INSERT INTO drive_folders (id, cloud_user_id, drive_folder_id, parent_drive_id, name, is_app_root, trashed, created_at, updated_at)
             VALUES (?, ?, ?, NULL, ?, 1, 0, ?, ?)
             ON CONFLICT (cloud_user_id, drive_folder_id) DO UPDATE SET
               name = excluded.name, is_app_root = 1, trashed = 0, updated_at = excluded.updated_at`
          )
          .bind(generateUuid(), cloudUserId, existing.id, existing.name || APP_ROOT_FOLDER_NAME, now, now)
          .run();
        return existing.id;
      }
    } catch {
      // Root folder deleted or inaccessible; search/recreate below
    }
  }

  // 2. Search for an existing app-tagged root folder to avoid duplicates
  const q = `mimeType = '${DRIVE_FOLDER_MIME}' and name = '${escapeDriveQueryValue(APP_ROOT_FOLDER_NAME)}' and trashed = false and appProperties has { key='win98_root' and value='1' }`;
  const listUrl = new URL(`${GOOGLE_DRIVE_API_BASE}/files`);
  listUrl.searchParams.set('q', q);
  listUrl.searchParams.set('fields', 'files(id,name,mimeType,trashed)');
  listUrl.searchParams.set('pageSize', '5');
  listUrl.searchParams.set('spaces', 'drive');

  const searchRes = await driveJsonFetch<{ files?: DriveApiFile[] }>(accessToken, listUrl.toString());
  let rootFolder = searchRes.files?.find((f) => f.id && f.mimeType === DRIVE_FOLDER_MIME && !f.trashed);

  // 3. Create root folder if none exists
  if (!rootFolder) {
    rootFolder = await driveJsonFetch<DriveApiFile>(
      accessToken,
      `${GOOGLE_DRIVE_API_BASE}/files?fields=id,name,mimeType,trashed`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: APP_ROOT_FOLDER_NAME,
          mimeType: DRIVE_FOLDER_MIME,
          appProperties: { win98_root: '1' },
        }),
      }
    );
  }

  if (!rootFolder?.id) {
    throw new GoogleCloudError('ROOT_FOLDER_FAILED', 'Unable to initialize Windows 98 Web folder in Google Drive.', 502);
  }

  await db.batch([
    db
      .prepare(`UPDATE drive_folders SET is_app_root = 0, updated_at = ? WHERE cloud_user_id = ? AND is_app_root = 1`)
      .bind(now, cloudUserId),
    db
      .prepare(
        `INSERT INTO drive_folders (id, cloud_user_id, drive_folder_id, parent_drive_id, name, is_app_root, trashed, created_at, updated_at)
         VALUES (?, ?, ?, NULL, ?, 1, 0, ?, ?)
         ON CONFLICT (cloud_user_id, drive_folder_id) DO UPDATE SET
           name = excluded.name, is_app_root = 1, trashed = 0, updated_at = excluded.updated_at`
      )
      .bind(generateUuid(), cloudUserId, rootFolder.id, rootFolder.name || APP_ROOT_FOLDER_NAME, now, now),
    db
      .prepare(`UPDATE google_connections SET root_folder_id = ?, updated_at = ? WHERE id = ? AND cloud_user_id = ?`)
      .bind(rootFolder.id, now, connectionId, cloudUserId),
  ]);

  return rootFolder.id;
}

export async function listDriveFiles(
  accessToken: string,
  options: { parentId?: string | null; search?: string | null; pageSize?: number; pageToken?: string | null }
): Promise<{ files: DriveApiFile[]; nextPageToken: string | null }> {
  const parts = ['trashed = false'];
  if (options.parentId && isValidDriveId(options.parentId)) {
    parts.push(`'${escapeDriveQueryValue(options.parentId)}' in parents`);
  }
  if (options.search && options.search.trim()) {
    const clean = options.search.trim().slice(0, 100);
    parts.push(`name contains '${escapeDriveQueryValue(clean)}'`);
  }

  const url = new URL(`${GOOGLE_DRIVE_API_BASE}/files`);
  url.searchParams.set('q', parts.join(' and '));
  url.searchParams.set('fields', 'nextPageToken,files(id,name,mimeType,size,md5Checksum,parents,modifiedTime,trashed)');
  url.searchParams.set('orderBy', 'folder,name');
  url.searchParams.set('pageSize', String(Math.min(100, Math.max(1, options.pageSize ?? 50))));
  url.searchParams.set('spaces', 'drive');
  if (options.pageToken) {
    url.searchParams.set('pageToken', options.pageToken);
  }

  const data = await driveJsonFetch<{ files?: DriveApiFile[]; nextPageToken?: string }>(accessToken, url.toString());
  return {
    files: Array.isArray(data.files) ? data.files : [],
    nextPageToken: data.nextPageToken || null,
  };
}

export async function getDriveFileMetadata(accessToken: string, fileId: string): Promise<DriveApiFile> {
  if (!isValidDriveId(fileId)) {
    throw new GoogleCloudError('INVALID_FILE_ID', 'Invalid file identifier.', 400);
  }
  const url = `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime,trashed`;
  return driveJsonFetch<DriveApiFile>(accessToken, url);
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId: string
): Promise<DriveApiFile> {
  const url = `${GOOGLE_DRIVE_API_BASE}/files?fields=id,name,mimeType,parents,modifiedTime,trashed`;
  return driveJsonFetch<DriveApiFile>(accessToken, url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: DRIVE_FOLDER_MIME,
      parents: [parentId],
    }),
  });
}

export async function uploadFileToDrive(
  accessToken: string,
  params: { name: string; mimeType: string; parentId: string; data: Uint8Array }
): Promise<DriveApiFile> {
  const boundary = `w98_${generateUuid().replace(/-/g, '')}`;
  const metadata = JSON.stringify({
    name: params.name,
    parents: [params.parentId],
    mimeType: params.mimeType,
  });

  const enc = new TextEncoder();
  const preamble = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`
  );
  const epilogue = enc.encode(`\r\n--${boundary}--\r\n`);

  const body = new Uint8Array(preamble.byteLength + params.data.byteLength + epilogue.byteLength);
  body.set(preamble, 0);
  body.set(params.data, preamble.byteLength);
  body.set(epilogue, preamble.byteLength + params.data.byteLength);

  const url = `${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime,trashed`;
  return driveJsonFetch<DriveApiFile>(accessToken, url, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: toArrayBuffer(body),
  });
}

export async function downloadFileFromDrive(accessToken: string, fileId: string): Promise<Response> {
  if (!isValidDriveId(fileId)) {
    throw new GoogleCloudError('INVALID_FILE_ID', 'Invalid file identifier.', 400);
  }
  const url = `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    if (res.status === 404) throw new GoogleCloudError('DRIVE_FILE_NOT_FOUND', 'File not found.', 404);
    if (res.status === 403) throw new GoogleCloudError('DRIVE_PERMISSION_DENIED', 'Access denied.', 403);
    throw new GoogleCloudError('DRIVE_DOWNLOAD_FAILED', 'Failed to download file from Google Drive.', 502);
  }
  return res;
}

export async function updateDriveFile(
  accessToken: string,
  fileId: string,
  patch: { name?: string; addParentId?: string; removeParentIds?: string[] }
): Promise<DriveApiFile> {
  if (!isValidDriveId(fileId)) {
    throw new GoogleCloudError('INVALID_FILE_ID', 'Invalid file identifier.', 400);
  }
  const url = new URL(`${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set('fields', 'id,name,mimeType,size,md5Checksum,parents,modifiedTime,trashed');
  if (patch.addParentId) {
    url.searchParams.set('addParents', patch.addParentId);
  }
  if (patch.removeParentIds && patch.removeParentIds.length > 0) {
    url.searchParams.set('removeParents', patch.removeParentIds.join(','));
  }

  return driveJsonFetch<DriveApiFile>(accessToken, url.toString(), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch.name ? { name: patch.name } : {}),
  });
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  if (!isValidDriveId(fileId)) {
    throw new GoogleCloudError('INVALID_FILE_ID', 'Invalid file identifier.', 400);
  }
  const res = await fetch(`${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204 && res.status !== 404) {
    if (res.status === 403) throw new GoogleCloudError('DRIVE_PERMISSION_DENIED', 'Access denied.', 403);
    throw new GoogleCloudError('DRIVE_DELETE_FAILED', 'Failed to delete file from Google Drive.', 502);
  }
}

export async function upsertDriveMetadata(
  env: CfEnv,
  cloudUserId: string,
  file: DriveApiFile,
  source: 'app' | 'picker' | 'desktop_sync' = 'app',
  localVfsPath?: string | null
): Promise<void> {
  const db = env.D1!;
  const now = Date.now();
  const parentId = file.parents?.[0] ?? null;

  if (file.mimeType === DRIVE_FOLDER_MIME) {
    await db
      .prepare(
        `INSERT INTO drive_folders (id, cloud_user_id, drive_folder_id, parent_drive_id, name, is_app_root, trashed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
         ON CONFLICT (cloud_user_id, drive_folder_id) DO UPDATE SET
           parent_drive_id = excluded.parent_drive_id,
           name = excluded.name,
           trashed = excluded.trashed,
           updated_at = excluded.updated_at`
      )
      .bind(generateUuid(), cloudUserId, file.id, parentId, file.name, file.trashed ? 1 : 0, now, now)
      .run();
    return;
  }

  const sizeBytes = file.size !== undefined && Number.isFinite(Number(file.size)) ? Math.max(0, Number(file.size)) : 0;
  const modifiedMs = file.modifiedTime ? Date.parse(file.modifiedTime) : now;
  const safeMod = Number.isFinite(modifiedMs) ? modifiedMs : now;

  await db
    .prepare(
      `INSERT INTO drive_files
         (id, cloud_user_id, drive_file_id, parent_drive_id, name, mime_type, size_bytes,
          md5_checksum, source, local_vfs_path, modified_time, trashed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (cloud_user_id, drive_file_id) DO UPDATE SET
         parent_drive_id = excluded.parent_drive_id,
         name = excluded.name,
         mime_type = excluded.mime_type,
         size_bytes = excluded.size_bytes,
         md5_checksum = excluded.md5_checksum,
         local_vfs_path = COALESCE(excluded.local_vfs_path, drive_files.local_vfs_path),
         modified_time = excluded.modified_time,
         trashed = excluded.trashed,
         updated_at = excluded.updated_at`
    )
    .bind(
      generateUuid(),
      cloudUserId,
      file.id,
      parentId,
      file.name,
      file.mimeType || 'application/octet-stream',
      sizeBytes,
      file.md5Checksum || null,
      source,
      localVfsPath ?? null,
      safeMod,
      file.trashed ? 1 : 0,
      now,
      now
    )
    .run();
}
