import { IconName } from '../types/os';

export const PROFILES_LIST_KEY = 'win98_user_profiles_v1';
export const ACTIVE_PROFILE_KEY = 'win98_active_profile_v1';
export const REQUIRE_LOGON_KEY = 'win98_require_logon_v1';
export const DEFAULT_PROFILE_ID = 'default';

export type ProfileAvatarIcon = Extract<
  IconName,
  'users' | 'my-computer' | 'windows-flag' | 'display' | 'hearts' | 'pinball'
>;

export const PROFILE_AVATARS: ProfileAvatarIcon[] = [
  'users',
  'my-computer',
  'windows-flag',
  'display',
  'hearts',
  'pinball',
];

export interface UserProfile {
  id: string;
  name: string;
  passwordHash?: string;
  avatar: ProfileAvatarIcon;
  createdAt: number;
  lastLoginAt: number;
}

export interface GameRecords {
  minesweeper: {
    beginner: number;
    intermediate: number;
    expert: number;
  };
  pinballHighScore: number;
  solitaire: {
    wins: number;
    bestScore: number;
    bestTime: number | null;
  };
  freecell: {
    wins: number;
    bestMoves: number | null;
  };
  hearts: {
    handsPlayed: number;
    wins: number;
    bestRoundPts: number | null;
  };
}

/**
 * Simple deterministic salted hash suitable for local client-side profile locks.
 * Works identically on HTTP and HTTPS without requiring async Web Crypto API.
 */
export function hashPassword(password: string, salt = 'win2k-local-profile'): string {
  const input = `${salt}:${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyProfilePassword(profile: UserProfile, password: string): boolean {
  if (!profile.passwordHash) return true;
  return profile.passwordHash === hashPassword(password);
}

function getLegacyDefaultName(): string {
  try {
    const raw = localStorage.getItem('win98_preferences_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { userName?: string };
      if (parsed.userName && parsed.userName.trim()) return parsed.userName.trim();
    }
  } catch {}
  return 'User';
}

export function getActiveProfileId(): string {
  try {
    const id = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (id && id.trim()) return id;
  } catch {}
  return DEFAULT_PROFILE_ID;
}

export function setActiveProfileId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch {}
}

export function getRequireLogonOnStart(): boolean {
  try {
    const val = localStorage.getItem(REQUIRE_LOGON_KEY);
    if (val === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function setRequireLogonOnStart(enabled: boolean): void {
  try {
    localStorage.setItem(REQUIRE_LOGON_KEY, enabled ? '1' : '0');
  } catch {}
}

export function findProfileByName(profiles: UserProfile[], name: string): UserProfile | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return profiles.find((p) => p.name.trim().toLowerCase() === normalized);
}

export function loadUserProfiles(): UserProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_LIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  const initial: UserProfile[] = [
    {
      id: DEFAULT_PROFILE_ID,
      name: getLegacyDefaultName(),
      avatar: 'users',
      createdAt: Date.now(),
      lastLoginAt: Date.now(),
    },
  ];
  saveUserProfiles(initial);
  return initial;
}

export function saveUserProfiles(profiles: UserProfile[]): void {
  try {
    localStorage.setItem(PROFILES_LIST_KEY, JSON.stringify(profiles));
  } catch {}
}

export function getActiveProfile(): UserProfile {
  const profiles = loadUserProfiles();
  const activeId = getActiveProfileId();
  return profiles.find((p) => p.id === activeId) ?? profiles[0];
}

export function getProfileStorageKey(baseKey: string, profileId?: string): string {
  const id = profileId ?? getActiveProfileId();
  if (!id || id === DEFAULT_PROFILE_ID) return baseKey;
  return `${baseKey}__profile_${id}`;
}

export function getProfileDbName(baseDbName: string, profileId?: string): string {
  const id = profileId ?? getActiveProfileId();
  if (!id || id === DEFAULT_PROFILE_ID) return baseDbName;
  return `${baseDbName}__${id}`;
}

export function createUserProfile(
  name: string,
  password = '',
  avatar: ProfileAvatarIcon = 'users'
): UserProfile {
  const trimmed = name.trim() || 'User';
  const profiles = loadUserProfiles();
  const id = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const profile: UserProfile = {
    id,
    name: trimmed,
    avatar,
    ...(password ? { passwordHash: hashPassword(password) } : {}),
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
  };
  saveUserProfiles([...profiles, profile]);
  return profile;
}

export function updateUserProfile(
  id: string,
  patch: Partial<Pick<UserProfile, 'name' | 'avatar' | 'lastLoginAt'>> & { newPassword?: string | null }
): UserProfile[] {
  const profiles = loadUserProfiles();
  const next = profiles.map((p) => {
    if (p.id !== id) return p;
    const updated: UserProfile = {
      ...p,
      ...(patch.name !== undefined ? { name: patch.name.trim() || p.name } : {}),
      ...(patch.avatar !== undefined ? { avatar: patch.avatar } : {}),
      ...(patch.lastLoginAt !== undefined ? { lastLoginAt: patch.lastLoginAt } : {}),
    };
    if (patch.newPassword === null || patch.newPassword === '') {
      delete updated.passwordHash;
    } else if (typeof patch.newPassword === 'string') {
      updated.passwordHash = hashPassword(patch.newPassword);
    }
    return updated;
  });
  saveUserProfiles(next);
  return next;
}

export async function deleteUserProfileData(id: string): Promise<void> {
  if (id === DEFAULT_PROFILE_ID) return;
  // Remove all namespaced localStorage keys for this profile
  const suffix = `__profile_${id}`;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.endsWith(suffix)) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}

  // Remove profile IndexedDB databases
  const dbs = [
    getProfileDbName('Win98WebEditionVFS', id),
    getProfileDbName('Win98OutlookDB', id),
    getProfileDbName('Win98CustomIconsDB', id),
  ];
  await Promise.all(
    dbs.map(
      (dbName) =>
        new Promise<void>((resolve) => {
          try {
            const req = indexedDB.deleteDatabase(dbName);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
          } catch {
            resolve();
          }
        })
    )
  );
}

export async function deleteUserProfile(id: string): Promise<UserProfile[]> {
  if (id === DEFAULT_PROFILE_ID) return loadUserProfiles();
  const profiles = loadUserProfiles();
  const next = profiles.filter((p) => p.id !== id);
  saveUserProfiles(next);
  await deleteUserProfileData(id);
  return next;
}

// Per-profile game record helpers
const GAME_STATS_BASE = 'win98_game_stats_v1';

interface ExtraGameStats {
  solitaire: { wins: number; bestScore: number; bestTime: number | null };
  freecell: { wins: number; bestMoves: number | null };
  hearts: { handsPlayed: number; wins: number; bestRoundPts: number | null };
}

const DEFAULT_EXTRA_STATS: ExtraGameStats = {
  solitaire: { wins: 0, bestScore: 0, bestTime: null },
  freecell: { wins: 0, bestMoves: null },
  hearts: { handsPlayed: 0, wins: 0, bestRoundPts: null },
};

function loadExtraStats(profileId?: string): ExtraGameStats {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(GAME_STATS_BASE, profileId));
    if (!raw) return { ...DEFAULT_EXTRA_STATS };
    const parsed = JSON.parse(raw) as Partial<ExtraGameStats>;
    return {
      solitaire: { ...DEFAULT_EXTRA_STATS.solitaire, ...(parsed.solitaire ?? {}) },
      freecell: { ...DEFAULT_EXTRA_STATS.freecell, ...(parsed.freecell ?? {}) },
      hearts: { ...DEFAULT_EXTRA_STATS.hearts, ...(parsed.hearts ?? {}) },
    };
  } catch {
    return { ...DEFAULT_EXTRA_STATS };
  }
}

function saveExtraStats(stats: ExtraGameStats, profileId?: string): void {
  try {
    localStorage.setItem(getProfileStorageKey(GAME_STATS_BASE, profileId), JSON.stringify(stats));
  } catch {}
}

export function getProfileGameRecords(profileId?: string): GameRecords {
  const extra = loadExtraStats(profileId);
  const readNum = (key: string, fallback: number) => {
    try {
      const v = localStorage.getItem(getProfileStorageKey(key, profileId));
      return v !== null ? Number(v) || fallback : fallback;
    } catch {
      return fallback;
    }
  };
  return {
    minesweeper: {
      beginner: readNum('win98_mine_best_beginner', 999),
      intermediate: readNum('win98_mine_best_intermediate', 999),
      expert: readNum('win98_mine_best_expert', 999),
    },
    pinballHighScore: readNum('win98_pinball_hi', 0),
    ...extra,
  };
}

export function recordSolitaireWin(score: number, timeSec: number): void {
  const stats = loadExtraStats();
  stats.solitaire.wins += 1;
  if (score > stats.solitaire.bestScore) stats.solitaire.bestScore = score;
  if (stats.solitaire.bestTime === null || timeSec < stats.solitaire.bestTime) {
    stats.solitaire.bestTime = timeSec;
  }
  saveExtraStats(stats);
}

export function recordFreeCellWin(moves: number): void {
  const stats = loadExtraStats();
  stats.freecell.wins += 1;
  if (stats.freecell.bestMoves === null || moves < stats.freecell.bestMoves) {
    stats.freecell.bestMoves = moves;
  }
  saveExtraStats(stats);
}

export function recordHeartsHand(playerPts: number, wonHand: boolean): void {
  const stats = loadExtraStats();
  stats.hearts.handsPlayed += 1;
  if (wonHand) stats.hearts.wins += 1;
  if (stats.hearts.bestRoundPts === null || playerPts < stats.hearts.bestRoundPts) {
    stats.hearts.bestRoundPts = playerPts;
  }
  saveExtraStats(stats);
}

export function resetProfileGameRecords(profileId?: string): void {
  try {
    localStorage.removeItem(getProfileStorageKey('win98_mine_best_beginner', profileId));
    localStorage.removeItem(getProfileStorageKey('win98_mine_best_intermediate', profileId));
    localStorage.removeItem(getProfileStorageKey('win98_mine_best_expert', profileId));
    localStorage.removeItem(getProfileStorageKey('win98_pinball_hi', profileId));
    localStorage.removeItem(getProfileStorageKey(GAME_STATS_BASE, profileId));
  } catch {}
}
