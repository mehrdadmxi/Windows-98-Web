import React, { useState } from 'react';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';

export const WelcomeScreen: React.FC = () => {
  const showWelcome = useOSStore((s) => s.showWelcome);
  const setShowWelcome = useOSStore((s) => s.setShowWelcome);
  const openApp = useOSStore((s) => s.openApp);
  const preferences = useOSStore((s) => s.preferences);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const displayName = preferences.userName || 'User';
  const defaultTip = `Welcome, ${displayName}! Your personal Windows desktop, files, settings, AI chats, and game records are ready.`;
  const [hoveredTip, setHoveredTip] = useState<string | null>(null);
  const tip = hoveredTip ?? defaultTip;

  if (!showWelcome) return null;

  const items = [
    {
      label: 'Explore My Computer',
      desc: 'Browse your virtual C:\\ drive, documents, pictures, and music stored right in your browser.',
      action: () => {
        openApp('my-computer');
        setShowWelcome(false);
      },
    },
    {
      label: 'Customize Display & Wallpaper',
      desc: 'Switch between classic Teal, Meadow Bliss, Clouds, Deep Space, and authentic Windows 98 color schemes.',
      action: () => {
        openApp('control-panel', { controlPanelPage: 'display' });
        setShowWelcome(false);
      },
    },
    {
      label: 'Play Classic Games',
      desc: 'Jump straight into Minesweeper, Solitaire, FreeCell, Hearts, or 3D Pinball.',
      action: () => {
        openApp('minesweeper');
        setShowWelcome(false);
      },
    },
    {
      label: 'Open MS-DOS Prompt',
      desc: 'Run classic commands like dir, cd, tree, mkdir, type, and more against the virtual filesystem.',
      action: () => {
        openApp('cmd');
        setShowWelcome(false);
      },
    },
    {
      label: 'Manage User Profiles',
      desc: 'Create new Windows accounts with passwords, switch users, or review saved game records.',
      action: () => {
        openApp('control-panel', { controlPanelPage: 'users' });
        setShowWelcome(false);
      },
    },
    {
      label: 'Read Help & Shortcuts',
      desc: 'Learn keyboard shortcuts, window management tricks, and how to save files locally.',
      action: () => {
        openApp('help');
        setShowWelcome(false);
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/25 p-3">
      <div className="win98-window w-full max-w-[490px]">
        <div className="win98-titlebar-active h-[20px] px-1 flex items-center justify-between font-bold">
          <div className="flex items-center gap-1.5">
            <Win98Icon name="windows-flag" size={14} />
            <span>Welcome to Windows 98</span>
          </div>
          <button
            type="button"
            className="win98-btn w-[16px] h-[14px] flex items-center justify-center font-bold text-[10px] leading-none"
            onClick={() => setShowWelcome(false)}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="bg-white text-black grid grid-cols-1 sm:grid-cols-[175px_1fr] min-h-[245px] max-h-[75dvh] overflow-y-auto">
          <div className="bg-[#f0f4fa] border-r border-[#c0c0c0] p-3 flex flex-col">
            <div className="mb-3 bg-white border border-[#d0d6e0] p-1.5">
              <img
                src="/assets/aistudio/Windows_2000_logo_with_wordmark_31dcf322.png"
                alt="Microsoft Windows 2000"
                className="w-full h-auto object-contain select-none"
                draggable={false}
              />
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#808080] mb-1">Contents</div>
            <div className="flex flex-col gap-1">
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="text-left px-1.5 py-1 text-[11px] hover:bg-[#000080] hover:text-white transition-colors"
                  onMouseEnter={() => setHoveredTip(item.desc)}
                  onMouseLeave={() => setHoveredTip(null)}
                  onClick={item.action}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="p-4 flex flex-col justify-between bg-gradient-to-br from-white to-[#dceaf7]">
            <div>
              <h2 className="text-[18px] font-bold text-[#000080] mb-2" dir="auto">
                Welcome, {displayName}
              </h2>
              <p className="text-[12px] leading-relaxed text-[#222]" dir="auto">{tip}</p>
            </div>
            <div className="text-[10px] text-[#555] pt-4 border-t border-[#c0c0c0]">
              Files and preferences are persisted locally in your browser using IndexedDB and localStorage.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-2 py-2 bg-[var(--win-face)]">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="win98-checkbox"
              checked={preferences.showWelcomeOnStart}
              onChange={(e) => updatePreferences({ showWelcomeOnStart: e.target.checked })}
            />
            <span>Show this screen each time Windows 98 starts</span>
          </label>
          <button
            type="button"
            className="win98-btn px-4 py-1 min-w-[70px]"
            onClick={() => setShowWelcome(false)}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
