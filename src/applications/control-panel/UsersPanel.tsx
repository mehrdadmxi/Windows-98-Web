import React, { useState } from 'react';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import {
  DEFAULT_PROFILE_ID,
  PROFILE_AVATARS,
  ProfileAvatarIcon,
  createUserProfile,
  deleteUserProfile,
  getProfileGameRecords,
  getRequireLogonOnStart,
  resetProfileGameRecords,
  setRequireLogonOnStart,
  updateUserProfile,
  verifyProfilePassword,
} from '../../utils/userProfiles';
import { isReservedAdminUsername, syncProfileToServer } from '../../utils/adminApi';
import { navigateToPath } from '../../config/legal';

export const UsersPanel: React.FC = () => {
  const profiles = useOSStore((s) => s.profiles);
  const activeProfileId = useOSStore((s) => s.activeProfileId);
  const refreshProfiles = useOSStore((s) => s.refreshProfiles);
  const switchUserProfile = useOSStore((s) => s.switchUserProfile);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const setBootPhase = useOSStore((s) => s.setBootPhase);
  const showMessage = useOSStore((s) => s.showMessage);
  const openDialog = useOSStore((s) => s.openDialog);

  const [selectedId, setSelectedId] = useState<string>(activeProfileId);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirmPass, setNewConfirmPass] = useState('');
  const [newAvatar, setNewAvatar] = useState<ProfileAvatarIcon>('users');
  const [editingPass, setEditingPass] = useState(false);
  const [passDraft, setPassDraft] = useState('');
  const [renameDraft, setRenameDraft] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [switchPass, setSwitchPass] = useState('');
  const [needSwitchPass, setNeedSwitchPass] = useState(false);
  const [requireOnStart, setRequireOnStart] = useState<boolean>(getRequireLogonOnStart());
  const [statsTick, setStatsTick] = useState(0);

  const selected = profiles.find((p) => p.id === selectedId) ?? profiles[0];
  const records = statsTick >= 0 && selected ? getProfileGameRecords(selected.id) : null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      showMessage({ title: 'Users', message: 'Please enter a name for the new user profile.', severity: 'warning' });
      return;
    }
    if (isReservedAdminUsername(trimmed)) {
      showMessage({ title: 'Users', message: 'This username is reserved for the system administrator.', severity: 'warning' });
      return;
    }
    if (profiles.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      showMessage({ title: 'Users', message: `A profile named "${trimmed}" already exists.`, severity: 'warning' });
      return;
    }
    if (newPassword && newPassword !== newConfirmPass) {
      showMessage({ title: 'Users', message: 'Passwords do not match. Please re-type the password.', severity: 'warning' });
      return;
    }
    const created = createUserProfile(trimmed, newPassword, newAvatar);
    void syncProfileToServer(created);
    refreshProfiles();
    setCreating(false);
    setNewName('');
    setNewPassword('');
    setNewConfirmPass('');
    setSelectedId(created.id);
    showMessage({
      title: 'User Profile Created',
      message: `Profile "${created.name}" has been created with its own desktop, files, settings, and game records.\n\nSwitch to this profile now?`,
      severity: 'question',
      buttons: [
        { label: 'Switch Now', primary: true, value: 'switch' },
        { label: 'Later', value: 'later' },
      ],
      onResolve: (val) => {
        if (val === 'switch') {
          void switchUserProfile(created.id);
        }
      },
    });
  };

  const handleSwitchClick = async () => {
    if (!selected || selected.id === activeProfileId) return;
    if (selected.passwordHash) {
      setNeedSwitchPass(true);
      setSwitchPass('');
      return;
    }
    await switchUserProfile(selected.id);
  };

  const handleConfirmSwitchPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!verifyProfilePassword(selected, switchPass)) {
      showMessage({ title: 'Log On Error', message: 'Incorrect password for this profile.', severity: 'error' });
      return;
    }
    setNeedSwitchPass(false);
    setSwitchPass('');
    await switchUserProfile(selected.id);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    updateUserProfile(selected.id, { name: trimmed });
    if (selected.id === activeProfileId) {
      updatePreferences({ userName: trimmed });
    }
    refreshProfiles();
    setRenaming(false);
  };

  const handleSetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    updateUserProfile(selected.id, { newPassword: passDraft ? passDraft : null });
    refreshProfiles();
    setEditingPass(false);
    setPassDraft('');
    showMessage({
      title: 'Users',
      message: passDraft ? 'Password updated for this profile.' : 'Password removed from this profile.',
      severity: 'info',
    });
  };

  const handleDelete = () => {
    if (!selected || selected.id === DEFAULT_PROFILE_ID || selected.id === activeProfileId) return;
    openDialog({
      type: 'delete-confirm',
      title: 'Confirm Profile Delete',
      message: `Delete profile "${selected.name}" and permanently remove all of its files, desktop layout, settings, emails, and game records?`,
      icon: 'msg-warning',
      onResolve: async (ok) => {
        if (!ok) return;
        await deleteUserProfile(selected.id);
        refreshProfiles();
        setSelectedId(activeProfileId);
      },
    });
  };

  const handleResetScores = () => {
    if (!selected) return;
    resetProfileGameRecords(selected.id);
    setStatsTick((t) => t + 1);
    showMessage({
      title: 'Game Records',
      message: `Saved game records for "${selected.name}" have been cleared.`,
      severity: 'info',
    });
  };

  return (
    <div className="win98-raised m-2 p-3 flex-1 flex flex-col gap-3 overflow-auto text-[11px]">
      <div className="flex items-start gap-3 pb-2 border-b border-[var(--win-shadow)]">
        <Win98Icon name="users" size={36} />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-[12px]">Windows User Profiles</div>
          <div className="text-[10px] text-[#444] leading-snug">
            Each profile keeps its own desktop icons, files &amp; Recycle Bin, settings, icon pack, mail, AI chats, playlist, and saved game records locally in your browser.
          </div>
          <label className="flex items-center gap-1.5 mt-1.5 text-[10px] cursor-pointer">
            <input
              type="checkbox"
              className="win98-checkbox"
              checked={requireOnStart}
              onChange={(e) => {
                const checked = e.target.checked;
                setRequireOnStart(checked);
                setRequireLogonOnStart(checked);
              }}
            />
            <span>Show Log On screen when Windows starts</span>
          </label>
        </div>
        <button
          type="button"
          className="win98-btn px-2.5 py-1 shrink-0"
          onClick={() => setBootPhase('logged_off')}
        >
          Log Off...
        </button>
      </div>

      <div className="grid sm:grid-cols-[200px_1fr] gap-3 flex-1 min-h-0">
        {/* Profile List */}
        <div className="flex flex-col gap-2">
          <div className="font-bold">Profiles on this computer:</div>
          <div className="win98-sunken bg-white flex-1 min-h-[140px] overflow-auto p-0.5 space-y-[1px]">
            {profiles.map((p) => {
              const isSelected = p.id === selected?.id;
              const isActive = p.id === activeProfileId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setRenaming(false);
                    setEditingPass(false);
                    setNeedSwitchPass(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 text-left ${
                    isSelected ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : 'hover:bg-[#eef4ff]'
                  }`}
                >
                  <Win98Icon name={p.avatar} size={20} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="font-bold truncate">{p.name}</div>
                    <div className={`text-[9px] ${isSelected ? 'text-[#e0e8ff]' : 'text-[#555]'}`}>
                      {isActive ? 'Active now' : 'Click to view'}{p.passwordHash ? ' • Protected' : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="win98-btn py-1 font-bold"
            onClick={() => {
              setCreating((v) => !v);
              setRenaming(false);
              setEditingPass(false);
              setNeedSwitchPass(false);
            }}
          >
            {creating ? 'Cancel New User' : 'New User...'}
          </button>
        </div>

        {/* Details / Create Form */}
        <div className="win98-sunken bg-[#f4f4f4] p-3 overflow-auto flex flex-col gap-3">
          {creating ? (
            <form onSubmit={handleCreate} className="space-y-2.5">
              <div className="font-bold text-[12px]">Create New User Profile</div>
              <div>
                <label className="block font-bold mb-1">User name:</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="win98-sunken bg-white px-2 py-1 w-full max-w-[240px]"
                  placeholder="e.g. Ali, Sara, Guest"
                  autoFocus
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Password (optional):</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="win98-sunken bg-white px-2 py-1 w-full max-w-[240px]"
                  placeholder="Leave blank for no password"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Confirm password:</label>
                <input
                  type="password"
                  value={newConfirmPass}
                  onChange={(e) => setNewConfirmPass(e.target.value)}
                  className="win98-sunken bg-white px-2 py-1 w-full max-w-[240px]"
                  placeholder={newPassword ? 'Re-type password' : 'Optional'}
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Profile Icon:</label>
                <div className="flex flex-wrap gap-1.5">
                  {PROFILE_AVATARS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setNewAvatar(av)}
                      className={`p-1.5 ${newAvatar === av ? 'win98-btn-pressed bg-[#dce7fa]' : 'win98-btn'}`}
                    >
                      <Win98Icon name={av} size={22} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="submit" className="win98-btn win98-btn-default px-4 py-1 font-bold">
                  Create Profile
                </button>
                <button type="button" className="win98-btn px-3 py-1" onClick={() => setCreating(false)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : selected ? (
            <>
              <div className="flex items-center gap-3">
                <Win98Icon name={selected.avatar} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[13px] truncate">{selected.name}</div>
                  <div className="text-[10px] text-[#505050]">
                    {selected.id === activeProfileId ? 'Currently logged on' : 'Inactive profile'}
                    {' • '}
                    {selected.passwordHash ? 'Password protected' : 'No password'}
                    {' • '}
                    Last login: {new Date(selected.lastLoginAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selected.id !== activeProfileId && (
                  <button type="button" className="win98-btn win98-btn-default px-3 py-1 font-bold" onClick={handleSwitchClick}>
                    Switch to {selected.name}
                  </button>
                )}
                <button
                  type="button"
                  className="win98-btn px-2.5 py-1"
                  onClick={() => {
                    setRenaming((v) => !v);
                    setRenameDraft(selected.name);
                    setEditingPass(false);
                    setNeedSwitchPass(false);
                  }}
                >
                  Rename...
                </button>
                <button
                  type="button"
                  className="win98-btn px-2.5 py-1"
                  onClick={() => {
                    setEditingPass((v) => !v);
                    setPassDraft('');
                    setRenaming(false);
                    setNeedSwitchPass(false);
                  }}
                >
                  {selected.passwordHash ? 'Change Password...' : 'Set Password...'}
                </button>
                {selected.id !== DEFAULT_PROFILE_ID && selected.id !== activeProfileId && (
                  <button type="button" className="win98-btn px-2.5 py-1 text-[#900]" onClick={handleDelete}>
                    Delete
                  </button>
                )}
              </div>

              {needSwitchPass && (
                <form onSubmit={handleConfirmSwitchPassword} className="win98-raised bg-[var(--win-face)] p-2 flex flex-wrap items-center gap-2">
                  <label className="font-bold">Password:</label>
                  <input
                    type="password"
                    value={switchPass}
                    onChange={(e) => setSwitchPass(e.target.value)}
                    className="win98-sunken bg-white px-2 py-0.5 flex-1 min-w-[120px]"
                    autoFocus
                  />
                  <button type="submit" className="win98-btn px-3 py-0.5 font-bold">OK</button>
                  <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setNeedSwitchPass(false)}>Cancel</button>
                </form>
              )}

              {renaming && (
                <form onSubmit={handleRenameSubmit} className="win98-raised bg-[var(--win-face)] p-2 flex flex-wrap items-center gap-2">
                  <label className="font-bold">New name:</label>
                  <input
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="win98-sunken bg-white px-2 py-0.5 flex-1 min-w-[120px]"
                    autoFocus
                  />
                  <button type="submit" className="win98-btn px-3 py-0.5 font-bold">Save</button>
                  <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setRenaming(false)}>Cancel</button>
                </form>
              )}

              {editingPass && (
                <form onSubmit={handleSetPassword} className="win98-raised bg-[var(--win-face)] p-2 flex flex-wrap items-center gap-2">
                  <label className="font-bold">New password:</label>
                  <input
                    type="password"
                    value={passDraft}
                    onChange={(e) => setPassDraft(e.target.value)}
                    className="win98-sunken bg-white px-2 py-0.5 flex-1 min-w-[120px]"
                    placeholder="Blank removes password"
                    autoFocus
                  />
                  <button type="submit" className="win98-btn px-3 py-0.5 font-bold">Save</button>
                  <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setEditingPass(false)}>Cancel</button>
                </form>
              )}

              {/* Saved Avatar Quick Picker */}
              <div>
                <div className="font-bold mb-1">Profile Icon:</div>
                <div className="flex flex-wrap gap-1">
                  {PROFILE_AVATARS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => {
                        updateUserProfile(selected.id, { avatar: av });
                        refreshProfiles();
                      }}
                      className={`p-1 ${selected.avatar === av ? 'win98-btn-pressed bg-[#dce7fa]' : 'win98-btn'}`}
                    >
                      <Win98Icon name={av} size={18} />
                    </button>
                  ))}
                </div>
              </div>

              {/* Per-profile Game Records */}
              {records && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Saved Game Records ({selected.name}):</span>
                    <button type="button" className="win98-btn px-2 py-0.5 text-[10px]" onClick={handleResetScores}>
                      Reset Records
                    </button>
                  </div>
                  <div className="win98-sunken bg-white p-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] tabular-nums">
                    <div><b>Minesweeper (Beg):</b> {records.minesweeper.beginner >= 999 ? '—' : `${records.minesweeper.beginner}s`}</div>
                    <div><b>Minesweeper (Int):</b> {records.minesweeper.intermediate >= 999 ? '—' : `${records.minesweeper.intermediate}s`}</div>
                    <div><b>Minesweeper (Exp):</b> {records.minesweeper.expert >= 999 ? '—' : `${records.minesweeper.expert}s`}</div>
                    <div><b>3D Pinball Best:</b> {records.pinballHighScore.toLocaleString()}</div>
                    <div><b>Solitaire Wins:</b> {records.solitaire.wins}{records.solitaire.bestScore > 0 ? ` (Best: ${records.solitaire.bestScore})` : ''}</div>
                    <div><b>FreeCell Wins:</b> {records.freecell.wins}{records.freecell.bestMoves !== null ? ` (Best: ${records.freecell.bestMoves} moves)` : ''}</div>
                    <div className="col-span-2">
                      <b>Hearts:</b> {records.hearts.handsPlayed} hands played • {records.hearts.wins} wins
                      {records.hearts.bestRoundPts !== null ? ` • Best hand: ${records.hearts.bestRoundPts} pts` : ''}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Account Settings Legal Links */}
      <div
        dir="rtl"
        className="win98-sunken-thin bg-[#dfdfdf] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] shrink-0"
      >
        <span className="text-[#333]">اسناد حقوقی و حریم خصوصی حساب:</span>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <a
            href="/privacy"
            onClick={(e) => navigateToPath('/privacy', e)}
            className="text-[#0000cc] underline hover:text-[#cc0000]"
          >
            سیاست حفظ حریم خصوصی (Privacy Policy)
          </a>
          <span className="text-[#808080]">|</span>
          <a
            href="/terms"
            onClick={(e) => navigateToPath('/terms', e)}
            className="text-[#0000cc] underline hover:text-[#cc0000]"
          >
            قوانین و شرایط استفاده (Terms of Service)
          </a>
        </div>
      </div>
    </div>
  );
};
