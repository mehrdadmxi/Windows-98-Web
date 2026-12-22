import React, { useEffect, useState } from 'react';
import { AppId, IconName } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { vfs } from '../../filesystem/vfs';
import { navigateToPath } from '../../config/legal';
import {
  InstalledWebApp,
  WEB_APPS_CHANGED_EVENT,
  isSafeHttpUrl,
  loadInstalledWebApps,
} from '../../utils/webApps';

const FaviconIcon: React.FC<{ src?: string; size: number }> = ({ src, size }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (src && !failed && isSafeHttpUrl(src)) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="object-contain shrink-0 rounded-[4px] bg-white/95 p-[1px]"
        style={{ width: size, height: size }}
      />
    );
  }
  return <Win98Icon name="ie" size={size} />;
};

interface MenuEntry {
  id: string;
  label: string;
  icon: IconName;
  customIconUrl?: string;
  appId?: AppId;
  params?: Record<string, unknown>;
  onClick?: () => void;
  submenu?: MenuEntry[];
  separatorAfter?: boolean;
}

const SubmenuPanel: React.FC<{
  entries: MenuEntry[];
  onLaunch: (entry: MenuEntry) => void;
  depth?: number;
}> = ({ entries, onLaunch, depth = 0 }) => {
  const [hoverId, setHoverId] = useState<string | null>(null);

  return (
    <div
      className="win98-menu min-w-[186px] py-[2px] shadow-[2px_2px_0_rgba(0,0,0,0.3)]"
      role="menu"
    >
      {entries.map((entry) => {
        const hasSub = entry.submenu && entry.submenu.length > 0;
        const isActive = hoverId === entry.id;
        return (
          <React.Fragment key={entry.id}>
            <div
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setHoverId(entry.id);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse' && !hasSub) setHoverId(null);
              }}
            >
              <button
                type="button"
                role="menuitem"
                className={`win98-menu-item w-full flex items-center gap-2 px-2 py-[4px] text-left whitespace-nowrap ${
                  isActive ? 'win98-menu-item-active' : ''
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasSub) {
                    setHoverId((cur) => (cur === entry.id ? null : entry.id));
                  } else {
                    onLaunch(entry);
                  }
                }}
              >
                {entry.customIconUrl ? (
                  <FaviconIcon src={entry.customIconUrl} size={16} />
                ) : (
                  <Win98Icon name={entry.icon} size={16} />
                )}
                <span className="flex-1 text-[11px]">{entry.label}</span>
                {hasSub && (
                  <svg width="4" height="7" viewBox="0 0 4 7" shapeRendering="crispEdges" className="ml-3 shrink-0" aria-hidden="true">
                    <path d="M0 0 L4 3.5 L0 7 Z" fill={isActive ? '#ffffff' : '#000000'} />
                  </svg>
                )}
              </button>

              {hasSub && isActive && (
                <div
                  className="absolute top-[-2px] z-[9995]"
                  style={{
                    left: depth < 2 ? 'calc(100% - 3px)' : undefined,
                    right: depth >= 2 ? 'calc(100% - 3px)' : undefined,
                  }}
                >
                  <SubmenuPanel entries={entry.submenu!} onLaunch={onLaunch} depth={depth + 1} />
                </div>
              )}
            </div>
            {entry.separatorAfter && <hr className="win98-hr my-[2px] mx-[2px]" />}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const StartMenu: React.FC = () => {
  const startMenuOpen = useOSStore((s) => s.startMenuOpen);
  const setStartMenuOpen = useOSStore((s) => s.setStartMenuOpen);
  const openApp = useOSStore((s) => s.openApp);
  const openDialog = useOSStore((s) => s.openDialog);
  const taskbarPosition = useOSStore((s) => s.preferences.taskbarPosition);
  const edition = useOSStore((s) => s.preferences.windowsEdition);
  const userName = useOSStore((s) => s.preferences.userName) || 'User';
  const vfsVersion = useOSStore((s) => s.vfsVersion);

  const [hoverRootId, setHoverRootId] = useState<string | null>(null);
  const [mobilePath, setMobilePath] = useState<string[]>([]);
  const [installedWebApps, setInstalledWebApps] = useState<InstalledWebApp[]>(() => loadInstalledWebApps());
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const sync = () => setInstalledWebApps(loadInstalledWebApps());
    sync();
    window.addEventListener(WEB_APPS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(WEB_APPS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!startMenuOpen) {
      setHoverRootId(null);
      setMobilePath([]);
    }
  }, [startMenuOpen]);

  useEffect(() => {
    if (!startMenuOpen) return;
    const ids = ['programs', 'documents', 'settings', 'find', 'help', 'run', 'logoff', 'shutdown'];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHoverRootId((cur) => {
          const idx = cur ? ids.indexOf(cur) : -1;
          return ids[(idx + 1) % ids.length];
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHoverRootId((cur) => {
          const idx = cur ? ids.indexOf(cur) : 0;
          return ids[(idx - 1 + ids.length) % ids.length];
        });
      } else if (e.key === 'Enter' && hoverRootId) {
        if (hoverRootId === 'find') {
          setStartMenuOpen(false);
          openDialog({ type: 'find', title: 'Find: All Files', icon: 'find' });
        } else if (hoverRootId === 'help') {
          setStartMenuOpen(false);
          openApp('help');
        } else if (hoverRootId === 'run') {
          setStartMenuOpen(false);
          openDialog({ type: 'run', title: 'Run', icon: 'run' });
        } else if (hoverRootId === 'logoff') {
          setStartMenuOpen(false);
          openDialog({ type: 'logoff', title: 'Log Off Windows', icon: 'logoff' });
        } else if (hoverRootId === 'shutdown') {
          setStartMenuOpen(false);
          openDialog({ type: 'shutdown', title: 'Shut Down Windows', icon: 'shutdown' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startMenuOpen, hoverRootId, setStartMenuOpen, openDialog, openApp]);

  if (!startMenuOpen) return null;

  const recentDocs = vfs.getRecentDocuments(8).map((doc): MenuEntry => ({
    id: `doc-${doc.id}`,
    label: doc.name,
    icon: doc.icon || 'file-text',
    onClick: () => {
      const targetApp = doc.appId || 'notepad';
      openApp(targetApp, { fileId: doc.id, title: `${doc.name} - ${targetApp}` });
    },
  }));

  const rootEntries: MenuEntry[] = [
    {
      id: 'programs',
      label: 'Programs',
      icon: 'programs',
      submenu: [
        {
          id: 'accessories',
          label: 'Accessories',
          icon: 'folder',
          submenu: [
            { id: 'calc', label: 'Calculator', icon: 'calculator', appId: 'calculator' },
            { id: 'paint', label: 'Paint', icon: 'paint', appId: 'paint' },
            { id: 'notepad', label: 'Notepad', icon: 'notepad', appId: 'notepad' },
            { id: 'wordpad', label: 'WordPad', icon: 'wordpad', appId: 'wordpad' },
            { id: 'cmd', label: 'MS-DOS Prompt', icon: 'cmd', appId: 'cmd' },
            { id: 'charmap', label: 'Character Map', icon: 'charmap', appId: 'charmap' },
            { id: 'sticky-notes', label: 'Sticky Notes', icon: 'sticky-note', appId: 'sticky-notes' },
            { id: 'task-manager', label: 'Task Manager', icon: 'task-manager', appId: 'task-manager' },
            { id: 'explorer', label: 'Windows Explorer', icon: 'explorer', appId: 'explorer', params: { path: 'C:\\' } },
            {
              id: 'entertainment',
              label: 'Entertainment',
              icon: 'folder',
              submenu: [
                { id: 'winamp', label: 'Winamp 2.95', icon: 'winamp', appId: 'winamp' },
                { id: 'wmp', label: 'Media Player', icon: 'media-player', appId: 'media-player' },
                { id: 'soundrec', label: 'Sound Recorder', icon: 'sound-recorder', appId: 'sound-recorder' },
                { id: 'volctl', label: 'Volume Control', icon: 'volume', appId: 'volume-control' },
                { id: 'sheep', label: 'Desktop Sheep (Toggle)', icon: 'sheep', onClick: () => { const st = useOSStore.getState(); st.updatePreferences({ desktopSheepEnabled: !st.preferences.desktopSheepEnabled }); } },
                { id: 'buggy', label: 'buggyprogram.exe', icon: 'msg-error', appId: 'buggy-program' },
              ],
            },
          ],
        },
        {
          id: 'games',
          label: 'Games',
          icon: 'games-folder',
          submenu: [
            { id: 'games-hub', label: 'Open Games Folder...', icon: 'games-folder', appId: 'games-folder', separatorAfter: true },
            { id: 'online-arcade', label: 'Online Multiplayer Arcade', icon: 'online-arcade', appId: 'online-arcade', separatorAfter: true },
            { id: 'minesweeper', label: 'Minesweeper', icon: 'minesweeper', appId: 'minesweeper' },
            { id: 'solitaire', label: 'Solitaire', icon: 'solitaire', appId: 'solitaire' },
            { id: 'spider-solitaire', label: 'Spider Solitaire', icon: 'spider', appId: 'spider-solitaire' },
            { id: 'freecell', label: 'FreeCell', icon: 'freecell', appId: 'freecell' },
            { id: 'hearts', label: 'Hearts', icon: 'hearts', appId: 'hearts' },
            { id: 'pinball', label: '3D Pinball', icon: 'pinball', appId: 'pinball' },
            { id: 'tetris', label: 'Tetris 98', icon: 'tetris', appId: 'tetris' },
            { id: 'snake', label: 'Retro Snake 98', icon: 'snake', appId: 'snake' },
          ],
        },
        { id: 'ie', label: 'Internet Explorer', icon: 'ie', appId: 'ie' },
        {
          id: 'web-apps',
          label: 'Web Apps',
          icon: 'ie',
          submenu: [
            ...installedWebApps.map((wapp): MenuEntry => ({
              id: `wapp-${wapp.id}`,
              label: wapp.name,
              icon: 'ie',
              customIconUrl: wapp.iconUrl,
              onClick: () =>
                openApp('web-app', {
                  webAppId: wapp.id,
                  url: wapp.url,
                  title: wapp.name,
                  webAppIconUrl: wapp.iconUrl,
                }),
            })),
            {
              id: 'manage-web-apps',
              label: 'Manage Web Apps...',
              icon: 'ie',
              onClick: () => openApp('ie', { url: 'app://installed' }),
            },
          ],
        },
        { id: 'outlook', label: 'Outlook Express', icon: 'outlook', appId: 'outlook' },
        { id: 'ai-robot', label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant' },
        { id: 'cloud-storage', label: 'Cloud Storage (Drive)', icon: 'cloud-drive', appId: 'cloud-storage' },
      ],
    },
    {
      id: 'documents',
      label: 'Documents',
      icon: 'documents',
      submenu:
        recentDocs.length > 0
          ? recentDocs
          : [{ id: 'doc-empty', label: '(Empty)', icon: 'file-unknown' }],
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      submenu: [
        { id: 'cp', label: 'Control Panel', icon: 'control-panel', appId: 'control-panel' },
        { id: 'edition', label: 'Windows Edition & Themes...', icon: 'display', appId: 'control-panel', params: { controlPanelPage: 'edition' } },
        { id: 'users', label: 'User Profiles...', icon: 'users', appId: 'control-panel', params: { controlPanelPage: 'users' } },
        { id: 'admin-console', label: 'Admin Console...', icon: 'system', appId: 'admin-console' },
        { id: 'printers', label: 'Printers', icon: 'printer', appId: 'control-panel', params: { controlPanelPage: 'printers' } },
        { id: 'taskbar', label: 'Taskbar & Start Menu...', icon: 'taskbar-props', appId: 'control-panel', params: { controlPanelPage: 'taskbar' } },
      ],
    },
    {
      id: 'find',
      label: 'Find',
      icon: 'find',
      onClick: () => openDialog({ type: 'find', title: 'Find: All Files', icon: 'find' }),
    },
    {
      id: 'help',
      label: 'Help',
      icon: 'help',
      appId: 'help',
    },
    {
      id: 'run',
      label: 'Run...',
      icon: 'run',
      onClick: () => openDialog({ type: 'run', title: 'Run', icon: 'run' }),
      separatorAfter: true,
    },
    {
      id: 'logoff',
      label: `Log Off ${userName}...`,
      icon: 'logoff',
      onClick: () => openDialog({ type: 'logoff', title: 'Log Off Windows', icon: 'logoff' }),
    },
    {
      id: 'shutdown',
      label: 'Shut Down...',
      icon: 'shutdown',
      onClick: () => openDialog({ type: 'shutdown', title: 'Shut Down Windows', icon: 'shutdown' }),
    },
  ];

  // Ensure React knows vfsVersion influences recentDocs
  void vfsVersion;

  const handleLaunch = (entry: MenuEntry) => {
    setStartMenuOpen(false);
    if (entry.onClick) {
      entry.onClick();
    } else if (entry.appId) {
      openApp(entry.appId, entry.params);
    }
  };

  // Windows 11 Centered Floating Mica Start Menu
  if (edition === 'win11') {
    const pinnedApps: Array<{ label: string; icon: IconName; appId: AppId; params?: Record<string, unknown> }> = [
      { label: 'Explorer', icon: 'explorer', appId: 'explorer', params: { path: 'C:\\' } },
      { label: 'Edge / IE', icon: 'ie', appId: 'ie' },
      { label: 'Settings', icon: 'control-panel', appId: 'control-panel', params: { controlPanelPage: 'edition' } },
      { label: 'Mail', icon: 'outlook', appId: 'outlook' },
      { label: 'Notepad', icon: 'notepad', appId: 'notepad' },
      { label: 'Paint', icon: 'paint', appId: 'paint' },
      { label: 'Calculator', icon: 'calculator', appId: 'calculator' },
      { label: 'Terminal', icon: 'cmd', appId: 'cmd' },
      { label: 'Winamp', icon: 'winamp', appId: 'winamp' },
      { label: 'Games', icon: 'games-folder', appId: 'games-folder' },
      { label: 'Online', icon: 'online-arcade', appId: 'online-arcade' },
      { label: 'Sticky Notes', icon: 'sticky-note', appId: 'sticky-notes' },
      { label: 'Task Mgr', icon: 'task-manager', appId: 'task-manager' },
      { label: 'Media', icon: 'media-player', appId: 'media-player' },
      { label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant' },
      { label: 'Cloud Drive', icon: 'cloud-drive', appId: 'cloud-storage' },
      { label: 'Solitaire', icon: 'solitaire', appId: 'solitaire' },
      { label: 'Mines', icon: 'minesweeper', appId: 'minesweeper' },
    ];

    return (
      <div
        className="fixed left-1/2 -translate-x-1/2 z-[9800] w-[min(94vw,490px)] flex flex-col overflow-hidden text-[#1a1a1a]"
        style={{
          ...(taskbarPosition === 'top' ? { top: 56 } : { bottom: 56 }),
          background: 'rgba(243, 246, 252, 0.9)',
          backdropFilter: 'blur(32px) saturate(160%)',
          WebkitBackdropFilter: 'blur(32px) saturate(160%)',
          border: '1px solid rgba(0, 0, 0, 0.12)',
          borderRadius: '10px',
          boxShadow: '0 20px 56px rgba(0, 0, 0, 0.24)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="p-5 pb-3 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold">Pinned</span>
            <button
              type="button"
              onClick={() => {
                setStartMenuOpen(false);
                openApp('control-panel', { controlPanelPage: 'edition' });
              }}
              className="text-[11px] px-2.5 py-1 rounded-[4px] bg-white/80 hover:bg-white border border-black/10 text-[#1a1a1a]"
            >
              Windows Editions ›
            </button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {pinnedApps.map((app) => (
              <button
                key={app.label}
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  openApp(app.appId, app.params);
                }}
                className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-[6px] hover:bg-white/75 transition-colors cursor-default"
              >
                <Win98Icon name={app.icon} size={28} />
                <span className="text-[10.5px] leading-tight text-center truncate w-full">{app.label}</span>
              </button>
            ))}
            {installedWebApps.slice(0, 6).map((wapp) => (
              wapp.openMode === 'external' && isSafeHttpUrl(wapp.url) ? (
                <a
                  key={wapp.id}
                  href={wapp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setStartMenuOpen(false)}
                  className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-[6px] hover:bg-white/75 transition-colors no-underline text-[#1a1a1a]"
                >
                  <FaviconIcon src={wapp.iconUrl} size={28} />
                  <span className="text-[10.5px] leading-tight text-center truncate w-full">{wapp.name}</span>
                </a>
              ) : (
                <button
                  key={wapp.id}
                  type="button"
                  onClick={() => {
                    setStartMenuOpen(false);
                    openApp('web-app', {
                      webAppId: wapp.id,
                      url: wapp.url,
                      title: wapp.name,
                      webAppIconUrl: wapp.iconUrl,
                    });
                  }}
                  className="flex flex-col items-center gap-1.5 py-2 px-1 rounded-[6px] hover:bg-white/75 transition-colors cursor-default"
                >
                  <FaviconIcon src={wapp.iconUrl} size={28} />
                  <span className="text-[10.5px] leading-tight text-center truncate w-full">{wapp.name}</span>
                </button>
              )
            ))}
          </div>

          <div className="pt-1">
            <div className="text-[12px] font-semibold mb-2">Recommended</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(recentDocs.length > 0 ? recentDocs.slice(0, 4) : []).map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleLaunch(doc)}
                  className="flex items-center gap-2 p-1.5 rounded-[5px] hover:bg-white/70 text-left"
                >
                  <Win98Icon name={doc.icon} size={20} />
                  <span className="text-[11px] truncate">{doc.label}</span>
                </button>
              ))}
              {recentDocs.length === 0 && (
                <div className="text-[11px] text-[#64748b] col-span-2">No recent documents yet.</div>
              )}
            </div>
          </div>
        </div>

        <div
          className="px-5 py-2.5 flex items-center justify-between border-t border-black/10"
          style={{ background: 'rgba(229, 235, 245, 0.65)' }}
        >
          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(false);
              openApp('control-panel', { controlPanelPage: 'users' });
            }}
            className="flex items-center gap-2 px-2 py-1 rounded-[5px] hover:bg-white/70 text-[11.5px]"
          >
            <Win98Icon name="users" size={20} />
            <span className="font-medium">{userName}</span>
          </button>

          <div className="flex items-center gap-2 text-[10px]">
            <a
              href="/privacy"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/privacy', e);
              }}
              className="text-[#0067c0] hover:underline"
            >
              Privacy
            </a>
            <span className="text-black/25">|</span>
            <a
              href="/terms"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/terms', e);
              }}
              className="text-[#0067c0] hover:underline"
            >
              Terms
            </a>
            <button
              type="button"
              onClick={() => {
                setStartMenuOpen(false);
                openDialog({ type: 'shutdown', title: 'Shut Down Windows', icon: 'shutdown' });
              }}
              title="Shut Down"
              className="ml-2 px-2.5 py-1 rounded-[4px] bg-white/75 hover:bg-white border border-black/10 text-[11px]"
            >
              Power
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Windows 10 Dark Fluent Start Menu
  if (edition === 'win10') {
    const tiles: Array<{ label: string; icon: IconName; bg: string; appId: AppId; params?: Record<string, unknown> }> = [
      { label: 'Explorer', icon: 'explorer', bg: '#0078d4', appId: 'explorer', params: { path: 'C:\\' } },
      { label: 'Settings', icon: 'control-panel', bg: '#107c10', appId: 'control-panel', params: { controlPanelPage: 'edition' } },
      { label: 'Edge / IE', icon: 'ie', bg: '#005a9e', appId: 'ie' },
      { label: 'Mail', icon: 'outlook', bg: '#038387', appId: 'outlook' },
      { label: 'PixelBot AI', icon: 'ai-robot', bg: '#5c2d91', appId: 'ai-assistant' },
      { label: 'Paint', icon: 'paint', bg: '#d83b01', appId: 'paint' },
    ];
    return (
      <div
        className="fixed left-0 z-[9800] flex text-white overflow-hidden"
        style={{
          ...(taskbarPosition === 'top' ? { top: 40 } : { bottom: 40 }),
          width: 'min(95vw, 460px)',
          background: 'rgba(30, 32, 36, 0.94)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 10px 36px rgba(0, 0, 0, 0.5)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Left Power Rail */}
        <div className="w-[44px] flex flex-col items-center justify-end py-2 gap-1.5 bg-black/25 shrink-0">
          <button
            type="button"
            title={userName}
            onClick={() => {
              setStartMenuOpen(false);
              openApp('control-panel', { controlPanelPage: 'users' });
            }}
            className="w-[34px] h-[34px] flex items-center justify-center hover:bg-white/15"
          >
            <Win98Icon name="users" size={18} />
          </button>
          <button
            type="button"
            title="Settings & Editions"
            onClick={() => {
              setStartMenuOpen(false);
              openApp('control-panel', { controlPanelPage: 'edition' });
            }}
            className="w-[34px] h-[34px] flex items-center justify-center hover:bg-white/15"
          >
            <Win98Icon name="control-panel" size={18} />
          </button>
          <button
            type="button"
            title="Shut Down"
            onClick={() => {
              setStartMenuOpen(false);
              openDialog({ type: 'shutdown', title: 'Shut Down Windows', icon: 'shutdown' });
            }}
            className="w-[34px] h-[34px] flex items-center justify-center hover:bg-[#e81123] text-[13px]"
          >
            ⏻
          </button>
        </div>

        {/* App List */}
        <div className="w-[180px] py-2 px-1 flex flex-col gap-0.5 border-r border-white/10 shrink-0 max-h-[340px] overflow-auto">
          {[
            { label: 'My Computer', icon: 'my-computer' as IconName, appId: 'my-computer' as AppId },
            { label: 'Cloud Storage', icon: 'cloud-drive' as IconName, appId: 'cloud-storage' as AppId },
            { label: 'Control Panel', icon: 'control-panel' as IconName, appId: 'control-panel' as AppId },
            { label: 'Windows Editions', icon: 'display' as IconName, appId: 'control-panel' as AppId, params: { controlPanelPage: 'edition' } },
            { label: 'Notepad', icon: 'notepad' as IconName, appId: 'notepad' as AppId },
            { label: 'WordPad', icon: 'wordpad' as IconName, appId: 'wordpad' as AppId },
            { label: 'Calculator', icon: 'calculator' as IconName, appId: 'calculator' as AppId },
            { label: 'Command Prompt', icon: 'cmd' as IconName, appId: 'cmd' as AppId },
            { label: 'Winamp 2.95', icon: 'winamp' as IconName, appId: 'winamp' as AppId },
            { label: 'Games Hub', icon: 'games-folder' as IconName, appId: 'games-folder' as AppId },
            { label: 'Online Arcade', icon: 'online-arcade' as IconName, appId: 'online-arcade' as AppId },
            { label: 'Sticky Notes', icon: 'sticky-note' as IconName, appId: 'sticky-notes' as AppId },
            { label: 'Task Manager', icon: 'task-manager' as IconName, appId: 'task-manager' as AppId },
            { label: 'Media Player', icon: 'media-player' as IconName, appId: 'media-player' as AppId },
            { label: 'Minesweeper', icon: 'minesweeper' as IconName, appId: 'minesweeper' as AppId },
            { label: 'Solitaire', icon: 'solitaire' as IconName, appId: 'solitaire' as AppId },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setStartMenuOpen(false);
                openApp(item.appId, item.params);
              }}
              className="flex items-center gap-2.5 px-2 py-1.5 hover:bg-white/12 text-left text-[11.5px] whitespace-nowrap"
            >
              <Win98Icon name={item.icon} size={18} />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
          {installedWebApps.length > 0 && (
            <>
              <div className="px-2 pt-2 pb-0.5 text-[10px] text-white/50 uppercase tracking-wider">Web Apps</div>
              {installedWebApps.map((wapp) => (
                wapp.openMode === 'external' && isSafeHttpUrl(wapp.url) ? (
                  <a
                    key={wapp.id}
                    href={wapp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setStartMenuOpen(false)}
                    className="flex items-center gap-2.5 px-2 py-1.5 hover:bg-white/12 text-left text-[11.5px] whitespace-nowrap no-underline text-white"
                  >
                    <FaviconIcon src={wapp.iconUrl} size={18} />
                    <span className="truncate">{wapp.name}</span>
                  </a>
                ) : (
                  <button
                    key={wapp.id}
                    type="button"
                    onClick={() => {
                      setStartMenuOpen(false);
                      openApp('web-app', {
                        webAppId: wapp.id,
                        url: wapp.url,
                        title: wapp.name,
                        webAppIconUrl: wapp.iconUrl,
                      });
                    }}
                    className="flex items-center gap-2.5 px-2 py-1.5 hover:bg-white/12 text-left text-[11.5px] whitespace-nowrap"
                  >
                    <FaviconIcon src={wapp.iconUrl} size={18} />
                    <span className="truncate">{wapp.name}</span>
                  </button>
                )
              ))}
            </>
          )}
        </div>

        {/* Live-Style Tiles */}
        <div className="flex-1 p-3 flex flex-col justify-between">
          <div>
            <div className="text-[11px] text-white/70 mb-2">Quick Access</div>
            <div className="grid grid-cols-2 gap-1.5">
              {tiles.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => {
                    setStartMenuOpen(false);
                    openApp(t.appId, t.params);
                  }}
                  style={{ backgroundColor: t.bg }}
                  className="h-[64px] p-2 flex flex-col items-center justify-center gap-1 hover:brightness-110 transition-all text-white cursor-default"
                >
                  <Win98Icon name={t.icon} size={22} />
                  <span className="text-[10.5px] truncate w-full text-center">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="pt-2 border-t border-white/10 flex items-center justify-center gap-2 text-[10px]">
            <a
              href="/privacy"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/privacy', e);
              }}
              className="text-[#60cdff] hover:underline"
            >
              Privacy
            </a>
            <span className="text-white/30">|</span>
            <a
              href="/terms"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/terms', e);
              }}
              className="text-[#60cdff] hover:underline"
            >
              Terms
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Windows 7 Two-Column Aero Glass Start Menu
  if (edition === 'win7') {
    const leftApps: Array<{ label: string; icon: IconName; appId: AppId; params?: Record<string, unknown> }> = [
      { label: 'Internet Explorer', icon: 'ie', appId: 'ie' },
      { label: 'Windows Explorer', icon: 'explorer', appId: 'explorer', params: { path: 'C:\\' } },
      { label: 'Notepad', icon: 'notepad', appId: 'notepad' },
      { label: 'Paint', icon: 'paint', appId: 'paint' },
      { label: 'Calculator', icon: 'calculator', appId: 'calculator' },
      { label: 'Media Player', icon: 'media-player', appId: 'media-player' },
      { label: 'Command Prompt', icon: 'cmd', appId: 'cmd' },
      { label: 'Winamp 2.95', icon: 'winamp', appId: 'winamp' },
      { label: 'Games Folder', icon: 'games-folder', appId: 'games-folder' },
      { label: 'Online Arcade', icon: 'online-arcade', appId: 'online-arcade' },
      { label: 'Sticky Notes', icon: 'sticky-note', appId: 'sticky-notes' },
      { label: 'Task Manager', icon: 'task-manager', appId: 'task-manager' },
      { label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant' },
      { label: 'Cloud Storage', icon: 'cloud-drive', appId: 'cloud-storage' },
    ];
    return (
      <div
        className="fixed left-0 z-[9800] p-1.5 flex text-[#0f172a]"
        style={{
          ...(taskbarPosition === 'top' ? { top: 40 } : { bottom: 40 }),
          width: 'min(95vw, 396px)',
          background: 'linear-gradient(180deg, rgba(162,202,238,0.88) 0%, rgba(28,68,108,0.88) 100%)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(12, 34, 58, 0.78)',
          borderRadius: '7px',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.6), 0 10px 32px rgba(0,0,0,0.45)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Left White Column */}
        <div className="flex-1 bg-white rounded-[4px] border border-[#64748b]/40 p-1.5 flex flex-col justify-between">
          <div className="space-y-0.5">
            {leftApps.map((app) => (
              <button
                key={app.label}
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  openApp(app.appId, app.params);
                }}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[3px] hover:bg-gradient-to-b hover:from-[#e6f4fd] hover:to-[#cde8fb] hover:outline-1 hover:outline-[#93c5fd] text-left text-[11.5px]"
              >
              <Win98Icon name={app.icon} size={22} />
                <span>{app.label}</span>
              </button>
            ))}
            {installedWebApps.length > 0 && (
              <>
                <div className="border-t border-[#e2e8f0] my-1 mx-1" />
                {installedWebApps.slice(0, 4).map((wapp) => (
                  wapp.openMode === 'external' && isSafeHttpUrl(wapp.url) ? (
                    <a
                      key={wapp.id}
                      href={wapp.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setStartMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[3px] hover:bg-gradient-to-b hover:from-[#e6f4fd] hover:to-[#cde8fb] hover:outline-1 hover:outline-[#93c5fd] text-left text-[11.5px] no-underline text-[#0f172a]"
                    >
                      <FaviconIcon src={wapp.iconUrl} size={20} />
                      <span className="truncate">{wapp.name}</span>
                    </a>
                  ) : (
                    <button
                      key={wapp.id}
                      type="button"
                      onClick={() => {
                        setStartMenuOpen(false);
                        openApp('web-app', {
                          webAppId: wapp.id,
                          url: wapp.url,
                          title: wapp.name,
                          webAppIconUrl: wapp.iconUrl,
                        });
                      }}
                      className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[3px] hover:bg-gradient-to-b hover:from-[#e6f4fd] hover:to-[#cde8fb] hover:outline-1 hover:outline-[#93c5fd] text-left text-[11.5px]"
                    >
                      <FaviconIcon src={wapp.iconUrl} size={20} />
                      <span className="truncate">{wapp.name}</span>
                    </button>
                  )
                ))}
              </>
            )}
          </div>
          <div className="pt-2 mt-2 border-t border-[#e2e8f0] flex items-center justify-center gap-2 text-[10px]">
            <a
              href="/privacy"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/privacy', e);
              }}
              className="text-[#0369a1] hover:underline"
            >
              Privacy
            </a>
            <span className="text-[#94a3b8]">|</span>
            <a
              href="/terms"
              onClick={(e) => {
                setStartMenuOpen(false);
                navigateToPath('/terms', e);
              }}
              className="text-[#0369a1] hover:underline"
            >
              Terms
            </a>
          </div>
        </div>

        {/* Right Translucent Blue Column */}
        <div className="w-[148px] pl-2 pr-1 py-1.5 flex flex-col text-white text-[11.5px] shrink-0">
          <div className="flex items-center gap-2 px-1.5 pb-2 mb-1 border-b border-white/20">
            <div className="w-[34px] h-[34px] rounded-[4px] bg-white/85 border border-black/30 flex items-center justify-center shadow">
              <Win98Icon name="users" size={24} />
            </div>
            <span className="font-semibold truncate drop-shadow">{userName}</span>
          </div>
          {[
            { label: 'Documents', appId: 'explorer' as AppId, params: { path: 'C:\\My Documents' } },
            { label: 'Computer', appId: 'my-computer' as AppId },
            { label: 'Control Panel', appId: 'control-panel' as AppId },
            { label: 'Editions & Themes', appId: 'control-panel' as AppId, params: { controlPanelPage: 'edition' } },
            { label: 'User Profiles', appId: 'control-panel' as AppId, params: { controlPanelPage: 'users' } },
            { label: 'Help & Support', appId: 'help' as AppId },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setStartMenuOpen(false);
                openApp(item.appId, item.params);
              }}
              className="w-full text-left px-2 py-1.5 rounded-[3px] hover:bg-white/20 transition-colors drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]"
            >
              {item.label}
            </button>
          ))}
          <div className="mt-auto pt-2 flex gap-1">
            <button
              type="button"
              onClick={() => {
                setStartMenuOpen(false);
                openDialog({ type: 'shutdown', title: 'Shut Down Windows', icon: 'shutdown' });
              }}
              className="flex-1 px-2 py-1 rounded-[3px] text-[11px] bg-gradient-to-b from-white/30 to-black/25 border border-white/40 hover:brightness-115 shadow-inner"
            >
              Shut down
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Compute active mobile drill-down level for classic Win98/2000 Start Menu
  let mobileEntries: MenuEntry[] = rootEntries;
  let mobileTitle: string | null = null;
  if (isMobile && mobilePath.length > 0) {
    let cursor: MenuEntry[] = rootEntries;
    let foundTitle: string | null = null;
    for (const seg of mobilePath) {
      const match = cursor.find((e) => e.id === seg && e.submenu?.length);
      if (!match) break;
      foundTitle = match.label;
      cursor = match.submenu!;
    }
    mobileEntries = cursor;
    mobileTitle = foundTitle;
  }

  return (
    <div
      className="fixed left-0 z-[9800] win98-menu flex max-h-[calc(100dvh-40px)]"
      style={taskbarPosition === 'top' ? { top: 28 } : { bottom: 28 }}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Classic 21px Vertical Sidebar Banner */}
      <div className="win98-start-banner w-[21px] px-[2px] py-[6px] flex items-center justify-start text-white font-bold select-none shrink-0">
        <span
          className="text-[16px] leading-none tracking-[-0.02em]"
          style={{ fontFamily: 'Arial, Tahoma, sans-serif' }}
        >
          Windows<span className="font-normal text-[#c0c0c0] ml-[1px]">{edition === 'win2000' ? '2000' : '98'}</span>
        </span>
      </div>

      {/* Menu Items */}
      <div
        className={`flex flex-col py-[1px] ${isMobile ? 'min-w-[216px] max-w-[calc(100vw-30px)] overflow-y-auto' : 'min-w-[168px]'}`}
        role="menu"
      >
        {isMobile && mobilePath.length > 0 && (
          <>
            <button
              type="button"
              className="win98-menu-item w-full flex items-center gap-2 px-[7px] py-[6px] text-left font-bold whitespace-nowrap bg-[var(--win-light)]"
              onClick={() => setMobilePath((prev) => prev.slice(0, -1))}
            >
              <span className="text-[12px] leading-none">‹</span>
              <span className="flex-1 text-[11px] truncate">Back{mobileTitle ? ` (${mobileTitle})` : ''}</span>
            </button>
            <hr className="win98-hr my-[2px] mx-[2px]" />
          </>
        )}

        {(isMobile ? mobileEntries : rootEntries).map((entry, idx) => {
          const hasSub = entry.submenu && entry.submenu.length > 0;
          const isActive = !isMobile && hoverRootId === entry.id;
          return (
            <React.Fragment key={entry.id}>
              <div
                className="relative"
                onPointerEnter={(e) => {
                  if (!isMobile && e.pointerType === 'mouse') setHoverRootId(entry.id);
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  className={`win98-menu-item w-full flex items-center gap-[8px] px-[7px] ${
                    isMobile ? 'py-[7px]' : 'py-[5px]'
                  } text-left whitespace-nowrap ${
                    isActive ? 'win98-menu-item-active' : ''
                  }`}
                  onClick={() => {
                    if (hasSub) {
                      if (isMobile) {
                        setMobilePath((prev) => [...prev, entry.id]);
                      } else {
                        setHoverRootId((cur) => (cur === entry.id ? null : entry.id));
                      }
                    } else {
                      handleLaunch(entry);
                    }
                  }}
                >
                  <Win98Icon name={entry.icon} size={isMobile ? 20 : 24} />
                  <span className="flex-1 text-[11px]">
                    <span className="underline">{entry.label.charAt(0)}</span>
                    {entry.label.slice(1)}
                  </span>
                  {hasSub && (
                    <svg width="4" height="7" viewBox="0 0 4 7" shapeRendering="crispEdges" className="ml-2 shrink-0" aria-hidden="true">
                      <path d="M0 0 L4 3.5 L0 7 Z" fill={isActive ? '#ffffff' : '#000000'} />
                    </svg>
                  )}
                </button>

                {!isMobile && hasSub && isActive && (
                  <div
                    className="absolute z-[9992]"
                    style={{
                      left: 'calc(100% - 2px)',
                      ...(idx < 2 ? { top: -2 } : { bottom: -2 }),
                    }}
                  >
                    <SubmenuPanel entries={entry.submenu!} onLaunch={handleLaunch} depth={1} />
                  </div>
                )}
              </div>
              {entry.separatorAfter && <hr className="win98-hr my-[2px] mx-[2px]" />}
            </React.Fragment>
          );
        })}
        <div className="mt-auto border-t border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)_inset] px-2 py-1.5 flex items-center justify-center gap-2 text-[10px]">
          <a
            href="/privacy"
            onClick={(e) => {
              setStartMenuOpen(false);
              navigateToPath('/privacy', e);
            }}
            className="text-[#0000cc] underline hover:text-[#cc0000]"
          >
            Privacy
          </a>
          <span className="text-[#808080]">|</span>
          <a
            href="/terms"
            onClick={(e) => {
              setStartMenuOpen(false);
              navigateToPath('/terms', e);
            }}
            className="text-[#0000cc] underline hover:text-[#cc0000]"
          >
            Terms
          </a>
        </div>
      </div>
    </div>
  );
};
