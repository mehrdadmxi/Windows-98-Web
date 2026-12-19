import React, { useEffect, useMemo, useState } from 'react';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { soundEngine } from '../../utils/sounds';
import {
  PROFILE_AVATARS,
  ProfileAvatarIcon,
  createUserProfile,
  findProfileByName,
  getRequireLogonOnStart,
  setRequireLogonOnStart,
  verifyProfilePassword,
} from '../../utils/userProfiles';
import {
  AdminStatus,
  DEFAULT_ADMIN_USERNAME,
  claimAdminPassword,
  fetchAdminStatus,
  isReservedAdminUsername,
  loginAdmin,
} from '../../utils/adminApi';
import { navigateToPath } from '../../config/legal';

type LogonTab = 'signin' | 'create';

export const ShutdownScreen: React.FC = () => {
  const bootPhase = useOSStore((s) => s.bootPhase);
  const setBootPhase = useOSStore((s) => s.setBootPhase);
  const restartSystem = useOSStore((s) => s.restartSystem);
  const profiles = useOSStore((s) => s.profiles);
  const activeProfileId = useOSStore((s) => s.activeProfileId);
  const sessionStarted = useOSStore((s) => s.sessionStarted);
  const switchUserProfile = useOSStore((s) => s.switchUserProfile);
  const refreshProfiles = useOSStore((s) => s.refreshProfiles);
  const setAdminSession = useOSStore((s) => s.setAdminSession);
  const openApp = useOSStore((s) => s.openApp);

  const [tab, setTab] = useState<LogonTab>('signin');
  const [selectedId, setSelectedId] = useState<string>(activeProfileId);
  const [typedUsername, setTypedUsername] = useState<string>('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState<ProfileAvatarIcon>('users');
  const [requireOnStart, setRequireOnStart] = useState<boolean>(getRequireLogonOnStart());
  const [errorMsg, setErrorMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    adminUsername: DEFAULT_ADMIN_USERNAME,
    configuredViaEnv: false,
    needsSetup: false,
  });

  useEffect(() => {
    if (bootPhase === 'logged_off') {
      refreshProfiles();
      const latestActive = useOSStore.getState().activeProfileId;
      const latestProfiles = useOSStore.getState().profiles;
      const activeProf = latestProfiles.find((p) => p.id === latestActive) ?? latestProfiles[0];
      setSelectedId(activeProf?.id ?? '');
      setTypedUsername(activeProf?.name ?? '');
      setTab('signin');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setAvatar('users');
      setRequireOnStart(getRequireLogonOnStart());
      setErrorMsg('');
      setIsBusy(false);
      void fetchAdminStatus().then((st) => setAdminStatus(st));
    }
  }, [bootPhase, refreshProfiles]);

  useEffect(() => {
    if (bootPhase === 'shutting_down') {
      const t = setTimeout(() => setBootPhase('shutdown_complete'), 2000);
      return () => clearTimeout(t);
    }
  }, [bootPhase, setBootPhase]);

  const matchedTypedProfile = useMemo(
    () => findProfileByName(profiles, typedUsername),
    [profiles, typedUsername]
  );

  if (bootPhase === 'shutting_down') {
    return (
      <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center text-center bg-white">
        <img
          src="/assets/aistudio/Windows_2000_logo_with_wordmark_31dcf322.png"
          alt="Microsoft Windows 2000"
          className="w-[290px] max-w-[80vw] h-auto object-contain mb-4 select-none"
          draggable={false}
        />
        <div className="mt-2 text-[20px] font-bold text-[#00285a]">Windows is shutting down...</div>
        <div className="mt-1 text-[12px] text-[#184478]">Please wait while your personal profile settings are saved.</div>
      </div>
    );
  }

  if (bootPhase === 'shutdown_complete') {
    return (
      <div className="fixed inset-0 z-[10000] bg-black flex flex-col items-center justify-center text-center p-6">
        <div className="text-[#ff8c00] font-bold text-[28px] tracking-wide mb-8" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
          It is now safe to turn off your computer.
        </div>
        <button
          type="button"
          className="win98-btn px-6 py-2 text-[12px] font-bold"
          onClick={restartSystem}
        >
          Turn Computer On
        </button>
      </div>
    );
  }

  if (bootPhase === 'logged_off') {
    const selectedProfile =
      matchedTypedProfile ?? profiles.find((p) => p.id === selectedId) ?? profiles[0];
    const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
    const canCancelSafely = sessionStarted || !activeProfile?.passwordHash;
    const isTypingAdmin =
      isReservedAdminUsername(typedUsername, adminStatus.adminUsername);
    const isUnknownTypedUser =
      tab === 'signin' && typedUsername.trim().length > 0 && !matchedTypedProfile && !isTypingAdmin;

    const handleSwitchTab = (next: LogonTab) => {
      setTab(next);
      setErrorMsg('');
      setPassword('');
      setConfirmPassword('');
      if (next === 'create' && isUnknownTypedUser) {
        // Keep the username the user already typed
        return;
      }
      if (next === 'create' && matchedTypedProfile) {
        setTypedUsername('');
      } else if (next === 'signin' && !typedUsername.trim() && selectedProfile) {
        setTypedUsername(selectedProfile.name);
      }
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (isBusy) return;
      setErrorMsg('');

      if (tab === 'create') {
        const trimmed = typedUsername.trim();
        if (!trimmed) {
          setErrorMsg('Please enter a user name for your Windows account.');
          return;
        }
        if (isReservedAdminUsername(trimmed, adminStatus.adminUsername)) {
          setErrorMsg('This username is reserved for the system administrator. Switch to Sign In.');
          return;
        }
        if (trimmed.length < 2) {
          setErrorMsg('User name must be at least 2 characters.');
          return;
        }
        if (findProfileByName(profiles, trimmed)) {
          setErrorMsg(`An account named "${trimmed}" already exists. Switch to Sign In to log on.`);
          return;
        }
        if (password && password !== confirmPassword) {
          setErrorMsg('Passwords do not match. Please re-type your password.');
          return;
        }
        setIsBusy(true);
        const created = createUserProfile(trimmed, password, avatar);
        await switchUserProfile(created.id);
        setIsBusy(false);
        return;
      }

      // Sign In mode — check Administrator account via server
      const trimmed = typedUsername.trim();
      if (isReservedAdminUsername(trimmed, adminStatus.adminUsername)) {
        setIsBusy(true);
        try {
          if (adminStatus.needsSetup) {
            if (password.length < 6) {
              setErrorMsg('Admin password must be at least 6 characters.');
              setIsBusy(false);
              return;
            }
            if (password !== confirmPassword) {
              setErrorMsg('Passwords do not match.');
              setIsBusy(false);
              return;
            }
            const res = await claimAdminPassword(adminStatus.adminUsername, password);
            setAdminSession(res.token, res.username);
            setAdminStatus((prev) => ({ ...prev, needsSetup: false }));
          } else {
            const res = await loginAdmin(trimmed, password);
            setAdminSession(res.token, res.username);
          }
          soundEngine.play('startup');
          setBootPhase('desktop');
          openApp('admin-console');
        } catch (err) {
          const e2 = err as Error & { needsSetup?: boolean };
          if (e2.needsSetup) {
            setAdminStatus((prev) => ({ ...prev, needsSetup: true }));
          }
          soundEngine.play('error');
          setErrorMsg(e2.message || 'Invalid administrator credentials.');
        } finally {
          setIsBusy(false);
        }
        return;
      }

      const target = trimmed ? findProfileByName(profiles, trimmed) : selectedProfile;
      if (!target) {
        setErrorMsg(`No account named "${trimmed}" was found. Click "Create Account" to make it now.`);
        return;
      }
      if (!verifyProfilePassword(target, password)) {
        soundEngine.play('error');
        setErrorMsg('Incorrect password. Please try again.');
        return;
      }
      setIsBusy(true);
      await switchUserProfile(target.id);
      setIsBusy(false);
    };

    const handleCancel = () => {
      if (!canCancelSafely) return;
      if (!sessionStarted && activeProfile && !activeProfile.passwordHash) {
        soundEngine.play('startup');
      }
      setBootPhase('desktop');
    };

    return (
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-3 select-none"
        style={{ backgroundColor: 'var(--win-desktop)' }}
      >
        <form onSubmit={handleSubmit} className="win98-window w-full max-w-[440px]">
          {/* Active Blue Title Bar */}
          <div className="win98-titlebar-active h-[20px] px-1.5 flex items-center justify-between font-bold text-[11px]">
            <div className="flex items-center gap-1.5">
              <Win98Icon name="windows-flag" size={14} />
              <span>Log On to Windows</span>
            </div>
            {canCancelSafely && (
              <button
                type="button"
                className="win98-btn w-[16px] h-[14px] flex items-center justify-center font-bold text-[10px] leading-none"
                onClick={handleCancel}
                aria-label="Close"
              >
                ×
              </button>
            )}
          </div>

          {/* Authentic Windows 2000 Logo Banner */}
          <div className="bg-white border-b-2 border-[#0055a5] px-4 py-2 flex items-center justify-between gap-3">
            <img
              src="/assets/aistudio/Windows_2000_logo_with_wordmark_31dcf322.png"
              alt="Microsoft Windows 2000"
              className="h-[58px] w-auto object-contain select-none"
              draggable={false}
            />
            <div className="text-right text-[10px] text-[#404040] leading-tight hidden sm:block">
              <div className="font-bold text-[#000080] text-[11px]">
                {tab === 'create' ? 'New User Account' : 'Personal Desktop'}
              </div>
              <div>Web Edition</div>
            </div>
          </div>

          <div className="p-3">
            {/* Classic Header Strip */}
            <div className="flex items-center gap-3 pb-2.5 mb-2 border-b border-[var(--win-shadow)]">
              <Win98Icon
                name={tab === 'create' ? avatar : (selectedProfile?.avatar || 'logoff')}
                size={32}
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-[12px] text-[#000080]">
                  {tab === 'create' ? 'Create Your Personal Windows' : 'Welcome to Windows'}
                </div>
                <div className="text-[10px] text-[#404040] leading-snug">
                  {tab === 'create'
                    ? 'Set a username and password to get your own desktop, files, settings, AI chats, and game records.'
                    : 'Sign in to load your personal desktop, or switch to Create Account to make a new one.'}
                </div>
              </div>
            </div>

            {/* Classic Tab Row */}
            <div className="flex items-end px-1 gap-[2px]">
              <button
                type="button"
                onClick={() => handleSwitchTab('signin')}
                className={`win98-tab px-3 py-1 text-[11px] font-bold ${
                  tab === 'signin' ? 'win98-tab-active z-10' : ''
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTab('create')}
                className={`win98-tab px-3 py-1 text-[11px] font-bold ${
                  tab === 'create' ? 'win98-tab-active z-10' : ''
                }`}
              >
                + Create Account
              </button>
            </div>

            {/* Tab Body */}
            <div className="win98-raised p-3 -mt-[1px] space-y-2.5 text-[11px]">
              {tab === 'signin' && profiles.length > 0 && (
                <div>
                  <div className="text-[10px] text-[#404040] mb-1">Existing accounts:</div>
                  <div className="win98-sunken bg-white p-1 flex flex-wrap gap-1 max-h-[68px] overflow-auto">
                    {profiles.map((p) => {
                      const active = matchedTypedProfile?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(p.id);
                            setTypedUsername(p.name);
                            setPassword('');
                            setErrorMsg('');
                          }}
                          className={`flex items-center gap-1.5 px-2 py-1 text-[11px] ${
                            active
                              ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                              : 'hover:bg-[#e8f0ff]'
                          }`}
                        >
                          <Win98Icon name={p.avatar} size={16} />
                          <span className="truncate max-w-[110px]" dir="auto">
                            {p.name}
                          </span>
                          {p.passwordHash && (
                            <span className="text-[9px] opacity-80" title="Password protected">
                              *
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-[106px_1fr] gap-x-2 gap-y-2 items-center">
                <label className="font-bold" htmlFor="win-logon-username">
                  User name:
                </label>
                <input
                  id="win-logon-username"
                  type="text"
                  dir="auto"
                  autoComplete="username"
                  value={typedUsername}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTypedUsername(val);
                    const found = findProfileByName(profiles, val);
                    if (found) setSelectedId(found.id);
                    setErrorMsg('');
                  }}
                  className="win98-sunken px-1.5 py-[3px] bg-white w-full"
                  placeholder={tab === 'create' ? 'e.g. Ali, Sara, Mehrdad' : 'Type or pick a user name'}
                  autoFocus
                />

                <label className="font-bold" htmlFor="win-logon-password">
                  Password:
                </label>
                <div className="flex gap-1">
                  <input
                    id="win-logon-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={tab === 'create' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    className="win98-sunken px-1.5 py-[3px] bg-white w-full flex-1"
                    placeholder={
                      tab === 'create'
                        ? 'Optional password'
                        : isTypingAdmin
                          ? adminStatus.needsSetup
                            ? 'Set new admin password (min 6)'
                            : 'Enter admin password'
                          : matchedTypedProfile?.passwordHash
                            ? 'Enter password'
                            : 'No password required'
                    }
                  />
                  <button
                    type="button"
                    className="win98-btn px-2 py-[2px] text-[10px] shrink-0"
                    onClick={() => setShowPassword((v) => !v)}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>

                {tab === 'signin' && isTypingAdmin && adminStatus.needsSetup && (
                  <>
                    <label className="font-bold" htmlFor="win-logon-admin-confirm">
                      Confirm password:
                    </label>
                    <input
                      id="win-logon-admin-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      className="win98-sunken px-1.5 py-[3px] bg-white w-full"
                      placeholder="Confirm admin password"
                    />
                  </>
                )}

                {tab === 'create' && (
                  <>
                    <label className="font-bold" htmlFor="win-logon-confirm">
                      Confirm password:
                    </label>
                    <input
                      id="win-logon-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      className="win98-sunken px-1.5 py-[3px] bg-white w-full"
                      placeholder={password ? 'Re-type password' : 'Optional'}
                    />

                    <label className="font-bold">Profile icon:</label>
                    <div className="flex flex-wrap gap-1">
                      {PROFILE_AVATARS.map((av) => (
                        <button
                          key={av}
                          type="button"
                          onClick={() => setAvatar(av)}
                          className={`p-1 ${
                            avatar === av ? 'win98-btn-pressed bg-[#dce7fa]' : 'win98-btn'
                          }`}
                          title={av}
                        >
                          <Win98Icon name={av} size={20} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {tab === 'signin' && isTypingAdmin && !errorMsg && (
                <div className="win98-sunken bg-[#eef5ff] text-[#003380] text-[10px] px-2 py-1.5">
                  {adminStatus.needsSetup
                    ? 'First-run Admin Setup: choose a password to unlock the Windows Admin Console (or set ADMIN_PASSWORD in Settings > Secrets).'
                    : 'Administrator account detected — opens Windows Admin Console to view all created Windows instances.'}
                </div>
              )}

              {isUnknownTypedUser && !errorMsg && (
                <div className="win98-sunken bg-[#eef5ff] text-[#003380] text-[10px] px-2 py-1.5 flex items-center justify-between gap-2">
                  <span dir="auto">New user &ldquo;{typedUsername.trim()}&rdquo;?</span>
                  <button
                    type="button"
                    className="win98-btn px-2 py-0.5 text-[10px] font-bold shrink-0"
                    onClick={() => {
                      setTab('create');
                      setErrorMsg('');
                    }}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  dir="auto"
                  className="win98-sunken bg-[#fff0f0] text-[#900] text-[10px] px-2 py-1.5"
                >
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
              <label className="flex items-center gap-1.5 text-[10px] cursor-pointer">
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
                <span>Show Log On screen on startup</span>
              </label>

              <div className="flex gap-2 ml-auto">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="win98-btn win98-btn-default px-4 py-1 min-w-[78px] font-bold"
                >
                  {isBusy ? 'Loading...' : tab === 'create' ? 'Create & Log On' : 'OK'}
                </button>
                {canCancelSafely && (
                  <button
                    type="button"
                    className="win98-btn px-3 py-1 min-w-[66px]"
                    onClick={handleCancel}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {/* Legal links footer (Sign In & Create Account) */}
            <div
              dir="rtl"
              className="mt-2.5 pt-2 border-t border-[var(--win-shadow)] shadow-[0_-1px_0_var(--win-highlight)_inset] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] text-[#333]"
            >
              <a
                href="/privacy"
                onClick={(e) => navigateToPath('/privacy', e)}
                className="text-[#0000cc] underline hover:text-[#cc0000]"
              >
                سیاست حفظ حریم خصوصی
              </a>
              <span className="text-[#808080]">•</span>
              <a
                href="/terms"
                onClick={(e) => navigateToPath('/terms', e)}
                className="text-[#0000cc] underline hover:text-[#cc0000]"
              >
                قوانین و شرایط استفاده
              </a>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return null;
};
