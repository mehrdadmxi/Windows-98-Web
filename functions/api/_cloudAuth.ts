/**
 * Shared authentication, session, cookie, CSRF, Origin, and feature-flag helpers
 * for Windows 98 Cloud Storage (Cloudflare Pages Functions).
 *
 * Strictly isolated from existing admin Bearer-token authentication and
 * existing WINDOWS_REGISTRY["windows_registry_v1"] data.
 */
import { CfEnv, D1Like } from './_shared';
import {
  CryptoConfigError,
  deriveSessionCsrfToken,
  generateUuid,
  parseEncryptionKeyHex,
  randomToken,
  sha256EqualStrings,
  sha256Hex,
} from './_crypto';

export const CLOUD_SESSION_COOKIE = '__Host-w98_sid';
export const OAUTH_BINDING_COOKIE = '__Host-w98_oauth_state';
export const CLOUD_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const CLOUD_SESSION_RENEW_AFTER_MS = 24 * 60 * 60 * 1000; // Renew sliding expiry daily
export const OAUTH_STATE_TTL_SECONDS = 600;
export const DEFAULT_APP_ORIGIN = 'https://www.windowsweb.ir';

export interface CloudUserRow {
  id: string;
  google_sub: string;
  email: string;
  email_verified: number;
  display_name: string | null;
  picture_url: string | null;
  status: string;
  created_at: number;
  updated_at: number;
  last_login_at: number;
}

export interface CloudSessionContext {
  sessionId: string;
  tokenHash: string;
  csrfTokenHash: string;
  csrfToken: string;
  expiresAt: number;
  lastSeenAt: number;
  user: CloudUserRow;
  setCookieHeader?: string;
}

interface SessionJoinRow {
  session_id: string;
  token_hash: string;
  csrf_token_hash: string;
  expires_at: number;
  last_seen_at: number;
  revoked_at: number | null;
  user_id: string;
  google_sub: string;
  email: string;
  email_verified: number;
  display_name: string | null;
  picture_url: string | null;
  user_status: string;
  user_created_at: number;
  user_updated_at: number;
  user_last_login_at: number;
}

export function isCloudStorageEnabled(env: CfEnv): boolean {
  return env.CLOUD_STORAGE_ENABLED?.trim().toLowerCase() === 'true';
}

export function getAppOrigin(env: CfEnv): string {
  const configured = env.APP_ORIGIN?.trim() || DEFAULT_APP_ORIGIN;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:') return DEFAULT_APP_ORIGIN;
    return parsed.origin;
  } catch {
    return DEFAULT_APP_ORIGIN;
  }
}

export function cloudJsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string | string[]>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item);
      } else {
        headers.set(k, v);
      }
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function cloudRedirectResponse(location: string, setCookies: string[] = []): Response {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  for (const c of setCookies) {
    headers.append('Set-Cookie', c);
  }
  return new Response(null, { status: 302, headers });
}

export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  // Reject control characters or scheme injection
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return '/';
  try {
    const u = new URL(trimmed, DEFAULT_APP_ORIGIN);
    if (u.origin !== DEFAULT_APP_ORIGIN) return '/';
    return `${u.pathname}${u.search}`;
  } catch {
    return '/';
  }
}

export function parseCookieHeader(request: Request, cookieName: string): string | null {
  const raw = request.headers.get('Cookie') || '';
  if (!raw) return null;
  const parts = raw.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (name === cookieName) {
      const value = part.slice(eq + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export function buildSessionCookie(rawToken: string, maxAgeSeconds = Math.floor(CLOUD_SESSION_TTL_MS / 1000)): string {
  // __Host- prefix requires Secure, Path=/, and NO Domain attribute.
  return `${CLOUD_SESSION_COOKIE}=${encodeURIComponent(rawToken)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function buildClearSessionCookie(): string {
  return `${CLOUD_SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function buildOAuthBindingCookie(bindingValue: string): string {
  return `${OAUTH_BINDING_COOKIE}=${encodeURIComponent(bindingValue)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${OAUTH_STATE_TTL_SECONDS}`;
}

export function buildClearOAuthBindingCookie(): string {
  return `${OAUTH_BINDING_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function getD1(env: CfEnv): D1Like | null {
  return env.D1 ?? null;
}

export function requireCloudFeature(env: CfEnv): Response | null {
  if (!isCloudStorageEnabled(env)) {
    return cloudJsonResponse(
      { error: 'Cloud storage is currently disabled.', code: 'CLOUD_STORAGE_DISABLED' },
      503
    );
  }
  if (!env.D1) {
    return cloudJsonResponse(
      { error: 'Cloud storage database is not configured.', code: 'D1_NOT_CONFIGURED' },
      503
    );
  }
  try {
    parseEncryptionKeyHex(env.TOKEN_ENCRYPTION_KEY);
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return cloudJsonResponse({ error: 'Cloud storage security configuration is incomplete.', code: err.code }, 503);
    }
    return cloudJsonResponse({ error: 'Cloud storage security configuration is incomplete.', code: 'CRYPTO_CONFIG_ERROR' }, 503);
  }
  return null;
}

export function verifyRequestOrigin(request: Request, env: CfEnv, required = true): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return !required;
  const expected = getAppOrigin(env);
  try {
    return new URL(origin).origin === expected;
  } catch {
    return false;
  }
}

export function requireJsonContentType(request: Request): boolean {
  const ct = request.headers.get('Content-Type') || '';
  return ct.toLowerCase().split(';')[0].trim() === 'application/json';
}

export function truncateIpPrefix(request: Request): string | null {
  const ip = request.headers.get('CF-Connecting-IP')?.trim();
  if (!ip) return null;
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : null;
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').slice(0, 3);
    return `${parts.join(':')}::/48`;
  }
  return null;
}

export async function createCloudSession(
  env: CfEnv,
  request: Request,
  cloudUserId: string
): Promise<{ rawToken: string; csrfToken: string; cookie: string; sessionId: string; expiresAt: number }> {
  const db = env.D1!;
  const sessionId = generateUuid();
  const rawToken = randomToken(32); // 256-bit opaque token
  const tokenHash = await sha256Hex(rawToken);
  const csrfToken = await deriveSessionCsrfToken(env.TOKEN_ENCRYPTION_KEY, sessionId, tokenHash);
  const csrfTokenHash = await sha256Hex(csrfToken);
  const now = Date.now();
  const expiresAt = now + CLOUD_SESSION_TTL_MS;
  const ua = (request.headers.get('User-Agent') || '').slice(0, 256) || null;
  const ipPrefix = truncateIpPrefix(request);

  await db
    .prepare(
      `INSERT INTO cloud_sessions
         (id, cloud_user_id, token_hash, csrf_token_hash, user_agent, ip_prefix, created_at, last_seen_at, expires_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .bind(sessionId, cloudUserId, tokenHash, csrfTokenHash, ua, ipPrefix, now, now, expiresAt)
    .run();

  return {
    rawToken,
    csrfToken,
    cookie: buildSessionCookie(rawToken),
    sessionId,
    expiresAt,
  };
}

export async function readCloudSession(
  request: Request,
  env: CfEnv
): Promise<CloudSessionContext | null> {
  if (!env.D1) return null;
  const rawToken = parseCookieHeader(request, CLOUD_SESSION_COOKIE);
  if (!rawToken || rawToken.length < 32 || rawToken.length > 128) return null;

  try {
    parseEncryptionKeyHex(env.TOKEN_ENCRYPTION_KEY);
  } catch {
    return null;
  }

  const tokenHash = await sha256Hex(rawToken);
  const row = await env.D1
    .prepare(
      `SELECT
         s.id AS session_id,
         s.token_hash,
         s.csrf_token_hash,
         s.expires_at,
         s.last_seen_at,
         s.revoked_at,
         u.id AS user_id,
         u.google_sub,
         u.email,
         u.email_verified,
         u.display_name,
         u.picture_url,
         u.status AS user_status,
         u.created_at AS user_created_at,
         u.updated_at AS user_updated_at,
         u.last_login_at AS user_last_login_at
       FROM cloud_sessions s
       INNER JOIN cloud_users u ON u.id = s.cloud_user_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .bind(tokenHash)
    .first<SessionJoinRow>();

  if (!row) return null;
  const now = Date.now();
  if (row.revoked_at !== null || row.expires_at <= now || row.user_status !== 'active') {
    return null;
  }

  const csrfToken = await deriveSessionCsrfToken(env.TOKEN_ENCRYPTION_KEY, row.session_id, row.token_hash);
  const expectedCsrfHash = await sha256Hex(csrfToken);
  if (!(await sha256EqualStrings(expectedCsrfHash, row.csrf_token_hash))) {
    return null;
  }

  let expiresAt = row.expires_at;
  let lastSeenAt = row.last_seen_at;
  let setCookieHeader: string | undefined;

  // Sliding session renewal once per day
  if (now - row.last_seen_at >= CLOUD_SESSION_RENEW_AFTER_MS) {
    expiresAt = now + CLOUD_SESSION_TTL_MS;
    lastSeenAt = now;
    await env.D1
      .prepare(`UPDATE cloud_sessions SET last_seen_at = ?, expires_at = ? WHERE id = ? AND cloud_user_id = ?`)
      .bind(now, expiresAt, row.session_id, row.user_id)
      .run();
    setCookieHeader = buildSessionCookie(rawToken);
  }

  return {
    sessionId: row.session_id,
    tokenHash: row.token_hash,
    csrfTokenHash: row.csrf_token_hash,
    csrfToken,
    expiresAt,
    lastSeenAt,
    setCookieHeader,
    user: {
      id: row.user_id,
      google_sub: row.google_sub,
      email: row.email,
      email_verified: row.email_verified,
      display_name: row.display_name,
      picture_url: row.picture_url,
      status: row.user_status,
      created_at: row.user_created_at,
      updated_at: row.user_updated_at,
      last_login_at: row.user_last_login_at,
    },
  };
}

export async function revokeCloudSession(env: CfEnv, sessionId: string, cloudUserId: string): Promise<void> {
  if (!env.D1) return;
  await env.D1
    .prepare(
      `UPDATE cloud_sessions SET revoked_at = ? WHERE id = ? AND cloud_user_id = ? AND revoked_at IS NULL`
    )
    .bind(Date.now(), sessionId, cloudUserId)
    .run();
}

export async function revokeAllUserSessions(env: CfEnv, cloudUserId: string): Promise<void> {
  if (!env.D1) return;
  await env.D1
    .prepare(`UPDATE cloud_sessions SET revoked_at = ? WHERE cloud_user_id = ? AND revoked_at IS NULL`)
    .bind(Date.now(), cloudUserId)
    .run();
}

export interface AuthGuardOptions {
  requireCsrf?: boolean;
  requireOrigin?: boolean;
}

export async function requireCloudSession(
  request: Request,
  env: CfEnv,
  options: AuthGuardOptions = {}
): Promise<{ ok: true; session: CloudSessionContext } | { ok: false; response: Response }> {
  const featureErr = requireCloudFeature(env);
  if (featureErr) return { ok: false, response: featureErr };

  if (options.requireOrigin && !verifyRequestOrigin(request, env, true)) {
    return {
      ok: false,
      response: cloudJsonResponse({ error: 'Invalid request origin.', code: 'INVALID_ORIGIN' }, 403),
    };
  }

  const session = await readCloudSession(request, env);
  if (!session) {
    return {
      ok: false,
      response: cloudJsonResponse(
        { error: 'Cloud authentication required.', code: 'SESSION_REQUIRED' },
        401,
        { 'Set-Cookie': buildClearSessionCookie() }
      ),
    };
  }

  if (options.requireCsrf) {
    const provided = request.headers.get('X-CSRF-Token')?.trim() || '';
    if (!provided) {
      return {
        ok: false,
        response: cloudJsonResponse({ error: 'Missing CSRF token.', code: 'CSRF_INVALID' }, 403),
      };
    }
    const providedHash = await sha256Hex(provided);
    if (!(await sha256EqualStrings(providedHash, session.csrfTokenHash))) {
      return {
        ok: false,
        response: cloudJsonResponse({ error: 'Invalid CSRF token.', code: 'CSRF_INVALID' }, 403),
      };
    }
  }

  return { ok: true, session };
}

export async function readSafeJsonBody(
  request: Request,
  maxBytes = 16 * 1024
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  if (!requireJsonContentType(request)) {
    return {
      ok: false,
      response: cloudJsonResponse({ error: 'Content-Type must be application/json.', code: 'INVALID_CONTENT_TYPE' }, 415),
    };
  }
  const lenHeader = Number(request.headers.get('Content-Length') || 0);
  if (Number.isFinite(lenHeader) && lenHeader > maxBytes) {
    return {
      ok: false,
      response: cloudJsonResponse({ error: 'Request payload is too large.', code: 'PAYLOAD_TOO_LARGE' }, 413),
    };
  }
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) {
      return {
        ok: false,
        response: cloudJsonResponse({ error: 'Request payload is too large.', code: 'PAYLOAD_TOO_LARGE' }, 413),
      };
    }
    if (!raw.trim()) {
      return { ok: true, data: {} };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: cloudJsonResponse({ error: 'Invalid JSON object.', code: 'INVALID_JSON' }, 400),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: cloudJsonResponse({ error: 'Invalid JSON body.', code: 'INVALID_JSON' }, 400),
    };
  }
}

export function withSessionCookie(res: Response, session: CloudSessionContext): Response {
  if (!session.setCookieHeader) return res;
  const headers = new Headers(res.headers);
  headers.append('Set-Cookie', session.setCookieHeader);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
