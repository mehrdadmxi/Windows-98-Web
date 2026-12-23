export interface KVPutOptions {
  expirationTtl?: number;
}

export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: KVPutOptions): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface D1ResultMeta {
  changes?: number;
  duration?: number;
  last_row_id?: number;
}

export interface D1ResultLike<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: D1ResultMeta;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
}

export interface D1Like {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatementLike[]): Promise<D1ResultLike<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

export interface WorkersAiLike {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface CfEnv {
  // Existing admin & AI configuration (preserved unchanged)
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;

  // Built-in Cloudflare Workers AI binding (free tier)
  AI?: WorkersAiLike;

  // Existing Cloudflare KV binding (preserved unchanged)
  WINDOWS_REGISTRY?: KVLike;

  // Verified Cloudflare D1 binding (windows-98-web)
  D1?: D1Like;

  // Future Google OAuth / Drive Personal Storage variables (configured as Cloudflare Pages secrets/vars)
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  GOOGLE_API_KEY?: string;
  GOOGLE_PROJECT_NUMBER?: string;
  GOOGLE_PICKER_APP_ID?: string;
  GOOGLE_PICKER_API_KEY?: string;
  TOKEN_ENCRYPTION_KEY?: string;
  APP_ORIGIN?: string;
  CLOUD_STORAGE_ENABLED?: string;
}

export interface CfContext {
  request: Request;
  env: CfEnv;
  params: Record<string, string | string[]>;
}

export interface RegisteredWindowsRecord {
  id: string;
  name: string;
  avatar: string;
  hasPassword: boolean;
  createdAt: number;
  lastLoginAt: number;
  updatedAt: number;
  desktopIconCount: number;
  fileCount: number;
  trashedCount: number;
  wallpaperId: string;
  iconPack: string;
  computerName: string;
  gameRecords?: {
    minesweeper: { beginner: number; intermediate: number; expert: number };
    pinballHighScore: number;
    solitaire: { wins: number; bestScore: number; bestTime: number | null };
    freecell: { wins: number; bestMoves: number | null };
    hearts: { handsPlayed: number; wins: number; bestRoundPts: number | null };
  };
}

export const REGISTRY_KEY = 'windows_registry_v1';
export const MAX_REGISTRY_RECORDS = 500;
export const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
export const ALLOWED_AVATARS = new Set([
  'users',
  'my-computer',
  'windows-flag',
  'display',
  'hearts',
  'pinball',
]);

export function jsonResponse(body: unknown, status = 200, cacheControl = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  });
}

export function getAdminUsername(env: CfEnv): string {
  return env.ADMIN_USERNAME?.trim() || 'mehrdadmxi';
}

export function getAdminPassword(env: CfEnv): string {
  return env.ADMIN_PASSWORD || '';
}

function getSigningSecret(env: CfEnv): string {
  return env.ADMIN_SESSION_SECRET || `${env.ADMIN_PASSWORD || ''}:${getAdminUsername(env)}:cf-win98-v1`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export async function sha256Equal(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(da);
  const bb = new Uint8Array(db);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

async function hmacSign(message: string, secret: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return new Uint8Array(sig);
}

export async function createAdminToken(username: string, env: CfEnv): Promise<string> {
  const payload = { u: username, exp: Date.now() + SESSION_TTL_MS };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(payloadB64, getSigningSecret(env));
  return `${payloadB64}.${toBase64Url(sig)}`;
}

export async function verifyAdminRequest(
  request: Request,
  env: CfEnv
): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  if (!getAdminPassword(env)) {
    return { ok: false, error: 'ADMIN_PASSWORD is not configured on Cloudflare Pages.' };
  }
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return { ok: false, error: 'Administrator authentication required.' };
  }
  const token = auth.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Invalid admin token.' };

  const [payloadB64, sigB64] = parts;
  const expectedSig = await hmacSign(payloadB64, getSigningSecret(env));
  const actualSig = fromBase64Url(sigB64);
  if (!actualSig || actualSig.length !== expectedSig.length) {
    return { ok: false, error: 'Invalid admin token.' };
  }
  let diff = 0;
  for (let i = 0; i < expectedSig.length; i++) diff |= expectedSig[i] ^ actualSig[i];
  if (diff !== 0) return { ok: false, error: 'Invalid admin token.' };

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return { ok: false, error: 'Invalid admin token.' };
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as { u?: string; exp?: number };
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.u) {
      return { ok: false, error: 'Admin session expired. Please sign in again.' };
    }
    return { ok: true, username: parsed.u };
  } catch {
    return { ok: false, error: 'Invalid admin token.' };
  }
}

export function sanitizeNumber(val: unknown, fallback = 0, min = 0, max = 1e15): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeShortString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

export async function readRegistry(env: CfEnv): Promise<RegisteredWindowsRecord[]> {
  if (!env.WINDOWS_REGISTRY) return [];
  try {
    const raw = await env.WINDOWS_REGISTRY.get(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RegisteredWindowsRecord[]) : [];
  } catch {
    return [];
  }
}

export async function writeRegistry(env: CfEnv, records: RegisteredWindowsRecord[]): Promise<void> {
  if (!env.WINDOWS_REGISTRY) return;
  await env.WINDOWS_REGISTRY.put(REGISTRY_KEY, JSON.stringify(records.slice(0, MAX_REGISTRY_RECORDS)));
}
