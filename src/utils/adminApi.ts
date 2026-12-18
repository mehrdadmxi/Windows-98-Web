import { GameRecords, UserProfile, getProfileGameRecords } from './userProfiles';

export interface AdminStatus {
  adminUsername: string;
  configuredViaEnv: boolean;
  needsSetup: boolean;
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
  gameRecords?: GameRecords;
}

export interface AdminWindowsResponse {
  windows: RegisteredWindowsRecord[];
  total: number;
  protectedCount: number;
  adminUsername: string;
}

export const DEFAULT_ADMIN_USERNAME = 'mehrdadmxi';

export function isReservedAdminUsername(name: string, adminUsername = DEFAULT_ADMIN_USERNAME): boolean {
  const n = name.trim().toLowerCase();
  return n === adminUsername.trim().toLowerCase() || n === DEFAULT_ADMIN_USERNAME;
}

export async function fetchAdminStatus(): Promise<AdminStatus> {
  try {
    const res = await fetch('/api/admin/status');
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return {
        adminUsername: DEFAULT_ADMIN_USERNAME,
        configuredViaEnv: false,
        needsSetup: false,
      };
    }
    return (await res.json()) as AdminStatus;
  } catch {
    return {
      adminUsername: DEFAULT_ADMIN_USERNAME,
      configuredViaEnv: false,
      needsSetup: false,
    };
  }
}

export async function claimAdminPassword(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    username?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Failed to configure admin password.');
  }
  return { token: data.token, username: data.username || username };
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    username?: string;
    error?: string;
    needsSetup?: boolean;
  };
  if (!res.ok || !data.token) {
    const err = new Error(data.error || 'Invalid administrator credentials.') as Error & {
      needsSetup?: boolean;
    };
    err.needsSetup = data.needsSetup;
    throw err;
  }
  return { token: data.token, username: data.username || username };
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore transient logout errors
  }
}

export async function fetchRegisteredWindows(token: string): Promise<AdminWindowsResponse> {
  const res = await fetch('/api/admin/windows', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as Partial<AdminWindowsResponse> & {
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.windows)) {
    throw new Error(data.error || 'Failed to load Windows instances.');
  }
  return {
    windows: data.windows,
    total: data.total ?? data.windows.length,
    protectedCount: data.protectedCount ?? 0,
    adminUsername: data.adminUsername ?? DEFAULT_ADMIN_USERNAME,
  };
}

export async function deleteRegisteredWindows(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/windows/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Failed to delete registry record.');
  }
}

export async function syncProfileToServer(
  profile: UserProfile,
  extra: {
    desktopIconCount?: number;
    fileCount?: number;
    trashedCount?: number;
    wallpaperId?: string;
    iconPack?: string;
    computerName?: string;
  } = {}
): Promise<void> {
  try {
    await fetch('/api/windows/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        hasPassword: Boolean(profile.passwordHash),
        createdAt: profile.createdAt,
        lastLoginAt: profile.lastLoginAt,
        desktopIconCount: extra.desktopIconCount ?? 0,
        fileCount: extra.fileCount ?? 0,
        trashedCount: extra.trashedCount ?? 0,
        wallpaperId: extra.wallpaperId ?? 'none',
        iconPack: extra.iconPack ?? 'win2000',
        computerName: extra.computerName ?? 'WIN98-PC',
        gameRecords: getProfileGameRecords(profile.id),
      }),
    });
  } catch {
    // Non-blocking best-effort registry sync
  }
}
