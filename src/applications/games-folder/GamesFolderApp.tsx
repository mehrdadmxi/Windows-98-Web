import React from 'react';
import { AppId, IconName, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';

const NATIVE_GAMES: Array<{ id: AppId; name: string; icon: IconName; desc: string }> = [
  { id: 'minesweeper', name: 'Minesweeper', icon: 'minesweeper', desc: 'Classic grid puzzle with chord-click & best times.' },
  { id: 'solitaire', name: 'Solitaire', icon: 'solitaire', desc: 'Classic Klondike card game.' },
  { id: 'spider-solitaire', name: 'Spider Solitaire', icon: 'spider', desc: '1, 2, or 4-suit Spider Solitaire with Undo.' },
  { id: 'freecell', name: 'FreeCell', icon: 'freecell', desc: 'Strategic card puzzle with numbered deals.' },
  { id: 'hearts', name: 'Hearts', icon: 'hearts', desc: '4-player trick-taking card game.' },
  { id: 'pinball', name: '3D Pinball', icon: 'pinball', desc: 'Space Cadet pinball flippers & targets.' },
  { id: 'tetris', name: 'Tetris 98', icon: 'tetris', desc: 'Falling blocks with ghost piece & levels.' },
  { id: 'snake', name: 'Retro Snake 98', icon: 'snake', desc: 'Classic snake arcade with Wrap Walls mode.' },
];

const CLASSIC_WEB_PORTS = [
  { name: 'DOOM (1993)', desc: 'Classic FPS via DOS.Zone Web', url: 'https://dos.zone/doom-dec-1993/' },
  { name: 'Quake', desc: 'Classic 3D shooter via DOS.Zone', url: 'https://dos.zone/quake-shareware/' },
  { name: 'Prince of Persia', desc: 'DOS platformer via Internet Archive', url: 'https://archive.org/details/msdos_Prince_of_Persia_1990' },
  { name: 'SimCity 2000', desc: 'City builder via Internet Archive', url: 'https://archive.org/details/msdos_SimCity_2000_1993' },
  { name: 'Commander Keen', desc: 'Retro platformer via Internet Archive', url: 'https://archive.org/details/msdos_Commander_Keen_1_-_Marooned_on_Mars_1990' },
  { name: 'Diablo (Shareware)', desc: 'Classic ARPG via DOS.Zone', url: 'https://dos.zone/diablo-1996/' },
];

export const GamesFolderApp: React.FC<{ win: WindowInstance }> = () => {
  const openApp = useOSStore((s) => s.openApp);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const setScreenSaverActive = useOSStore((s) => s.setScreenSaverActive);
  const sheepEnabled = useOSStore((s) => Boolean(s.preferences.desktopSheepEnabled));

  const previewSaver = (saver: 'pipes' | 'flowerbox') => {
    updatePreferences({ screenSaver: saver });
    setScreenSaverActive(true);
  };

  return (
    <div className="flex-1 flex flex-col bg-white text-black min-h-0">
      {/* Explorer-style Address Header */}
      <div className="bg-[var(--win-face)] border-b border-[var(--win-shadow)] px-2 py-1 flex items-center gap-2 text-[11px] shrink-0">
        <span className="text-[#444]">Address</span>
        <div className="win98-sunken bg-white flex-1 px-2 py-[2px] flex items-center gap-1.5">
          <Win98Icon name="games-folder" size={14} />
          <span>Desktop\Games</span>
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Classic Explorer Left Webview Banner */}
        <div className="hidden sm:flex flex-col w-[188px] shrink-0 bg-gradient-to-b from-[#eaf2ff] via-white to-[#f8fafc] border-r border-[#d4d4d4] p-4 gap-3">
          <Win98Icon name="games-folder" size={40} />
          <div>
            <div className="text-[19px] font-bold leading-tight text-[#0f172a]">Games</div>
            <div className="h-[3px] mt-1.5 bg-gradient-to-r from-[#ff4d4f] via-[#facc15] to-[#3b82f6]" />
          </div>
          <p className="text-[11px] text-[#334155] leading-relaxed">
            Double-click or click any game to launch instantly. High scores are saved automatically.
          </p>

          <div className="pt-2 border-t border-[#cbd5e1] space-y-1.5 text-[11px]">
            <div className="font-bold text-[#000080]">Desktop Toys</div>
            <button
              type="button"
              onClick={() => updatePreferences({ desktopSheepEnabled: !sheepEnabled })}
              className="w-full win98-btn px-2 py-1 text-left flex items-center gap-1.5"
            >
              <Win98Icon name="sheep" size={16} />
              <span className="truncate">{sheepEnabled ? 'Hide Sheep Pet' : 'Show Sheep Pet'}</span>
            </button>
            <button
              type="button"
              onClick={() => previewSaver('pipes')}
              className="w-full win98-btn px-2 py-1 text-left"
            >
              3D Pipes Preview
            </button>
            <button
              type="button"
              onClick={() => previewSaver('flowerbox')}
              className="w-full win98-btn px-2 py-1 text-left"
            >
              3D Flower Box Preview
            </button>
            <button
              type="button"
              onClick={() => openApp('buggy-program')}
              className="w-full win98-btn px-2 py-1 text-left flex items-center gap-1.5 text-[#991b1b]"
            >
              <Win98Icon name="msg-error" size={14} />
              <span>buggyprogram.exe</span>
            </button>
          </div>
        </div>

        {/* Main Games Grid */}
        <div className="flex-1 overflow-auto p-4 space-y-5">
          <section>
            <div className="text-[12px] font-bold text-[#000080] border-b border-[#d0d7de] pb-1 mb-3">
              Built-in Playable Games ({NATIVE_GAMES.length})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {NATIVE_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openApp(g.id)}
                  title={g.desc}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-[4px] border border-transparent hover:bg-[#e6f0ff] hover:border-[#93c5fd] text-center cursor-default transition-colors"
                >
                  <Win98Icon name={g.icon} size={36} />
                  <span className="text-[11.5px] font-medium leading-tight">{g.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="text-[12px] font-bold text-[#800000] border-b border-[#d0d7de] pb-1 mb-2">
              Classic DOS Web Ports (External)
            </div>
            <p className="text-[10.5px] text-[#555] mb-3">
              Open legendary 90s PC classics directly in a new browser tab via public web archives.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CLASSIC_WEB_PORTS.map((port) => (
                <a
                  key={port.url}
                  href={port.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="win98-raised bg-[#f8fafc] hover:bg-[#eef4ff] px-3 py-2 flex items-center justify-between gap-2 no-underline text-black"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[11.5px] text-[#000080] truncate">{port.name}</div>
                    <div className="text-[10px] text-[#475569] truncate">{port.desc}</div>
                  </div>
                  <span className="text-[11px] font-bold text-[#0000ee] shrink-0">Play ↗</span>
                </a>
              ))}
            </div>
          </section>

          {/* Mobile Toys Row */}
          <section className="sm:hidden border-t border-[#d0d7de] pt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updatePreferences({ desktopSheepEnabled: !sheepEnabled })}
              className="win98-btn px-2.5 py-1 text-[11px]"
            >
              {sheepEnabled ? 'Hide Sheep' : 'Show Sheep'}
            </button>
            <button type="button" onClick={() => previewSaver('pipes')} className="win98-btn px-2.5 py-1 text-[11px]">
              3D Pipes
            </button>
            <button type="button" onClick={() => previewSaver('flowerbox')} className="win98-btn px-2.5 py-1 text-[11px]">
              3D Flower Box
            </button>
            <button type="button" onClick={() => openApp('buggy-program')} className="win98-btn px-2.5 py-1 text-[11px] text-[#991b1b]">
              buggyprogram.exe
            </button>
          </section>
        </div>
      </div>

      <div className="bg-[var(--win-face)] border-t border-[var(--win-shadow)] px-2 py-0.5 text-[10.5px] flex justify-between shrink-0">
        <span>{NATIVE_GAMES.length + CLASSIC_WEB_PORTS.length} object(s)</span>
        <span>Games Arcade</span>
      </div>
    </div>
  );
};

export default GamesFolderApp;
