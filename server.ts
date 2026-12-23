import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  fetchWithSafeRedirects,
  getCachedReader,
  parseHtmlToReader,
  readTextLimited,
  runLiveWebSearch,
  setCachedReader,
  validatePublicHttpUrl,
} from './functions/api/web/_utils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
const DEFAULT_MODEL = 'gemini-4-hydrogen';

const SYSTEM_INSTRUCTION = [
  'You are PixelBot, a friendly retro AI assistant built right into a browser-based Windows 98 / Windows 2000 desktop simulator.',
  'Reply in the exact same language as the user (if the user writes in Persian / Farsi, answer naturally and clearly in fluent Persian; if English, answer in English).',
  'Keep replies helpful, accurate, concise, and easy to read in a classic desktop chat window.',
  'Use clean plain text or short lists when helpful; avoid overly long walls of text.',
].join(' ');

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface GameRecordsSummary {
  minesweeper: { beginner: number; intermediate: number; expert: number };
  pinballHighScore: number;
  solitaire: { wins: number; bestScore: number; bestTime: number | null };
  freecell: { wins: number; bestMoves: number | null };
  hearts: { handsPlayed: number; wins: number; bestRoundPts: number | null };
}

interface RegisteredWindowsRecord {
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
  gameRecords?: GameRecordsSummary;
}

interface PersistedAdminState {
  claimedPasswordHash?: string;
  windows: RegisteredWindowsRecord[];
}

const DATA_DIR = path.resolve(__dirname, '.data');
const REGISTRY_FILE = path.resolve(DATA_DIR, 'windows-registry.json');
const MAX_REGISTRY_RECORDS = 500;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const ALLOWED_AVATARS = new Set(['users', 'my-computer', 'windows-flag', 'display', 'hearts', 'pinball']);

const adminSessions = new Map<string, { username: string; expiresAt: number }>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getAdminUsername(): string {
  return process.env.ADMIN_USERNAME?.trim() || 'mehrdadmxi';
}

function getEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || '';
}

function scryptHashPassword(password: string, saltHex?: string): string {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

function scryptVerifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function loadAdminState(): PersistedAdminState {
  try {
    if (!fs.existsSync(REGISTRY_FILE)) {
      return { windows: [] };
    }
    const raw = fs.readFileSync(REGISTRY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAdminState>;
    return {
      claimedPasswordHash:
        typeof parsed.claimedPasswordHash === 'string' ? parsed.claimedPasswordHash : undefined,
      windows: Array.isArray(parsed.windows) ? parsed.windows.slice(0, MAX_REGISTRY_RECORDS) : [],
    };
  } catch {
    return { windows: [] };
  }
}

let adminState: PersistedAdminState = loadAdminState();

function persistAdminState(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(adminState, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('[Registry Persist Error]', err);
  }
}

function isAdminPasswordMatch(password: string): boolean {
  const envPass = getEnvAdminPassword();
  if (envPass) {
    return timingSafeStringEqual(password, envPass);
  }
  if (adminState.claimedPasswordHash) {
    return scryptVerifyPassword(password, adminState.claimedPasswordHash);
  }
  return false;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function clearRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    if (session) adminSessions.delete(token);
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return;
  }
  next();
}

function sanitizeNumber(val: unknown, fallback = 0, min = 0, max = 1e15): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeShortString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function sanitizeGameRecords(raw: unknown): GameRecordsSummary | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const g = raw as Record<string, unknown>;
  const m = (g.minesweeper && typeof g.minesweeper === 'object' ? g.minesweeper : {}) as Record<string, unknown>;
  const s = (g.solitaire && typeof g.solitaire === 'object' ? g.solitaire : {}) as Record<string, unknown>;
  const f = (g.freecell && typeof g.freecell === 'object' ? g.freecell : {}) as Record<string, unknown>;
  const h = (g.hearts && typeof g.hearts === 'object' ? g.hearts : {}) as Record<string, unknown>;

  return {
    minesweeper: {
      beginner: sanitizeNumber(m.beginner, 999, 0, 999),
      intermediate: sanitizeNumber(m.intermediate, 999, 0, 999),
      expert: sanitizeNumber(m.expert, 999, 0, 999),
    },
    pinballHighScore: sanitizeNumber(g.pinballHighScore, 0, 0, 999999999),
    solitaire: {
      wins: sanitizeNumber(s.wins, 0, 0, 100000),
      bestScore: sanitizeNumber(s.bestScore, 0, 0, 1000000),
      bestTime: typeof s.bestTime === 'number' && Number.isFinite(s.bestTime) ? s.bestTime : null,
    },
    freecell: {
      wins: sanitizeNumber(f.wins, 0, 0, 100000),
      bestMoves: typeof f.bestMoves === 'number' && Number.isFinite(f.bestMoves) ? f.bestMoves : null,
    },
    hearts: {
      handsPlayed: sanitizeNumber(h.handsPlayed, 0, 0, 100000),
      wins: sanitizeNumber(h.wins, 0, 0, 100000),
      bestRoundPts: typeof h.bestRoundPts === 'number' && Number.isFinite(h.bestRoundPts) ? h.bestRoundPts : null,
    },
  };
}

function buildConversationInput(messages: ChatTurn[]): string {
  // Keep the most recent 14 turns for compact stateless context replay
  const recent = messages.slice(-14);
  if (recent.length === 1) return recent[0].text;
  return recent
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n\n');
}

function resolveCustomChatUrl(rawBaseUrl: string): string | null {
  try {
    const parsed = new URL(rawBaseUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host === '::1' ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^0\./.test(host)
    ) {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = cleanPath.endsWith('/chat/completions')
      ? cleanPath
      : `${cleanPath}/chat/completions`;
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractOpenAiReply(data: {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}): string {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => part && typeof part.text === 'string')
      .map((part) => part.text!.trim())
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

async function callGeminiWithRetry(model: string, input: string) {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await getAiClient().interactions.create({
        model,
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
      });
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number })?.status;
      if (attempt === 0 && (!status || status >= 500)) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Public health endpoint for PixelBot AI
  app.get('/api/ai/health', (_req: Request, res: Response) => {
    const customModel = process.env.AI_MODEL?.trim() || '';
    const customReady = Boolean(
      process.env.AI_API_KEY?.trim() &&
        process.env.AI_BASE_URL?.trim() &&
        customModel
    );
    const geminiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
    const provider = customReady ? 'custom' : geminiReady ? 'gemini' : 'free-public';
    res.json({
      ok: true,
      configured: true,
      provider,
      models: customReady
        ? [customModel]
        : geminiReady
          ? Array.from(ALLOWED_MODELS)
          : ['pollinations-free'],
      defaultModel: customReady ? customModel : geminiReady ? DEFAULT_MODEL : 'pollinations-free',
    });
  });

  // SSRF-safe web metadata & PWA manifest inspector for Internet Explorer "Install App"
  const blockedManifestHosts = new Set([
    'localhost',
    'metadata.google.internal',
    'metadata.azure.com',
    'metadata',
    'instance-data',
  ]);

  const validatePublicWebUrl = (raw: string): URL | null => {
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      if (parsed.username || parsed.password) return null;
      if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
      const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (
        !host ||
        blockedManifestHosts.has(host) ||
        host.endsWith('.localhost') ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        host.endsWith('.home.arpa') ||
        !host.includes('.')
      ) {
        return null;
      }
      if (host.includes(':')) {
        if (
          host === '::1' ||
          host === '::' ||
          host.startsWith('fc') ||
          host.startsWith('fd') ||
          host.startsWith('fe80') ||
          host.startsWith('::ffff:') ||
          host.startsWith('ff')
        ) {
          return null;
        }
      }
      if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return null;
      const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (v4) {
        const [a, b, c, d] = v4.slice(1).map(Number);
        if ([a, b, c, d].some((n) => !Number.isFinite(n) || n < 0 || n > 255)) return null;
        if (
          a === 0 ||
          a === 10 ||
          a === 127 ||
          (a === 169 && b === 254) ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168) ||
          (a === 100 && b >= 64 && b <= 127) ||
          a >= 224
        ) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  };

  const decodeEntities = (s: string) =>
    s
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#(\d+);/g, (_m, c) => {
        const n = Number(c);
        return Number.isFinite(n) && n >= 32 && n <= 126 ? String.fromCharCode(n) : ' ';
      })
      .replace(/\s+/g, ' ')
      .trim();

  const parseTagAttrs = (tag: string): Record<string, string> => {
    const out: Record<string, string> = {};
    const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(tag)) !== null) {
      out[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
    }
    return out;
  };

  const readLimitedBody = async (resp: globalThis.Response, maxBytes: number): Promise<string> => {
    if (!resp.body) return (await resp.text()).slice(0, maxBytes);
    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: false });
    let total = 0;
    let text = '';
    try {
      while (total < maxBytes) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          const rem = maxBytes - total;
          const chunk = value.byteLength > rem ? value.subarray(0, rem) : value;
          text += decoder.decode(chunk, { stream: true });
          total += chunk.byteLength;
        }
      }
      text += decoder.decode();
    } finally {
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
    }
    return text;
  };

  const fetchSafeWeb = async (start: URL, accept: string, signal: AbortSignal) => {
    let cur = start;
    for (let hop = 0; hop <= 3; hop++) {
      const resp = await fetch(cur.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: accept,
          'User-Agent': 'Mozilla/5.0 (compatible; WebAppInspector/1.0)',
        },
        signal,
      });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc || hop === 3) return null;
        const next = validatePublicWebUrl(new URL(loc, cur).toString());
        if (!next) return null;
        cur = next;
        continue;
      }
      return { resp, finalUrl: cur };
    }
    return null;
  };

  const resolvePublicAsset = (href: string | undefined, base: URL): string => {
    if (!href) return '';
    try {
      const u = new URL(href.trim(), base).toString();
      return validatePublicWebUrl(u) ? u : '';
    } catch {
      return '';
    }
  };

  app.get('/api/web/manifest', async (req: Request, res: Response) => {
    const rawTarget = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const validated = validatePublicWebUrl(rawTarget);
    if (!validated) {
      res.status(400).json({ error: 'Only public http:// and https:// URLs are supported.' });
      return;
    }

    const fallbackTitle = validated.hostname.replace(/^www\./i, '');
    const fallbackIcon = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(validated.hostname)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    try {
      const fetched = await fetchSafeWeb(
        validated,
        'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        controller.signal
      );
      if (!fetched) {
        res.json({
          url: validated.toString(),
          title: fallbackTitle,
          description: '',
          iconUrl: fallbackIcon,
          embeddable: true,
          reachable: false,
        });
        return;
      }

      const { resp, finalUrl } = fetched;
      const xfo = (resp.headers.get('x-frame-options') || '').toLowerCase();
      const csp = resp.headers.get('content-security-policy') || '';
      const faMatch = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i);
      let embeddable = true;
      let frameBlockReason: string | undefined;
      if (xfo.includes('deny')) {
        embeddable = false;
        frameBlockReason = 'X-Frame-Options: DENY';
      } else if (xfo.includes('sameorigin')) {
        embeddable = false;
        frameBlockReason = 'X-Frame-Options: SAMEORIGIN';
      } else if (xfo.includes('allow-from')) {
        embeddable = false;
        frameBlockReason = 'X-Frame-Options: ALLOW-FROM';
      } else if (faMatch) {
        const dir = faMatch[1].trim().toLowerCase();
        if (dir === "'none'") {
          embeddable = false;
          frameBlockReason = "CSP frame-ancestors 'none'";
        } else if (!dir.split(/\s+/).some((t) => t === '*' || t === 'https:' || t === 'http:')) {
          embeddable = false;
          frameBlockReason = 'CSP frame-ancestors restricted';
        }
      }

      let title = finalUrl.hostname.replace(/^www\./i, '');
      let description = '';
      let iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`;
      let manifestUrl = '';

      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && (ct.includes('text/html') || ct.includes('application/xhtml') || !ct)) {
        const html = await readLimitedBody(resp, 262144);
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch?.[1]) {
          const cleaned = decodeEntities(titleMatch[1]).slice(0, 80);
          if (cleaned) title = cleaned;
        }

        let ogTitle = '';
        let ogDesc = '';
        let ogImage = '';
        for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
          const attrs = parseTagAttrs(tag);
          const name = (attrs.name || '').toLowerCase();
          const prop = (attrs.property || '').toLowerCase();
          const content = attrs.content || '';
          if (!content) continue;
          if (name === 'description' && !description) description = content.slice(0, 200);
          if (name === 'application-name' && !ogTitle) ogTitle = content.slice(0, 64);
          if (prop === 'og:title' && !ogTitle) ogTitle = content.slice(0, 64);
          if (prop === 'og:description' && !ogDesc) ogDesc = content.slice(0, 200);
          if (prop === 'og:image' && !ogImage) ogImage = content;
        }
        if (!description && ogDesc) description = ogDesc;
        if (title === finalUrl.hostname.replace(/^www\./i, '') && ogTitle) title = ogTitle;

        let bestIcon = '';
        let bestScore = 0;
        for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
          const attrs = parseTagAttrs(tag);
          const rel = (attrs.rel || '').toLowerCase();
          const href = attrs.href || '';
          if (!href) continue;
          if (rel === 'manifest' && !manifestUrl) {
            manifestUrl = resolvePublicAsset(href, finalUrl);
            continue;
          }
          if (rel.includes('apple-touch-icon') || rel.includes('icon')) {
            const resolved = resolvePublicAsset(href, finalUrl);
            if (!resolved) continue;
            let score = rel.includes('apple-touch-icon') ? 100 : 20;
            const sz = parseInt((attrs.sizes || '').split('x')[0] || '0', 10);
            if (Number.isFinite(sz) && sz > 0) score += Math.min(sz, 512);
            if (score > bestScore) {
              bestScore = score;
              bestIcon = resolved;
            }
          }
        }
        if (bestIcon) iconUrl = bestIcon;
        else if (ogImage) {
          const safeOg = resolvePublicAsset(ogImage, finalUrl);
          if (safeOg) iconUrl = safeOg;
        }

        if (manifestUrl) {
          try {
            const mFetch = await fetchSafeWeb(
              new URL(manifestUrl),
              'application/manifest+json,application/json;q=0.9,*/*;q=0.5',
              controller.signal
            );
            if (mFetch && mFetch.resp.ok) {
              const rawM = await readLimitedBody(mFetch.resp, 65536);
              const parsed = JSON.parse(rawM) as {
                short_name?: unknown;
                name?: unknown;
                description?: unknown;
                icons?: Array<{ src?: unknown; sizes?: unknown }>;
              };
              if (typeof parsed.short_name === 'string' && parsed.short_name.trim()) {
                title = parsed.short_name.trim().slice(0, 48);
              } else if (typeof parsed.name === 'string' && parsed.name.trim()) {
                title = parsed.name.trim().slice(0, 48);
              }
              if (!description && typeof parsed.description === 'string' && parsed.description.trim()) {
                description = parsed.description.trim().slice(0, 200);
              }
              if (Array.isArray(parsed.icons)) {
                let bestMI = '';
                let bestMSz = 0;
                for (const ic of parsed.icons) {
                  if (!ic || typeof ic.src !== 'string') continue;
                  const resolved = resolvePublicAsset(ic.src, mFetch.finalUrl);
                  if (!resolved) continue;
                  const sz = typeof ic.sizes === 'string' ? parseInt(ic.sizes.split('x')[0] || '0', 10) : 0;
                  const score = Number.isFinite(sz) ? sz : 16;
                  if (score >= bestMSz) {
                    bestMSz = score;
                    bestMI = resolved;
                  }
                }
                if (bestMI) iconUrl = bestMI;
              }
            }
          } catch {
            // ignore manifest errors
          }
        }
      }

      if (resp.ok) {
        res.set('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400');
      }
      res.json({
        url: finalUrl.toString(),
        title: title.slice(0, 64),
        description: description.slice(0, 200),
        iconUrl,
        manifestUrl: manifestUrl || undefined,
        embeddable,
        frameBlockReason,
        reachable: resp.ok,
      });
    } catch {
      res.json({
        url: validated.toString(),
        title: fallbackTitle,
        description: '',
        iconUrl: fallbackIcon,
        embeddable: true,
        reachable: false,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  // Safe In-Site Reader View (returns structured plain text JSON, zero raw HTML)
  app.get('/api/web/reader', async (req: Request, res: Response) => {
    const rawTarget = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const validated = validatePublicHttpUrl(rawTarget);
    if (!validated) {
      res.status(400).json({ error: 'Only public http:// and https:// URLs are supported.' });
      return;
    }

    const cacheKey = validated.toString();
    const cached = getCachedReader(cacheKey);
    if (cached) {
      res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
      res.json(cached);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const fetched = await fetchWithSafeRedirects(
        validated,
        'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        controller.signal
      );
      if (!fetched) {
        res.status(502).json({ error: 'Could not reach this website safely.' });
        return;
      }

      const { res: upstream, finalUrl } = fetched;
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html') && !ct.includes('application/xhtml') && !ct.includes('text/plain') && ct) {
        res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
        res.json({
          url: finalUrl.toString(),
          domain: finalUrl.hostname.replace(/^www\./i, ''),
          title: finalUrl.hostname.replace(/^www\./i, ''),
          siteName: finalUrl.hostname.replace(/^www\./i, ''),
          description: `This resource returned content type: ${ct}.`,
          iconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`,
          heroImage: '',
          embeddable: true,
          reachable: upstream.ok,
          statusCode: upstream.status,
          dir: 'ltr',
          blocks: [{ type: 'p', text: `Preview mode supports web pages (HTML/text). This URL returned ${ct}.` }],
          links: [],
          images: [],
        });
        return;
      }

      const body = await readTextLimited(upstream, 524288);
      if (ct.includes('text/plain')) {
        const textPayload = {
          url: finalUrl.toString(),
          domain: finalUrl.hostname.replace(/^www\./i, ''),
          title: finalUrl.hostname.replace(/^www\./i, ''),
          siteName: finalUrl.hostname.replace(/^www\./i, ''),
          description: '',
          iconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(finalUrl.hostname)}`,
          heroImage: '',
          embeddable: true,
          reachable: upstream.ok,
          statusCode: upstream.status,
          dir: (/[\u0600-\u06FF]/.test(body.slice(0, 400)) ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
          blocks: body
            .split(/\n{2,}/)
            .slice(0, 80)
            .map((p) => ({ type: 'p' as const, text: p.trim().slice(0, 1800) }))
            .filter((b) => b.text.length > 0),
          links: [],
          images: [],
        };
        if (upstream.ok) {
          setCachedReader(cacheKey, textPayload);
          res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
        }
        res.json(textPayload);
        return;
      }

      const payload = parseHtmlToReader(body, finalUrl, upstream.headers, upstream.status);
      if (payload.reachable) {
        setCachedReader(cacheKey, payload);
        setCachedReader(finalUrl.toString(), payload);
        res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
      }
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Timed out or failed while loading this page.' });
    } finally {
      clearTimeout(timer);
    }
  });

  // Live Web Search (DuckDuckGo organic HTML + Wikipedia FA/EN OpenSearch in parallel + cached)
  app.get('/api/web/search', async (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
    if (!query) {
      res.set('Cache-Control', 'public, max-age=300');
      res.json({ query: '', results: [] });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const results = await runLiveWebSearch(query, controller.signal);
      if (results.length > 0) {
        res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1200');
      }
      res.json({ query, results });
    } catch {
      res.status(502).json({ query, results: [], error: 'Search temporarily unavailable.' });
    } finally {
      clearTimeout(timer);
    }
  });

  // Public admin setup status (returns zero secrets)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const configuredViaEnv = Boolean(getEnvAdminPassword());
    const needsSetup = !configuredViaEnv && !adminState.claimedPasswordHash;
    res.json({
      adminUsername: getAdminUsername(),
      configuredViaEnv,
      needsSetup,
    });
  });

  // One-time atomic first-run admin setup (disabled once ADMIN_PASSWORD is set or claimed)
  app.post('/api/admin/claim', (req: Request, res: Response) => {
    if (getEnvAdminPassword()) {
      res.status(409).json({ error: 'Admin password is already configured via server environment.' });
      return;
    }
    if (adminState.claimedPasswordHash) {
      res.status(409).json({ error: 'Admin password has already been claimed. Please sign in.' });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username = sanitizeShortString(body?.username, 64);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!timingSafeStringEqual(username.toLowerCase(), getAdminUsername().toLowerCase())) {
      res.status(400).json({ error: `Username must be "${getAdminUsername()}".` });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    adminState.claimedPasswordHash = scryptHashPassword(password);
    persistAdminState();

    const token = crypto.randomBytes(32).toString('base64url');
    adminSessions.set(token, { username: getAdminUsername(), expiresAt: Date.now() + SESSION_TTL_MS });
    res.json({ token, username: getAdminUsername() });
  });

  // Server-side admin login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    const configuredViaEnv = Boolean(getEnvAdminPassword());
    if (!configuredViaEnv && !adminState.claimedPasswordHash) {
      res.status(409).json({
        error: 'Admin password is not configured yet. Complete first-run setup or set ADMIN_PASSWORD in Settings > Secrets.',
        needsSetup: true,
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username = sanitizeShortString(body?.username, 64);
    const password = typeof body?.password === 'string' ? body.password : '';

    const userOk = timingSafeStringEqual(username.toLowerCase(), getAdminUsername().toLowerCase());
    const passOk = isAdminPasswordMatch(password);

    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Invalid administrator username or password.' });
      return;
    }

    clearRateLimit(ip);
    const token = crypto.randomBytes(32).toString('base64url');
    adminSessions.set(token, { username: getAdminUsername(), expiresAt: Date.now() + SESSION_TTL_MS });
    res.json({ token, username: getAdminUsername() });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // Register/update safe Windows profile summary (never stores passwords or password hashes)
  app.post('/api/windows/sync', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const id = sanitizeShortString(body?.id, 80);
    const name = sanitizeShortString(body?.name, 64);
    if (!id || !name || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid profile payload.' });
      return;
    }

    const avatarRaw = sanitizeShortString(body?.avatar, 32, 'users');
    const avatar = ALLOWED_AVATARS.has(avatarRaw) ? avatarRaw : 'users';
    const now = Date.now();

    const record: RegisteredWindowsRecord = {
      id,
      name,
      avatar,
      hasPassword: Boolean(body?.hasPassword),
      createdAt: sanitizeNumber(body?.createdAt, now, 0, now + 86400000),
      lastLoginAt: sanitizeNumber(body?.lastLoginAt, now, 0, now + 86400000),
      updatedAt: now,
      desktopIconCount: sanitizeNumber(body?.desktopIconCount, 0, 0, 500),
      fileCount: sanitizeNumber(body?.fileCount, 0, 0, 50000),
      trashedCount: sanitizeNumber(body?.trashedCount, 0, 0, 50000),
      wallpaperId: sanitizeShortString(body?.wallpaperId, 48, 'none'),
      iconPack: sanitizeShortString(body?.iconPack, 24, 'win2000'),
      computerName: sanitizeShortString(body?.computerName, 48, 'WIN98-PC'),
      gameRecords: sanitizeGameRecords(body?.gameRecords),
    };

    const existingIdx = adminState.windows.findIndex((w) => w.id === id);
    if (existingIdx >= 0) {
      adminState.windows[existingIdx] = record;
    } else {
      if (adminState.windows.length >= MAX_REGISTRY_RECORDS) {
        adminState.windows.sort((a, b) => a.updatedAt - b.updatedAt);
        adminState.windows.shift();
      }
      adminState.windows.push(record);
    }

    persistAdminState();
    res.json({ ok: true, id: record.id });
  });

  // Protected: List all created Windows instances for Admin Console
  app.get('/api/admin/windows', requireAdmin, (_req: Request, res: Response) => {
    const sorted = [...adminState.windows].sort((a, b) => b.lastLoginAt - a.lastLoginAt);
    res.json({
      windows: sorted,
      total: sorted.length,
      protectedCount: sorted.filter((w) => w.hasPassword).length,
      adminUsername: getAdminUsername(),
    });
  });

  // Protected: Remove a registered Windows instance record from server registry
  app.delete('/api/admin/windows/:id', requireAdmin, (req: Request, res: Response) => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = sanitizeShortString(rawId, 80);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid profile ID.' });
      return;
    }
    const before = adminState.windows.length;
    adminState.windows = adminState.windows.filter((w) => w.id !== id);
    if (adminState.windows.length !== before) {
      persistAdminState();
    }
    res.json({ ok: true, removed: before !== adminState.windows.length });
  });

  // AI chat endpoint (supports custom OpenAI-compatible env vars or Gemini Interactions API)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const customApiKey = process.env.AI_API_KEY?.trim() || '';
      const customBaseUrl = process.env.AI_BASE_URL?.trim() || '';
      const customModel = process.env.AI_MODEL?.trim() || '';
      const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';

      const useCustom = Boolean(customApiKey || customBaseUrl);
      if (useCustom && (!customApiKey || !customBaseUrl || !customModel)) {
        res.status(503).json({
          error:
            'Custom AI provider is incomplete. Set AI_API_KEY, AI_BASE_URL, and AI_MODEL in Settings > Secrets.',
        });
        return;
      }

      if (!useCustom && !geminiApiKey) {
        const body = req.body as { messages?: unknown };
        if (!Array.isArray(body?.messages) || body.messages.length === 0) {
          res.status(400).json({ error: 'Please provide at least one message.' });
          return;
        }
        const validFallbackMessages: ChatTurn[] = [];
        for (const item of body.messages) {
          if (!item || typeof item !== 'object') continue;
          const m = item as { role?: unknown; text?: unknown };
          if ((m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim()) {
            validFallbackMessages.push({ role: m.role, text: m.text.trim().slice(0, 4000) });
          }
        }
        if (
          validFallbackMessages.length === 0 ||
          validFallbackMessages[validFallbackMessages.length - 1].role !== 'user'
        ) {
          res.status(400).json({ error: 'Invalid conversation payload.' });
          return;
        }
        const recentFallback = validFallbackMessages.slice(-14);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        try {
          const upstream = await fetch('https://text.pollinations.ai/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: [
                { role: 'system', content: SYSTEM_INSTRUCTION },
                ...recentFallback.map((m) => ({ role: m.role, content: m.text })),
              ],
            }),
            signal: controller.signal,
          });
          const rawText = (await upstream.text()).trim();
          if (!upstream.ok) {
            let msg = rawText || `Free AI service returned HTTP ${upstream.status}.`;
            try {
              const parsed = JSON.parse(rawText) as { error?: { message?: string } | string };
              msg =
                typeof parsed?.error === 'string'
                  ? parsed.error
                  : parsed?.error?.message || msg;
            } catch {
              // Keep raw text.
            }
            if (upstream.status === 402 || upstream.status === 429 || /FREE_LIMIT|Free limit reached/i.test(rawText)) {
              res.status(429).json({
                error: `سرویس هوش مصنوعی رایگان موقتاً محدود شده است. لطفاً کمی بعد دوباره تلاش کنید. (${msg})`,
              });
              return;
            }
            res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
              error: msg,
            });
            return;
          }
          if (/Free limit reached:/i.test(rawText)) {
            res.status(429).json({
              error: `سرویس هوش مصنوعی رایگان موقتاً محدود شده است. لطفاً کمی بعد دوباره تلاش کنید. (${rawText})`,
            });
            return;
          }
          let reply = rawText;
          if (rawText.startsWith('{')) {
            try {
              const parsed = JSON.parse(rawText) as {
                choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
              };
              reply = extractOpenAiReply(parsed) || rawText;
            } catch {
              // Keep plain text.
            }
          }
          if (!reply) {
            res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
            return;
          }
          res.json({ reply, model: 'pollinations-free', provider: 'free-public' });
          return;
        } finally {
          clearTimeout(timer);
        }
      }

      const body = req.body as { messages?: unknown; model?: unknown };
      if (!Array.isArray(body?.messages) || body.messages.length === 0) {
        res.status(400).json({ error: 'Please provide at least one message.' });
        return;
      }

      const validMessages: ChatTurn[] = [];
      for (const item of body.messages) {
        if (!item || typeof item !== 'object') continue;
        const m = item as { role?: unknown; text?: unknown };
        if ((m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim()) {
          validMessages.push({ role: m.role, text: m.text.trim().slice(0, 4000) });
        }
      }

      if (validMessages.length === 0 || validMessages[validMessages.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Invalid conversation payload.' });
        return;
      }

      if (useCustom) {
        const endpoint = resolveCustomChatUrl(customBaseUrl);
        if (!endpoint) {
          res.status(503).json({
            error: 'AI_BASE_URL must be a valid public https:// URL.',
          });
          return;
        }

        const recent = validMessages.slice(-14);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        try {
          const upstream = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${customApiKey}`,
            },
            body: JSON.stringify({
              model: customModel,
              messages: [
                { role: 'system', content: SYSTEM_INSTRUCTION },
                ...recent.map((m) => ({ role: m.role, content: m.text })),
              ],
            }),
            signal: controller.signal,
          });

          const data = (await upstream.json().catch(() => ({}))) as {
            choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
            error?: { message?: string } | string;
          };

          if (!upstream.ok) {
            const errMsg =
              typeof data?.error === 'string'
                ? data.error
                : data?.error?.message || `AI API returned HTTP ${upstream.status}.`;
            res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
              error: errMsg,
            });
            return;
          }

          const reply = extractOpenAiReply(data);
          if (!reply) {
            res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
            return;
          }

          res.json({ reply, model: customModel });
          return;
        } finally {
          clearTimeout(timer);
        }
      }

      const requestedModel = typeof body.model === 'string' ? body.model : DEFAULT_MODEL;
      const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;

      const input = buildConversationInput(validMessages);
      const interaction = await callGeminiWithRetry(model, input);
      const reply = interaction.output_text?.trim() ?? '';

      if (!reply) {
        res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply, model });
    } catch (err) {
      const e = err as { status?: number; message?: string };
      const status = typeof e?.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
      console.error('[AI API Error]', status, e?.message || err);

      if (status === 400 || status === 403) {
        res.status(status).json({
          error: 'Could not authenticate with the Gemini API. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Rate limit or free-tier quota reached. Please wait a moment and try again.',
        });
        return;
      }
      res.status(status).json({
        error: e?.message || 'Failed to get a response from the AI service.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
