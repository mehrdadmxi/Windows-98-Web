import React, { useEffect, useState } from 'react';
import { AppId, IconName } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { vfs } from '../../filesystem/vfs';
import { navigateToPath } from '../../config/legal';

interface MenuEntry {
  id: string;
  label: string;
  icon: IconName;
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
              onMouseEnter={() => setHoverId(entry.id)}
              onMouseLeave={() => {
                if (!hasSub) setHoverId(null);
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
                    setHoverId(isActive ? null : entry.id);
                  } else {
                    onLaunch(entry);
                  }
                }}
              >
                <Win98Icon name={entry.icon} size={16} />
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
  const vfsVersion = useOSStore((s) => s.vfsVersion);

  const [hoverRootId, setHoverRootId] = useState<string | null>(null);

  useEffect(() => {
    if (!startMenuOpen) setHoverRootId(null);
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
            { id: 'explorer', label: 'Windows Explorer', icon: 'explorer', appId: 'explorer', params: { path: 'C:\\' } },
            {
              id: 'entertainment',
              label: 'Entertainment',
              icon: 'folder',
              submenu: [
                { id: 'wmp', label: 'Media Player', icon: 'media-player', appId: 'media-player' },
                { id: 'soundrec', label: 'Sound Recorder', icon: 'sound-recorder', appId: 'sound-recorder' },
                { id: 'volctl', label: 'Volume Control', icon: 'volume', appId: 'volume-control' },
              ],
            },
          ],
        },
        {
          id: 'games',
          label: 'Games',
          icon: 'folder',
          submenu: [
            { id: 'minesweeper', label: 'Minesweeper', icon: 'minesweeper', appId: 'minesweeper' },
            { id: 'solitaire', label: 'Solitaire', icon: 'solitaire', appId: 'solitaire' },
            { id: 'freecell', label: 'FreeCell', icon: 'freecell', appId: 'freecell' },
            { id: 'hearts', label: 'Hearts', icon: 'hearts', appId: 'hearts' },
            { id: 'pinball', label: '3D Pinball', icon: 'pinball', appId: 'pinball' },
          ],
        },
        { id: 'ie', label: 'Internet Explorer', icon: 'ie', appId: 'ie' },
        { id: 'outlook', label: 'Outlook Express', icon: 'outlook', appId: 'outlook' },
        { id: 'ai-robot', label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant' },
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
      label: `Log Off ${useOSStore.getState().preferences.userName || 'User'}...`,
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

  return (
    <div
      className="fixed left-0 z-[9800] win98-menu flex"
      style={taskbarPosition === 'top' ? { top: 28 } : { bottom: 28 }}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Classic 21px Vertical Sidebar Banner */}
      <div className="win98-start-banner w-[21px] px-[2px] py-[6px] flex items-center justify-start text-white font-bold select-none shrink-0">
        <span
          className="text-[16px] leading-none tracking-[-0.02em]"
          style={{ fontFamily: 'Arial, Tahoma, sans-serif' }}
        >
          Windows<span className="font-normal text-[#c0c0c0] ml-[1px]">98</span>
        </span>
      </div>

      {/* Menu Items */}
      <div className="flex flex-col min-w-[168px] py-[1px]" role="menu">
        {rootEntries.map((entry, idx) => {
          const hasSub = entry.submenu && entry.submenu.length > 0;
          const isActive = hoverRootId === entry.id;
          return (
            <React.Fragment key={entry.id}>
              <div
                className="relative"
                onMouseEnter={() => setHoverRootId(entry.id)}
              >
                <button
                  type="button"
                  role="menuitem"
                  className={`win98-menu-item w-full flex items-center gap-[8px] px-[7px] py-[5px] text-left whitespace-nowrap ${
                    isActive ? 'win98-menu-item-active' : ''
                  }`}
                  onClick={() => {
                    if (hasSub) {
                      setHoverRootId(isActive ? null : entry.id);
                    } else {
                      handleLaunch(entry);
                    }
                  }}
                >
                  <Win98Icon name={entry.icon} size={24} />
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

                {hasSub && isActive && (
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
