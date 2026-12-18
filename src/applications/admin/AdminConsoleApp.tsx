import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { IconName, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import {
  DEFAULT_PROFILE_ID,
  deleteUserProfile,
  getProfileGameRecords,
} from '../../utils/userProfiles';
import {
  AdminStatus,
  DEFAULT_ADMIN_USERNAME,
  RegisteredWindowsRecord,
  claimAdminPassword,
  deleteRegisteredWindows,
  fetchAdminStatus,
  fetchRegisteredWindows,
  loginAdmin,
  syncProfileToServer,
} from '../../utils/adminApi';

interface Props {
  win: WindowInstance;
}

interface CombinedWindowsRow extends RegisteredWindowsRecord {
  inLocal: boolean;
  inServer: boolean;
}

export const AdminConsoleApp: React.FC<Props> = ({ win: _win }) => {
  const adminToken = useOSStore((s) => s.adminToken);
  const adminUsername = useOSStore((s) => s.adminUsername);
  const setAdminSession = useOSStore((s) => s.setAdminSession);
  const clearAdminSession = useOSStore((s) => s.clearAdminSession);
  const localProfiles = useOSStore((s) => s.profiles);
  const activeProfileId = useOSStore((s) => s.activeProfileId);
  const switchUserProfile = useOSStore((s) => s.switchUserProfile);
  const refreshProfiles = useOSStore((s) => s.refreshProfiles);
  const syncActiveProfileToRegistry = useOSStore((s) => s.syncActiveProfileToRegistry);
  const openDialog = useOSStore((s) => s.openDialog);
  const showMessage = useOSStore((s) => s.showMessage);

  const [status, setStatus] = useState<AdminStatus>({
    adminUsername: DEFAULT_ADMIN_USERNAME,
    configuredViaEnv: false,
    needsSetup: false,
  });
  const [username, setUsername] = useState(DEFAULT_ADMIN_USERNAME);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [serverRows, setServerRows] = useState<RegisteredWindowsRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminStatus().then((st) => {
      if (!active) return;
      setStatus(st);
      setUsername(st.adminUsername || DEFAULT_ADMIN_USERNAME);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadRegistry = useCallback(async () => {
    if (!adminToken) return;
    setLoadingList(true);
    setListError('');
    try {
      const data = await fetchRegisteredWindows(adminToken);
      setServerRows(data.windows);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch Windows instances.';
      setListError(msg);
      if (/expired|authentication/i.test(msg)) {
        clearAdminSession();
      }
    } finally {
      setLoadingList(false);
    }
  }, [adminToken, clearAdminSession]);

  useEffect(() => {
    if (adminToken) {
      void loadRegistry();
    }
  }, [adminToken, loadRegistry]);

  const combinedRows = useMemo<CombinedWindowsRow[]>(() => {
    const map = new Map<string, CombinedWindowsRow>();
    for (const s of serverRows) {
      map.set(s.id, { ...s, inServer: true, inLocal: false });
    }
    for (const p of localProfiles) {
      const existing = map.get(p.id);
      if (existing) {
        existing.inLocal = true;
        existing.name = p.name;
        existing.avatar = p.avatar;
        existing.hasPassword = Boolean(p.passwordHash);
        existing.lastLoginAt = Math.max(existing.lastLoginAt, p.lastLoginAt);
      } else {
        map.set(p.id, {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          hasPassword: Boolean(p.passwordHash),
          createdAt: p.createdAt,
          lastLoginAt: p.lastLoginAt,
          updatedAt: p.lastLoginAt,
          desktopIconCount: 0,
          fileCount: 0,
          trashedCount: 0,
          wallpaperId: 'none',
          iconPack: 'win2000',
          computerName: 'LOCAL-PC',
          gameRecords: getProfileGameRecords(p.id),
          inLocal: true,
          inServer: false,
        });
      }
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => {
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          r.computerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastLoginAt - a.lastLoginAt);
  }, [serverRows, localProfiles, search]);

  const selected = combinedRows.find((r) => r.id === selectedId) ?? combinedRows[0] ?? null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError('');

    if (status.needsSetup) {
      if (password.length < 6) {
        setAuthError('Admin password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
      setAuthLoading(true);
      try {
        const res = await claimAdminPassword(username, password);
        setAdminSession(res.token, res.username);
        setStatus((prev) => ({ ...prev, needsSetup: false }));
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Setup failed.');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    setAuthLoading(true);
    try {
      const res = await loginAdmin(username, password);
      setAdminSession(res.token, res.username);
      setPassword('');
    } catch (err) {
      const e2 = err as Error & { needsSetup?: boolean };
      if (e2.needsSetup) {
        setStatus((prev) => ({ ...prev, needsSetup: true }));
      }
      setAuthError(e2.message || 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSyncAllLocal = async () => {
    syncActiveProfileToRegistry();
    for (const prof of localProfiles) {
      if (prof.id === activeProfileId) continue;
      await syncProfileToServer(prof);
    }
    await loadRegistry();
  };

  const handleRemoveSelected = () => {
    if (!selected) return;
    if (selected.inLocal && selected.id === activeProfileId) {
      showMessage({
        title: 'Admin Console',
        message: 'Cannot delete the currently active Windows desktop. Switch to another profile first.',
        severity: 'warning',
      });
      return;
    }
    openDialog({
      type: 'delete-confirm',
      title: 'Remove Windows Instance',
      message: selected.inLocal && selected.id !== DEFAULT_PROFILE_ID
        ? `Remove "${selected.name}" from the server registry AND delete its local profile data in this browser?`
        : `Remove "${selected.name}" from the Admin Console server registry?`,
      icon: 'msg-warning',
      onResolve: async (ok) => {
        if (!ok || !adminToken) return;
        try {
          if (selected.inServer) {
            await deleteRegisteredWindows(adminToken, selected.id);
          }
          if (selected.inLocal && selected.id !== DEFAULT_PROFILE_ID) {
            await deleteUserProfile(selected.id);
            refreshProfiles();
          }
          setSelectedId(null);
          await loadRegistry();
        } catch (err) {
          showMessage({
            title: 'Admin Console',
            message: err instanceof Error ? err.message : 'Failed to remove record.',
            severity: 'error',
          });
        }
      },
    });
  };

  if (!adminToken) {
    return (
      <div className="flex-1 bg-[var(--win-face)] flex items-center justify-center p-4 text-[11px]">
        <form onSubmit={handleAuthSubmit} className="win98-raised w-full max-w-[390px] p-4 space-y-3">
          <div className="flex items-start gap-3 pb-2 border-b border-[var(--win-shadow)]">
            <Win98Icon name="users" size={36} />
            <div>
              <div className="font-bold text-[12px] text-[#000080]">
                {status.needsSetup ? 'First-Run Admin Setup' : 'Administrator Sign In'}
              </div>
              <div className="text-[10px] text-[#444] leading-snug mt-0.5">
                {status.needsSetup
                  ? `No admin password is set yet. Create the password for "${status.adminUsername}" to unlock the Windows Admin Console (or set ADMIN_PASSWORD in Settings > Secrets).`
                  : 'Sign in with your administrator credentials to view all created Windows instances.'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[106px_1fr] gap-2 items-center">
            <label className="font-bold">Admin user:</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="win98-sunken bg-white px-2 py-1 w-full"
              autoComplete="username"
              autoFocus
            />

            <label className="font-bold">Password:</label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setAuthError('');
              }}
              className="win98-sunken bg-white px-2 py-1 w-full"
              autoComplete={status.needsSetup ? 'new-password' : 'current-password'}
            />

            {status.needsSetup && (
              <>
                <label className="font-bold">Confirm:</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setAuthError('');
                  }}
                  className="win98-sunken bg-white px-2 py-1 w-full"
                  autoComplete="new-password"
                />
              </>
            )}
          </div>

          {authError && (
            <div className="win98-sunken bg-[#fff0f0] text-[#900] text-[10px] px-2 py-1.5" dir="auto">
              {authError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={authLoading}
              className="win98-btn win98-btn-default px-4 py-1 font-bold"
            >
              {authLoading ? 'Please wait...' : status.needsSetup ? 'Set Admin Password' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const protectedCount = combinedRows.filter((r) => r.hasPassword).length;
  const localCount = combinedRows.filter((r) => r.inLocal).length;
  const serverCount = combinedRows.filter((r) => r.inServer).length;

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] text-[11px] min-h-0">
      {/* Classic MMC Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-[var(--win-shadow)] bg-[var(--win-face)]">
        <button type="button" className="win98-btn px-2.5 py-1" onClick={() => void loadRegistry()} disabled={loadingList}>
          {loadingList ? 'Refreshing...' : 'Refresh'}
        </button>
        <button type="button" className="win98-btn px-2.5 py-1" onClick={() => void handleSyncAllLocal()}>
          Sync Local
        </button>
        <button
          type="button"
          className="win98-btn px-2.5 py-1"
          disabled={!selected || !selected.inLocal}
          title={selected?.inLocal ? 'Switch directly into this Windows desktop' : 'Only local browser profiles can be opened here'}
          onClick={() => {
            if (selected?.inLocal) void switchUserProfile(selected.id);
          }}
        >
          Open Desktop
        </button>
        <button
          type="button"
          className="win98-btn px-2.5 py-1 text-[#900]"
          disabled={!selected}
          onClick={handleRemoveSelected}
        >
          Remove
        </button>
        <div className="flex-1" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter user or ID..."
          className="win98-sunken bg-white px-2 py-0.5 w-[150px]"
          dir="auto"
        />
        <button type="button" className="win98-btn px-2.5 py-1 font-bold" onClick={clearAdminSession}>
          Sign Out
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 px-2 py-1.5 text-[10px]">
        <div className="win98-sunken bg-white px-2 py-1">
          <span className="text-[#555]">Total Windows: </span>
          <b className="tabular-nums">{combinedRows.length}</b>
        </div>
        <div className="win98-sunken bg-white px-2 py-1">
          <span className="text-[#555]">Protected: </span>
          <b className="tabular-nums">{protectedCount}</b>
        </div>
        <div className="win98-sunken bg-white px-2 py-1">
          <span className="text-[#555]">This Browser: </span>
          <b className="tabular-nums">{localCount}</b>
        </div>
        <div className="win98-sunken bg-white px-2 py-1">
          <span className="text-[#555]">Server Registry: </span>
          <b className="tabular-nums">{serverCount}</b>
        </div>
      </div>

      {listError && (
        <div className="mx-2 mb-1 win98-sunken bg-[#fff0f0] text-[#900] text-[10px] px-2 py-1">
          {listError}
        </div>
      )}

      {/* Main Table */}
      <div className="flex-1 min-h-[140px] mx-2 win98-sunken bg-white overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[var(--win-face)] sticky top-0 z-10">
            <tr>
              <th className="px-2 py-1 border-b border-r border-[var(--win-shadow)] font-normal">User Name</th>
              <th className="px-2 py-1 border-b border-r border-[var(--win-shadow)] font-normal">Location</th>
              <th className="px-2 py-1 border-b border-r border-[var(--win-shadow)] font-normal">Security</th>
              <th className="px-2 py-1 border-b border-r border-[var(--win-shadow)] font-normal text-right">Files</th>
              <th className="px-2 py-1 border-b border-r border-[var(--win-shadow)] font-normal text-right">Icons</th>
              <th className="px-2 py-1 border-b border-[var(--win-shadow)] font-normal">Last Login</th>
            </tr>
          </thead>
          <tbody>
            {combinedRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-[#666]">
                  No created Windows instances match your filter yet.
                </td>
              </tr>
            ) : (
              combinedRows.map((row) => {
                const isSel = selected?.id === row.id;
                const isCur = row.id === activeProfileId;
                const locLabel =
                  row.inLocal && row.inServer
                    ? 'Local + Server'
                    : row.inServer
                      ? 'Server'
                      : 'Local only';
                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedId(row.id)}
                    onDoubleClick={() => {
                      if (row.inLocal) void switchUserProfile(row.id);
                    }}
                    className={`cursor-default ${
                      isSel
                        ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                        : 'hover:bg-[#eef4ff]'
                    }`}
                  >
                    <td className="px-2 py-1 flex items-center gap-1.5">
                      <Win98Icon name={(row.avatar as IconName) || 'users'} size={16} />
                      <span className="font-bold truncate max-w-[160px]" dir="auto">
                        {row.name}
                      </span>
                      {isCur && (
                        <span className={`text-[9px] ${isSel ? 'text-[#e0e8ff]' : 'text-[#006600]'}`}>
                          (Active)
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1 whitespace-nowrap">{locLabel}</td>
                    <td className="px-2 py-1 whitespace-nowrap">
                      {row.hasPassword ? 'Password' : 'Open'}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">{row.fileCount}</td>
                    <td className="px-2 py-1 text-right tabular-nums">{row.desktopIconCount}</td>
                    <td className="px-2 py-1 whitespace-nowrap tabular-nums text-[10px]">
                      {new Date(row.lastLoginAt).toLocaleString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Selected Profile Inspector */}
      {selected && (
        <div className="mx-2 my-2 win98-raised p-2.5 grid sm:grid-cols-2 gap-3 text-[10px]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-[11px] mb-1">
              <Win98Icon name={(selected.avatar as IconName) || 'users'} size={20} />
              <span dir="auto">{selected.name}</span>
            </div>
            <div><b>Profile ID:</b> <span className="font-mono">{selected.id}</span></div>
            <div><b>Computer Name:</b> {selected.computerName}</div>
            <div><b>Icon Pack:</b> {selected.iconPack} &bull; <b>Wallpaper:</b> {selected.wallpaperId}</div>
            <div><b>Files:</b> {selected.fileCount} &bull; <b>Recycle Bin:</b> {selected.trashedCount} &bull; <b>Desktop Icons:</b> {selected.desktopIconCount}</div>
            <div><b>Created:</b> {new Date(selected.createdAt).toLocaleString()}</div>
          </div>

          <div className="space-y-1">
            <div className="font-bold text-[11px] mb-1">Saved Game Records</div>
            {selected.gameRecords ? (
              <div className="win98-sunken bg-white p-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
                <div><b>Mine Beg:</b> {selected.gameRecords.minesweeper.beginner >= 999 ? '—' : `${selected.gameRecords.minesweeper.beginner}s`}</div>
                <div><b>Mine Int:</b> {selected.gameRecords.minesweeper.intermediate >= 999 ? '—' : `${selected.gameRecords.minesweeper.intermediate}s`}</div>
                <div><b>Mine Exp:</b> {selected.gameRecords.minesweeper.expert >= 999 ? '—' : `${selected.gameRecords.minesweeper.expert}s`}</div>
                <div><b>Pinball:</b> {selected.gameRecords.pinballHighScore.toLocaleString()}</div>
                <div><b>Solitaire:</b> {selected.gameRecords.solitaire.wins} wins</div>
                <div><b>FreeCell:</b> {selected.gameRecords.freecell.wins} wins</div>
                <div className="col-span-2"><b>Hearts:</b> {selected.gameRecords.hearts.handsPlayed} played / {selected.gameRecords.hearts.wins} wins</div>
              </div>
            ) : (
              <div className="text-[#666]">No game records synced yet.</div>
            )}
          </div>
        </div>
      )}

      {/* Classic Status Bar */}
      <div className="flex items-center justify-between px-2 py-[2px] border-t border-[var(--win-shadow)] text-[10px]">
        <span className="win98-sunken px-2 py-[1px] bg-[var(--win-face)]">
          Signed in as Admin: <b>{adminUsername || status.adminUsername}</b>
        </span>
        <span className="win98-sunken px-2 py-[1px] bg-[var(--win-face)] tabular-nums">
          {combinedRows.length} object(s)
        </span>
      </div>
    </div>
  );
};

export default AdminConsoleApp;
