/**
 * Cryptographic helpers for Windows 98 Cloud Storage (Web Crypto API only).
 * - AES-256-GCM encryption with fresh random 12-byte IV per write and versioned AAD
 * - Strict 64-hex-character (32-byte) TOKEN_ENCRYPTION_KEY validation
 * - SHA-256 hashing, HMAC-SHA256 CSRF derivation, CSPRNG tokens, PKCE S256
 */

export const ENCRYPTION_KEY_VERSION = 'v1';
export const GCM_IV_BYTES = 12;

export class CryptoConfigError extends Error {
  public readonly code: 'ENCRYPTION_KEY_MISSING' | 'ENCRYPTION_KEY_INVALID';

  constructor(code: 'ENCRYPTION_KEY_MISSING' | 'ENCRYPTION_KEY_INVALID', message: string) {
    super(message);
    this.name = 'CryptoConfigError';
    this.code = code;
  }
}

export interface EncryptedSecret {
  keyVersion: string;
  ciphertext: string; // base64url
  iv: string; // base64url (12 bytes)
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(str: string): Uint8Array | null {
  if (!str || typeof str !== 'string') return null;
  try {
    const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const binary = atob(normalized + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (typeof hex !== 'string' || !/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export function generateUuid(): string {
  return crypto.randomUUID();
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(new TextEncoder().encode(input)));
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256EqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', toArrayBuffer(enc.encode(a))),
    crypto.subtle.digest('SHA-256', toArrayBuffer(enc.encode(b))),
  ]);
  return timingSafeEqualBytes(new Uint8Array(da), new Uint8Array(db));
}

export async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = randomToken(32);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(new TextEncoder().encode(verifier)));
  return {
    verifier,
    challenge: bytesToBase64Url(new Uint8Array(digest)),
  };
}

/**
 * Validates TOKEN_ENCRYPTION_KEY (must be exactly 64 hex chars -> 32 bytes)
 * and decodes it to raw key bytes.
 */
export function parseEncryptionKeyHex(rawKey: string | undefined): Uint8Array {
  const trimmed = rawKey?.trim() || '';
  if (!trimmed) {
    throw new CryptoConfigError('ENCRYPTION_KEY_MISSING', 'TOKEN_ENCRYPTION_KEY is not configured.');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    throw new CryptoConfigError(
      'ENCRYPTION_KEY_INVALID',
      'TOKEN_ENCRYPTION_KEY must be exactly 64 hexadecimal characters.'
    );
  }
  const bytes = hexToBytes(trimmed);
  if (!bytes || bytes.byteLength !== 32) {
    throw new CryptoConfigError(
      'ENCRYPTION_KEY_INVALID',
      'TOKEN_ENCRYPTION_KEY could not be decoded to 32 bytes.'
    );
  }
  return bytes;
}

async function importAesGcmKey(rawKeyBytes: Uint8Array, usages: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', toArrayBuffer(rawKeyBytes), { name: 'AES-GCM', length: 256 }, false, usages);
}

export function buildTokenAad(
  cloudUserId: string,
  googleSub: string,
  purpose: 'refresh_token' | 'access_token',
  keyVersion = ENCRYPTION_KEY_VERSION
): Uint8Array {
  return new TextEncoder().encode(`w98-oauth:${keyVersion}:${cloudUserId}:${googleSub}:${purpose}`);
}

export async function encryptToken(
  plaintext: string,
  rawKeyHex: string | undefined,
  cloudUserId: string,
  googleSub: string,
  purpose: 'refresh_token' | 'access_token'
): Promise<EncryptedSecret> {
  const keyBytes = parseEncryptionKeyHex(rawKeyHex);
  const key = await importAesGcmKey(keyBytes, ['encrypt']);
  const iv = new Uint8Array(GCM_IV_BYTES);
  crypto.getRandomValues(iv);
  const aad = buildTokenAad(cloudUserId, googleSub, purpose, ENCRYPTION_KEY_VERSION);
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
      tagLength: 128,
    },
    key,
    toArrayBuffer(new TextEncoder().encode(plaintext))
  );
  return {
    keyVersion: ENCRYPTION_KEY_VERSION,
    ciphertext: bytesToBase64Url(new Uint8Array(encrypted)),
    iv: bytesToBase64Url(iv),
  };
}

export async function decryptToken(
  ciphertextB64: string,
  ivB64: string,
  keyVersion: string,
  rawKeyHex: string | undefined,
  cloudUserId: string,
  googleSub: string,
  purpose: 'refresh_token' | 'access_token'
): Promise<string> {
  const keyBytes = parseEncryptionKeyHex(rawKeyHex);
  const ciphertext = base64UrlToBytes(ciphertextB64);
  const iv = base64UrlToBytes(ivB64);
  if (!ciphertext || !iv || iv.byteLength !== GCM_IV_BYTES) {
    throw new Error('Malformed encrypted token payload.');
  }
  const key = await importAesGcmKey(keyBytes, ['decrypt']);
  const aad = buildTokenAad(cloudUserId, googleSub, purpose, keyVersion || ENCRYPTION_KEY_VERSION);
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
      tagLength: 128,
    },
    key,
    toArrayBuffer(ciphertext)
  );
  return new TextDecoder().decode(decrypted);
}

/**
 * Derives a stable, unforgeable CSRF token for an authenticated session using HMAC-SHA256
 * so D1 only ever stores SHA-256(csrfToken) while multi-tab clients get consistent tokens.
 */
export async function deriveSessionCsrfToken(
  rawKeyHex: string | undefined,
  sessionId: string,
  sessionTokenHash: string
): Promise<string> {
  const keyBytes = parseEncryptionKeyHex(rawKeyHex);
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const msg = new TextEncoder().encode(`w98-csrf:v1:${sessionId}:${sessionTokenHash}`);
  const sig = await crypto.subtle.sign('HMAC', hmacKey, toArrayBuffer(msg));
  return bytesToBase64Url(new Uint8Array(sig));
}
