import React, { useEffect, useState } from 'react';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { TaskbarButton } from './TaskbarButton';
import { soundEngine } from '../../utils/sounds';
import { navigateToPath } from '../../config/legal';

export const Taskbar: React.FC = () => {
  const windows = useOSStore((s) => s.windows);
  const activeWindowId = useOSStore((s) => s.activeWindowId);
  const startMenuOpen = useOSStore((s) => s.startMenuOpen);
  const volumePopupOpen = useOSStore((s) => s.volumePopupOpen);
  const preferences = useOSStore((s) => s.preferences);
  const setStartMenuOpen = useOSStore((s) => s.setStartMenuOpen);
  const setVolumePopupOpen = useOSStore((s) => s.setVolumePopupOpen);
  const toggleMinimizeMaximizeTaskbar = useOSStore((s) => s.toggleMinimizeMaximizeTaskbar);
  const minimizeAllWindows = useOSStore((s) => s.minimizeAllWindows);
  const cascadeWindows = useOSStore((s) => s.cascadeWindows);
  const tileWindows = useOSStore((s) => s.tileWindows);
  const closeWindow = useOSStore((s) => s.closeWindow);
  const maximizeWindow = useOSStore((s) => s.maximizeWindow);
  const minimizeWindow = useOSStore((s) => s.minimizeWindow);
  const openApp = useOSStore((s) => s.openApp);
  const showContextMenu = useOSStore((s) => s.showContextMenu);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const setScreenSaverActive = useOSStore((s) => s.setScreenSaverActive);

  const [now, setNow] = useState(new Date(Date.now() + preferences.dateOffsetMs));
  const [hovered, setHovered] = useState(false);

  const autoHide = preferences.taskbarAutoHide && !startMenuOpen && !volumePopupOpen;
  const hiddenNow = autoHide && !hovered;

  useEffect(() => {
    const tick = () => setNow(new Date(Date.now() + preferences.dateOffsetMs));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [preferences.dateOffsetMs]);

  const timeString = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const dateTooltip = now.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const isTop = preferences.taskbarPosition === 'top';
  const edition = preferences.windowsEdition;
  const tbHeight =
    edition === 'win11' ? 48 : edition === 'win7' || edition === 'win10' ? 40 : 28;
  const isDarkBar = edition === 'win7' || edition === 'win10';
  const dateShort = now.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });

  const handleTaskbarContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (e.target !== e.currentTarget) return;
    showContextMenu(e.clientX, e.clientY, [
      { label: 'Cascade Windows', onClick: cascadeWindows },
      { label: 'Tile Windows Horizontally', onClick: () => tileWindows('horizontal') },
      { label: 'Tile Windows Vertically', onClick: () => tileWindows('vertical') },
      { label: 'Minimize All Windows', onClick: minimizeAllWindows },
      { separator: true },
      {
        label: 'Task Manager',
        icon: 'task-manager',
        onClick: () => openApp('task-manager'),
      },
      {
        label: preferences.desktopSheepEnabled ? 'Hide Desktop Sheep' : 'Show Desktop Sheep',
        icon: 'sheep',
        checked: Boolean(preferences.desktopSheepEnabled),
        onClick: () => updatePreferences({ desktopSheepEnabled: !preferences.desktopSheepEnabled }),
      },
      { separator: true },
      {
        label: 'Windows Edition & Themes...',
        icon: 'display',
        onClick: () => openApp('control-panel', { controlPanelPage: 'edition' }),
      },
      {
        label: 'Auto-hide Taskbar',
        checked: preferences.taskbarAutoHide,
        onClick: () => updatePreferences({ taskbarAutoHide: !preferences.taskbarAutoHide }),
      },
      {
        label: isTop ? 'Move Taskbar to Bottom' : 'Move Taskbar to Top',
        onClick: () => updatePreferences({ taskbarPosition: isTop ? 'bottom' : 'top' }),
      },
      {
        label: 'Properties',
        icon: 'taskbar-props',
        onClick: () => openApp('control-panel', { controlPanelPage: 'taskbar' }),
      },
    ]);
  };

  const renderTray = () => {
    const linkColor = isDarkBar
      ? 'text-[#bae6fd] hover:text-white'
      : edition === 'win11'
        ? 'text-[#0067c0] hover:text-[#004578]'
        : 'text-[#000080] hover:text-[#cc0000]';
    const sepColor = isDarkBar ? 'text-white/40' : 'text-[#808080]';
    const iconBtnCls = isDarkBar
      ? 'flex items-center justify-center w-[24px] h-[26px] hover:bg-white/15 rounded-[3px] transition-colors'
      : edition === 'win11'
        ? 'flex items-center justify-center w-[28px] h-[32px] hover:bg-black/5 rounded-[4px] transition-colors'
        : 'flex items-center justify-center w-[16px] h-[16px]';

    return (
      <div className="flex items-center gap-1 shrink-0">
        <div className="hidden md:flex items-center gap-1.5 px-1.5 text-[10px] shrink-0">
          <a
            href="/privacy"
            onClick={(e) => navigateToPath('/privacy', e)}
            className={`${linkColor} underline whitespace-nowrap`}
            title="Privacy Policy"
          >
            Privacy
          </a>
          <span className={sepColor}>|</span>
          <a
            href="/terms"
            onClick={(e) => navigateToPath('/terms', e)}
            className={`${linkColor} underline whitespace-nowrap`}
            title="Terms of Service"
          >
            Terms
          </a>
        </div>

        <div
          className={
            edition === 'win98' || edition === 'win2000'
              ? 'win98-sunken-thin h-[22px] px-1.5 flex items-center gap-1.5 shrink-0 bg-[var(--win-face)]'
              : 'flex items-center gap-0.5 px-1 shrink-0'
          }
        >
          <button
            type="button"
            title={`Active Profile: ${preferences.userName || 'User'} (Click to switch or manage users)`}
            className={iconBtnCls}
            onClick={() => openApp('control-panel', { controlPanelPage: 'users' })}
          >
            <Win98Icon name="users" size={edition === 'win11' ? 16 : 13} />
          </button>
          <button
            type="button"
            title="Windows Edition & Themes"
            className={iconBtnCls}
            onClick={() => openApp('control-panel', { controlPanelPage: 'edition' })}
          >
            <Win98Icon name="display" size={edition === 'win11' ? 16 : 12} />
          </button>
          <button
            type="button"
            title={preferences.muted ? 'Volume: Muted' : `Volume: ${Math.round(preferences.masterVolume * 100)}%`}
            className={iconBtnCls}
            onClick={() => setVolumePopupOpen(!volumePopupOpen)}
            onDoubleClick={() => openApp('volume-control')}
          >
            <Win98Icon name={preferences.muted ? 'volume-mute' : 'volume'} size={edition === 'win11' ? 16 : 14} />
          </button>
          {preferences.taskbarShowClock && (
            <button
              type="button"
              title={dateTooltip}
              onDoubleClick={() => openApp('control-panel', { controlPanelPage: 'datetime' })}
              className={`tabular-nums whitespace-nowrap px-1.5 ${
                edition === 'win11'
                  ? 'flex flex-col items-end justify-center leading-[1.15] text-[10.5px] text-[#1a1a1a] hover:bg-black/5 rounded-[4px] py-1'
                  : edition === 'win10'
                    ? 'flex flex-col items-end justify-center leading-[1.15] text-[10.5px] text-white hover:bg-white/10 py-1'
                    : edition === 'win7'
                      ? 'flex flex-col items-center justify-center leading-[1.15] text-[10.5px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                      : 'text-[11px] px-0.5'
              }`}
            >
              <span>{timeString}</span>
              {(edition === 'win11' || edition === 'win10' || edition === 'win7') && (
                <span className="text-[10px] opacity-85">{dateShort}</span>
              )}
            </button>
          )}
          {edition === 'win7' && (
            <button
              type="button"
              title="Show desktop"
              onClick={minimizeAllWindows}
              className="w-[10px] h-[40px] ml-1 border-l border-white/35 bg-white/10 hover:bg-white/30 transition-colors"
            />
          )}
          {(edition === 'win10' || edition === 'win11') && (
            <button
              type="button"
              title="Show desktop"
              onClick={minimizeAllWindows}
              className={`w-[5px] ${edition === 'win11' ? 'h-[48px]' : 'h-[40px]'} ml-1 border-l ${
                edition === 'win11' ? 'border-black/15 hover:bg-black/10' : 'border-white/25 hover:bg-white/20'
              } transition-colors`}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {autoHide && (
        <div
          className={`fixed left-0 right-0 h-[6px] z-[8999] ${isTop ? 'top-0' : 'bottom-0'}`}
          onMouseEnter={() => setHovered(true)}
        />
      )}
      <div
        className={`fixed left-0 right-0 z-[9000] flex items-center select-none transition-transform duration-150 win98-taskbar ${
          isTop ? 'top-0' : 'bottom-0'
        } ${edition === 'win11' ? 'px-2 justify-between' : edition === 'win7' || edition === 'win10' ? 'px-1 gap-1' : 'gap-[2px] px-[2px]'}`}
        style={{
          height: tbHeight,
          transform: hiddenNow
            ? isTop
              ? `translateY(-${tbHeight - 3}px)`
              : `translateY(${tbHeight - 3}px)`
            : 'translateY(0)',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onContextMenu={handleTaskbarContextMenu}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {edition === 'win11' ? (
          <>
            {/* Left spacer to keep main taskbar items nicely centered */}
            <div className="hidden sm:flex items-center w-[160px] shrink-0">
              <button
                type="button"
                title="Change Windows Edition"
                onClick={() => openApp('control-panel', { controlPanelPage: 'edition' })}
                className="flex items-center gap-1.5 px-2 py-1 rounded-[4px] hover:bg-black/5 text-[11px] text-[#333]"
              >
                <Win98Icon name="display" size={16} />
                <span className="truncate">Win 11</span>
              </button>
            </div>

            {/* Centered Start + Quick Launch + Active Windows */}
            <div className="flex items-center justify-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setStartMenuOpen(!startMenuOpen)}
                title="Start"
                aria-label="Start"
                aria-expanded={startMenuOpen}
                className={`w-[38px] h-[38px] flex items-center justify-center rounded-[5px] shrink-0 transition-colors cursor-default ${
                  startMenuOpen ? 'bg-black/10' : 'hover:bg-white/70'
                }`}
              >
                <Win98Icon name="windows-flag" size={22} packOverride="win11" />
              </button>
              <button
                type="button"
                title="Explorer"
                onClick={() => openApp('explorer', { path: 'C:\\' })}
                className="hidden sm:flex w-[36px] h-[36px] items-center justify-center rounded-[4px] hover:bg-white/70 shrink-0 transition-colors"
              >
                <Win98Icon name="explorer" size={21} />
              </button>
              <button
                type="button"
                title="Browser"
                onClick={() => openApp('ie')}
                className="hidden sm:flex w-[36px] h-[36px] items-center justify-center rounded-[4px] hover:bg-white/70 shrink-0 transition-colors"
              >
                <Win98Icon name="ie" size={21} />
              </button>
              <button
                type="button"
                title="Settings"
                onClick={() => openApp('control-panel', { controlPanelPage: 'edition' })}
                className="hidden sm:flex w-[36px] h-[36px] items-center justify-center rounded-[4px] hover:bg-white/70 shrink-0 transition-colors"
              >
                <Win98Icon name="control-panel" size={20} />
              </button>
              {windows.map((win) => (
                <TaskbarButton
                  key={win.id}
                  win={win}
                  active={win.id === activeWindowId && win.state !== 'minimized'}
                  onClick={() => toggleMinimizeMaximizeTaskbar(win.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    showContextMenu(e.clientX, e.clientY, [
                      {
                        label: win.state === 'minimized' ? 'Restore' : 'Minimize',
                        onClick: () =>
                          win.state === 'minimized'
                            ? toggleMinimizeMaximizeTaskbar(win.id)
                            : minimizeWindow(win.id),
                      },
                      ...(win.maximizable
                        ? [
                            {
                              label: win.state === 'maximized' ? 'Restore Size' : 'Maximize',
                              onClick: () => maximizeWindow(win.id),
                            },
                          ]
                        : []),
                      { separator: true },
                      {
                        label: 'Close',
                        bold: true,
                        shortcut: 'Alt+F4',
                        onClick: () => closeWindow(win.id),
                      },
                    ]);
                  }}
                />
              ))}
            </div>

            {renderTray()}
          </>
        ) : (
          <>
            {/* Start Button */}
            {edition === 'win7' ? (
              <button
                type="button"
                onClick={() => setStartMenuOpen(!startMenuOpen)}
                title="Start"
                aria-label="Start"
                aria-expanded={startMenuOpen}
                className="win7-start-orb flex items-center justify-center shrink-0 mr-1 -my-1 cursor-default"
                style={{ zIndex: 9010 }}
              >
                <Win98Icon name="windows-flag" size={24} packOverride="win7" />
              </button>
            ) : edition === 'win10' ? (
              <button
                type="button"
                onClick={() => setStartMenuOpen(!startMenuOpen)}
                title="Start"
                aria-label="Start"
                aria-expanded={startMenuOpen}
                className={`w-[44px] h-[40px] flex items-center justify-center shrink-0 transition-colors cursor-default ${
                  startMenuOpen ? 'bg-white/20' : 'hover:bg-white/12'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="#ffffff" aria-hidden="true">
                  <polygon points="1,3 7.2,2.1 7.2,7.5 1,7.5" />
                  <polygon points="8.2,1.9 15,1 15,7.5 8.2,7.5" />
                  <polygon points="1,8.5 7.2,8.5 7.2,13.9 1,13" />
                  <polygon points="8.2,8.5 15,8.5 15,15 8.2,14.1" />
                </svg>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStartMenuOpen(!startMenuOpen)}
                  aria-label="Start"
                  aria-expanded={startMenuOpen}
                  className={`h-[24px] sm:h-[22px] px-[7px] sm:px-[5px] flex items-center gap-[4px] font-bold shrink-0 ${
                    startMenuOpen ? 'win98-btn-pressed' : 'win98-btn'
                  }`}
                >
                  <span className={`flex items-center gap-[4px] ${startMenuOpen ? 'outline-1 outline-dotted outline-black outline-offset-1' : ''}`}>
                    <Win98Icon name="windows-flag" size={16} />
                    <span className="text-[11px] leading-none">Start</span>
                  </span>
                </button>
                <div className="win98-vr h-[22px] ml-[2px] mr-[1px] shrink-0" />
                <div className="win98-rebar-grip mr-[1px]" />
              </>
            )}

            {/* Quick Launch Toolbar */}
            <div className="hidden sm:flex items-center gap-[2px] shrink-0 px-[1px]">
              {edition !== 'win7' && edition !== 'win10' && (
                <button
                  type="button"
                  title="Show Desktop"
                  className="win98-flat-btn w-[22px] h-[22px] flex items-center justify-center p-0"
                  onClick={minimizeAllWindows}
                >
                  {preferences.iconPack === 'win98' ? (
                    <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
                      <rect x="1" y="4" width="13" height="10" fill="#008080" stroke="#000" strokeWidth="1" />
                      <rect x="2" y="5" width="11" height="8" fill="#00a8a8" />
                      <rect x="3" y="6" width="8" height="6" fill="#000080" />
                      <rect x="4" y="7" width="6" height="4" fill="#ffffff" />
                      <path d="M10 1 L13 4 L7 10 L5 11 L6 9 Z" fill="#ffd700" stroke="#000" strokeWidth="1" />
                      <rect x="11" y="2" width="2" height="2" fill="#ff6688" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="geometricPrecision" aria-hidden="true">
                      <polygon points="1,5 12,3.5 15,12.5 3.5,14.5" fill="#3a6ea5" stroke="#1e3a5f" strokeWidth="0.9" />
                      <polygon points="2.5,6.2 11.2,5 13.5,11.6 4.5,13.2" fill="#5da4e0" />
                      <polygon points="3.8,7 10.4,6 11.8,10.6 5.2,11.7" fill="#fdfeff" stroke="#1e3a5f" strokeWidth="0.5" />
                      <line x1="5.5" y1="8.2" x2="9.6" y2="7.6" stroke="#64748b" strokeWidth="0.7" />
                      <line x1="6" y1="9.8" x2="9.8" y2="9.2" stroke="#64748b" strokeWidth="0.7" />
                      <path d="M11.5 1.2 L13.8,3.5 L8.2 9.2 L5.8 9.8 L6.5 7.4 Z" fill="#facc15" stroke="#713f12" strokeWidth="0.7" strokeLinejoin="round" />
                      <polygon points="11.5,1.2 13.8,3.5 12.6,4.7 10.3,2.4" fill="#f472b6" />
                    </svg>
                  )}
                </button>
              )}
              <button
                type="button"
                title="Launch Internet Explorer"
                className={
                  isDarkBar
                    ? 'w-[34px] h-[34px] flex items-center justify-center rounded-[3px] hover:bg-white/15 transition-colors'
                    : 'win98-flat-btn w-[22px] h-[22px] flex items-center justify-center p-0'
                }
                onClick={() => openApp('ie')}
              >
                <Win98Icon name="ie" size={isDarkBar ? 20 : 16} />
              </button>
              <button
                type="button"
                title="Open Windows Explorer"
                className={
                  isDarkBar
                    ? 'w-[34px] h-[34px] flex items-center justify-center rounded-[3px] hover:bg-white/15 transition-colors'
                    : 'win98-flat-btn w-[22px] h-[22px] flex items-center justify-center p-0'
                }
                onClick={() => openApp('explorer', { path: 'C:\\' })}
              >
                <Win98Icon name="explorer" size={isDarkBar ? 20 : 16} />
              </button>
              {edition !== 'win7' && edition !== 'win10' && (
                <button
                  type="button"
                  title="Launch Outlook Express"
                  className="win98-flat-btn w-[22px] h-[22px] flex items-center justify-center p-0"
                  onClick={() => openApp('outlook')}
                >
                  <Win98Icon name="outlook" size={16} />
                </button>
              )}
            </div>

            {!isDarkBar && (
              <>
                <div className="hidden sm:block win98-vr h-[22px] ml-[1px] mr-[1px] shrink-0" />
                <div className="hidden sm:block win98-rebar-grip mr-[2px]" />
              </>
            )}

            {/* Window Buttons */}
            <div className="flex-1 flex items-center gap-[3px] min-w-0 overflow-x-auto no-scrollbar">
              {windows.map((win) => (
                <TaskbarButton
                  key={win.id}
                  win={win}
                  active={win.id === activeWindowId && win.state !== 'minimized'}
                  onClick={() => toggleMinimizeMaximizeTaskbar(win.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    showContextMenu(e.clientX, e.clientY, [
                      {
                        label: win.state === 'minimized' ? 'Restore' : 'Minimize',
                        onClick: () =>
                          win.state === 'minimized'
                            ? toggleMinimizeMaximizeTaskbar(win.id)
                            : minimizeWindow(win.id),
                      },
                      ...(win.maximizable
                        ? [
                            {
                              label: win.state === 'maximized' ? 'Restore Size' : 'Maximize',
                              onClick: () => maximizeWindow(win.id),
                            },
                          ]
                        : []),
                      { separator: true },
                      {
                        label: 'Close',
                        bold: true,
                        shortcut: 'Alt+F4',
                        onClick: () => closeWindow(win.id),
                      },
                    ]);
                  }}
                />
              ))}
            </div>

            {renderTray()}
          </>
        )}
      </div>

      {/* Volume Tray Popup */}
      {volumePopupOpen && (
        <div
          className="fixed right-2 z-[9600] win98-window p-2 w-[92px] flex flex-col items-center gap-1.5"
          style={isTop ? { top: tbHeight + 2 } : { bottom: tbHeight + 2 }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="text-[11px] font-bold">Volume</div>
          <div className="h-[100px] flex items-center justify-center">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={preferences.muted ? 0 : preferences.masterVolume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updatePreferences({ masterVolume: v, muted: v === 0 });
                soundEngine.play('click');
              }}
              className="win98-slider w-[88px]"
              style={{ transform: 'rotate(-90deg)' }}
            />
          </div>
          <label className="flex items-center gap-1 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              className="win98-checkbox"
              checked={preferences.muted}
              onChange={(e) => updatePreferences({ muted: e.target.checked })}
            />
            Mute
          </label>
          <button
            type="button"
            className="win98-btn w-full py-0.5 text-[10px]"
            onClick={() => {
              setVolumePopupOpen(false);
              openApp('volume-control');
            }}
          >
            Mixer...
          </button>
        </div>
      )}
    </>
  );
};
