import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../../components/icons/Win98Icons';

const TOPICS = [
  {
    id: 'start',
    title: 'Getting Started',
    content: `Welcome to Windows 98 Web Edition!\n\nThis simulator recreates the classic Windows 98 desktop inside your browser.\n\n• Single-click icons to select them.\n• Double-click icons (or double-tap on touch screens) to launch programs.\n• Drag across empty desktop space to select multiple icons.\n• Right-click the desktop, icons, taskbar, or Explorer files for classic context menus.`,
  },
  {
    id: 'shortcuts',
    title: 'Keyboard Shortcuts',
    content: `Useful Windows 98 Web Edition Shortcuts:\n\n• Alt+Tab — Cycle between open windows\n• Escape — Close open Start menu or context menus\n• Ctrl+S — Save document in Notepad\n• Ctrl+F — Find & Replace in Notepad\n• Up/Down Arrows — Browse command history in MS-DOS Prompt\n• Z / / or Left/Right Arrows — Flippers in 3D Pinball\n• Space / Down Arrow — Launch ball in 3D Pinball`,
  },
  {
    id: 'storage',
    title: 'Virtual Filesystem & Storage',
    content: `All folders and files inside C:\\ are saved locally in your browser using IndexedDB.\n\nYour wallpaper, color scheme, taskbar position, sound preferences, and desktop icon positions are saved in localStorage.\n\nFiles deleted in Explorer move to the Recycle Bin and can be restored or permanently removed at any time.`,
  },
  {
    id: 'games',
    title: 'Classic Games',
    content: `Included Games:\n\n• Minesweeper — Beginner, Intermediate, Expert, Custom board, first-click safe.\n• Solitaire — Classic Klondike with drag/drop, click-to-move, double-click auto-foundation, Undo.\n• FreeCell — 4 free cells, 4 foundations, 8 columns, undo, win detection.\n• Hearts — 4-player Hearts with passing phase, 3 AI opponents, Queen of Spades scoring.\n• 3D Pinball — Canvas pinball table with bumpers, flippers, plunger, and 3 balls.`,
  },
];

export const HelpApp: React.FC<{ win: WindowInstance }> = () => {
  const [topicId, setTopicId] = useState('start');
  const active = TOPICS.find((t) => t.id === topicId) ?? TOPICS[0];

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <div className="flex-1 flex gap-[2px] p-[2px] min-h-0">
        <div className="win98-sunken bg-white w-[190px] shrink-0 overflow-auto p-1">
          <div className="font-bold text-[11px] px-1 py-1 border-b border-[#c0c0c0] mb-1">Contents</div>
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopicId(t.id)}
              className={`w-full flex items-center gap-1.5 px-1.5 py-1 text-left ${
                t.id === topicId ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
              }`}
            >
              <Win98Icon name="help" size={14} />
              <span className="truncate">{t.title}</span>
            </button>
          ))}
        </div>
        <div className="win98-sunken flex-1 bg-white overflow-auto p-4">
          <h2 className="text-[16px] font-bold text-[#000080] border-b border-[#c0c0c0] pb-1 mb-3">
            {active.title}
          </h2>
          <p className="text-[12px] leading-relaxed whitespace-pre-wrap">{active.content}</p>
        </div>
      </div>
    </div>
  );
};

export default HelpApp;
