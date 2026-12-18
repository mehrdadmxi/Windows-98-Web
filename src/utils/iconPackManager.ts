import JSZip from 'jszip';
import { IconName } from '../types/os';
import { getProfileDbName } from './userProfiles';

const DB_NAME = 'Win98CustomIconsDB';
const DB_VERSION = 1;
const STORE_NAME = 'icons';
const PACK_KEY = 'pack';
const META_KEY = 'meta';

export interface CustomIconMeta {
  count: number;
  fileName: string;
  importedAt: number;
  matchedNames: IconName[];
}

export interface ImportZipResult {
  matched: number;
  totalImages: number;
  names: IconName[];
}

const iconCache = new Map<IconName, string>();
let cachedMeta: CustomIconMeta | null = null;
let loadedOnce = false;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(getProfileDbName(DB_NAME), DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadCustomIconPack(): Promise<CustomIconMeta | null> {
  try {
    const [pack, meta] = await Promise.all([
      idbGet<Record<string, string>>(PACK_KEY),
      idbGet<CustomIconMeta>(META_KEY),
    ]);
    iconCache.clear();
    if (pack && typeof pack === 'object') {
      for (const [k, v] of Object.entries(pack)) {
        if (typeof v === 'string' && v.startsWith('data:image/')) {
          iconCache.set(k as IconName, v);
        }
      }
    }
    cachedMeta = meta ?? (iconCache.size > 0
      ? {
          count: iconCache.size,
          fileName: 'Imported Pack',
          importedAt: Date.now(),
          matchedNames: Array.from(iconCache.keys()),
        }
      : null);
    loadedOnce = true;
    return cachedMeta;
  } catch {
    loadedOnce = true;
    return null;
  }
}

export function isCustomIconPackLoaded(): boolean {
  return loadedOnce;
}

export function getCustomIcon(name: IconName): string | undefined {
  return iconCache.get(name);
}

export function getCustomIconMeta(): CustomIconMeta | null {
  return cachedMeta;
}

export function getAllCustomIconNames(): IconName[] {
  return Array.from(iconCache.keys());
}

const IMAGE_EXT_PRIORITY: Record<string, number> = {
  png: 4,
  svg: 3,
  ico: 2,
  gif: 1,
};

function getMimeType(ext: string): string | null {
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'svg':
      return 'image/svg+xml';
    case 'ico':
      return 'image/x-icon';
    case 'gif':
      return 'image/gif';
    default:
      return null;
  }
}

/**
 * Normalizes a file path/name and maps it to a known OS IconName.
 * Ordered from most specific to least specific to match packs like
 * windowsicons.alexmeub.com (Windows 2000) accurately.
 */
export function matchFilenameToIcon(path: string): IconName | null {
  const filePart = path.split('/').pop() || path;
  const stem = filePart.replace(/\.[^.]+$/, '');
  const s = stem
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return null;

  // Ignore tiny overlay/mask files or macOS metadata
  if (s.startsWith('.') || s.includes('mac os x')) return null;

  const has = (...terms: string[]) => terms.every((t) => s.includes(t));
  const any = (...terms: string[]) => terms.some((t) => s.includes(t));

  // Recycle Bin (check full before empty!)
  if (any('recycle', 'trash', 'wastebasket', 'waste basket', 'bin')) {
    if (any('full', 'filled', 'used', 'nonempty', 'non empty')) return 'recycle-bin-full';
    if (any('empty', 'clear', 'blank')) return 'recycle-bin-empty';
    return 'recycle-bin-empty';
  }

  // My Computer / Computer
  if (has('my', 'computer') || s === 'computer' || s === 'this pc' || has('workstation') || has('desktop', 'computer') || s === 'shell32 16' || s === 'shell32 15') {
    return 'my-computer';
  }

  // My Documents (before generic folder/documents)
  if (has('my', 'document') || s === 'mydocuments' || s === 'mydocs') {
    return 'my-documents';
  }

  // Network Neighborhood / My Network Places
  if (any('network neighborhood', 'network places', 'my network', 'entire network', 'network globe', 'neighborhood')) {
    return 'network';
  }

  // Internet Explorer (before generic explorer!)
  if (any('internet explorer', 'iexplore', 'ie5', 'ie4', 'ie6', 'msie') || s === 'ie' || s === 'internet') {
    return 'ie';
  }

  // Outlook Express / Mail
  if (any('outlook express', 'outlook', 'msimn', 'wab')) return 'outlook';
  if (any('e mail', 'email', 'mail', 'envelope', 'inbox')) return 'mail';

  // Briefcase
  if (any('briefcase', 'syncui')) return 'briefcase';

  // Windows Explorer
  if (any('windows explorer', 'file explorer') || s === 'explorer') return 'explorer';

  // Command Prompt / MS-DOS
  if (any('ms dos', 'msdos', 'command prompt', 'dos prompt', 'cmd') || s === 'command') return 'cmd';

  // Volume mute (before volume!)
  if (any('mute', 'muted', 'no sound', 'volume off', 'sound off', 'speaker off')) return 'volume-mute';
  if (any('volume', 'speaker', 'sndvol', 'audio level')) return 'volume';

  // Sound Recorder & Media Player
  if (any('sound recorder', 'sndrec', 'microphone', 'record')) return 'sound-recorder';
  if (any('media player', 'mplayer', 'wmplayer', 'mplay32', 'windows media')) return 'media-player';

  // Accessories & Apps
  if (any('notepad', 'text editor')) return 'notepad';
  if (any('wordpad', 'write')) return 'wordpad';
  if (any('mspaint', 'paint', 'paintbrush', 'pbrush')) return 'paint';
  if (any('calculator', 'calc')) return 'calculator';
  if (any('character map', 'charmap')) return 'charmap';
  if (any('control panel', 'control')) return 'control-panel';
  if (any('printer', 'printers', 'print')) return 'printer';

  // Games
  if (any('minesweeper', 'winmine', 'mine')) return 'minesweeper';
  if (any('solitaire', 'sol')) return 'solitaire';
  if (any('freecell', 'free cell')) return 'freecell';
  if (any('hearts', 'mshearts')) return 'hearts';
  if (any('pinball', 'space cadet')) return 'pinball';

  // Drives (check floppy/cd before hard drive!)
  if (any('floppy', 'diskette', '3 5', '3.5', 'drive a', '5 25', '5.25')) return 'drive-a';
  if (any('cd rom', 'cdrom', 'compact disc', 'compact disk', 'dvd', 'optical', 'drive d', 'cd drive')) return 'drive-cd';
  if (any('hard drive', 'hard disk', 'local disk', 'fixed disk', 'drive c', 'hdd', 'disk drive')) return 'drive-c';

  // Folders (open before closed!)
  if (has('folder', 'open') || has('open', 'dir') || s === 'openfolder') return 'folder-open';
  if (any('programs', 'program group', 'start programs')) return 'programs';
  if (any('documents', 'recent docs', 'my docs')) return 'documents';
  if (any('folder', 'directory', 'closed folder', 'directory closed')) return 'folder';

  // Control Panel applets & System
  if (any('display', 'monitor', 'screen', 'desk cpl', 'wallpaper')) return 'display';
  if (any('mouse', 'pointer', 'cursor')) return 'mouse';
  if (any('keyboard', 'kbd')) return 'keyboard';
  if (any('sounds', 'multimedia', 'mmsys', 'audio')) return 'sounds';
  if (any('date', 'time', 'clock', 'timedate')) return 'datetime';
  if (any('regional', 'globe', 'intl', 'world', 'language')) return 'regional';
  if (any('add remove', 'addremove', 'appwiz', 'uninstall', 'software', 'install')) return 'add-remove';
  if (any('internet options', 'inetcpl', 'web settings')) return 'internet-options';
  if (any('taskbar', 'start menu props')) return 'taskbar-props';
  if (any('system properties', 'sysdm') || s === 'system') return 'system';

  // Start menu actions
  if (any('settings', 'gear', 'options', 'preferences')) return 'settings';
  if (any('find', 'search', 'magnifying', 'magnifier')) return 'find';
  if (any('help', 'winhelp', 'winhlp', 'chm', 'manual', 'book')) return 'help';
  if (s === 'run' || any('run dialog', 'execute')) return 'run';
  if (any('log off', 'logoff', 'sign out', 'key')) return 'logoff';
  if (any('shut down', 'shutdown', 'power', 'turn off', 'sleep')) return 'shutdown';
  if (any('windows flag', 'windows logo', 'winflag', 'start flag') || s === 'windows') return 'windows-flag';
  if (any('users', 'user account', 'profile', 'person', 'people')) return 'users';

  // Status / Message icons
  if (any('error', 'stop', 'critical', 'no entry')) return 'msg-error';
  if (any('warning', 'exclamation', 'alert', 'caution')) return 'msg-warning';
  if (any('information', 'info')) return 'msg-info';
  if (any('question', 'query')) return 'msg-question';

  // File types
  if (any('text file', 'txt', 'readme', 'document text', 'log file', 'ini')) return 'file-text';
  if (any('doc', 'rtf', 'word doc', 'write file')) return 'file-doc';
  if (any('bitmap', 'bmp', 'image', 'picture', 'jpeg', 'jpg', 'gif', 'png', 'photo')) return 'file-image';
  if (any('wav', 'mp3', 'midi', 'mid', 'music', 'song', 'sound file')) return 'file-audio';
  if (any('html', 'htm', 'webpage', 'web page', 'url')) return 'file-html';
  if (any('exe', 'application', 'program file', 'binary', 'app window')) return 'file-exe';
  if (any('unknown', 'generic file', 'blank file', 'file')) return 'file-unknown';

  return null;
}

function uint8ToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

/**
 * Computes a quality score for picking the best file when multiple sizes/formats
 * map to the same IconName (prefers 32x32 / 48x48 and PNG over ICO).
 */
function scoreCandidate(path: string, ext: string): number {
  const lower = path.toLowerCase();
  let score = (IMAGE_EXT_PRIORITY[ext] ?? 0) * 10;
  if (lower.includes('32x32') || lower.includes('_32') || lower.includes(' 32')) score += 5;
  else if (lower.includes('48x48') || lower.includes('_48') || lower.includes(' 48')) score += 4;
  else if (lower.includes('24x24') || lower.includes('16x16')) score += 2;
  // Slightly prefer paths with "win2000" or "2000" when a zip contains multiple OS eras
  if (lower.includes('2000') || lower.includes('win2k')) score += 3;
  // Slightly prefer shorter, cleaner filenames (closer to canonical icon)
  score -= Math.min(2, Math.floor(path.length / 60));
  return score;
}

export async function importIconZip(file: File): Promise<ImportZipResult> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const candidates = new Map<IconName, { entry: JSZip.JSZipObject; ext: string; mime: string; score: number }>();
  let totalImages = 0;

  const entries = Object.values(zip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    const path = entry.name;
    if (path.includes('__MACOSX/') || path.split('/').pop()?.startsWith('.')) continue;

    const extMatch = path.toLowerCase().match(/\.([a-z0-9]+)$/);
    if (!extMatch) continue;
    const ext = extMatch[1];
    const mime = getMimeType(ext);
    if (!mime) continue;

    totalImages++;

    const iconName = matchFilenameToIcon(path);
    if (!iconName) continue;

    const score = scoreCandidate(path, ext);
    const existing = candidates.get(iconName);
    if (!existing || score > existing.score) {
      candidates.set(iconName, { entry, ext, mime, score });
    }
  }

  // Merge on top of existing cache so users can import multiple zips or preserve overrides
  const nextPack: Record<string, string> = {};
  for (const [k, v] of iconCache.entries()) {
    nextPack[k] = v;
  }

  const matchedNames: IconName[] = [];
  for (const [iconName, cand] of candidates.entries()) {
    const bytes = await cand.entry.async('uint8array');
    // Guard against absurdly large files (> 2MB per icon)
    if (bytes.byteLength > 2 * 1024 * 1024) continue;
    const dataUrl = uint8ToDataUrl(bytes, cand.mime);
    nextPack[iconName] = dataUrl;
    iconCache.set(iconName, dataUrl);
    matchedNames.push(iconName);
  }

  const meta: CustomIconMeta = {
    count: iconCache.size,
    fileName: file.name,
    importedAt: Date.now(),
    matchedNames: Array.from(iconCache.keys()),
  };
  cachedMeta = meta;
  loadedOnce = true;

  await Promise.all([idbSet(PACK_KEY, nextPack), idbSet(META_KEY, meta)]);

  return {
    matched: matchedNames.length,
    totalImages,
    names: matchedNames,
  };
}

export async function setSingleCustomIcon(name: IconName, file: File): Promise<boolean> {
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] ?? '';
  const mime = getMimeType(ext);
  if (!mime) return false;

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > 2 * 1024 * 1024) return false;

  const dataUrl = uint8ToDataUrl(bytes, mime);
  iconCache.set(name, dataUrl);

  const nextPack: Record<string, string> = {};
  for (const [k, v] of iconCache.entries()) {
    nextPack[k] = v;
  }

  const meta: CustomIconMeta = {
    count: iconCache.size,
    fileName: cachedMeta?.fileName || 'Custom Icons',
    importedAt: Date.now(),
    matchedNames: Array.from(iconCache.keys()),
  };
  cachedMeta = meta;
  loadedOnce = true;

  await Promise.all([idbSet(PACK_KEY, nextPack), idbSet(META_KEY, meta)]);
  return true;
}

export async function clearCustomIconPack(): Promise<void> {
  iconCache.clear();
  cachedMeta = null;
  await Promise.all([idbDelete(PACK_KEY), idbDelete(META_KEY)]);
}
