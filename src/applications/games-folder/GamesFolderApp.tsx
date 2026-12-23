import React, { useEffect, useMemo, useState } from 'react';
import { AppId, IconName, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import {
  ONLINE_WEB_GAME_CATEGORIES,
  ONLINE_WEB_GAMES,
  OnlineWebGame,
  OnlineWebGameCategory,
} from '../../games/online/onlineWebGames';
import {
  InstalledWebApp,
  WEB_APPS_CHANGED_EVENT,
  installWebApp,
  isSafeHttpUrl,
  loadInstalledWebApps,
  preconnectOrigin,
} from '../../utils/webApps';

const preloadedGameModules = new Set<string>();

function preloadGameChunk(id: AppId | 'web-app'): void {
  if (preloadedGameModules.has(id)) return;
  preloadedGameModules.add(id);
  switch (id) {
    case 'minesweeper':
      void import('../../games/minesweeper/MinesweeperApp');
      break;
    case 'solitaire':
      void import('../../games/solitaire/SolitaireApp');
      break;
    case 'spider-solitaire':
      void import('../../games/spider/SpiderSolitaireApp');
      break;
    case 'freecell':
      void import('../../games/freecell/FreeCellApp');
      break;
    case 'hearts':
      void import('../../games/hearts/HeartsApp');
      break;
    case 'pinball':
      void import('../../games/pinball/PinballApp');
      break;
    case 'tetris':
      void import('../../games/tetris/TetrisApp');
      break;
    case 'snake':
      void import('../../games/snake/SnakeApp');
      break;
    case 'online-arcade':
      void import('../../games/online/OnlineArcadeApp');
      break;
    case 'web-app':
      void import('../browser/InstalledWebAppWindow');
      break;
    default:
      break;
  }
}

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

const GameFavicon: React.FC<{ src: string; size?: number }> = ({ src, size = 28 }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (failed || !isSafeHttpUrl(src)) {
    return <Win98Icon name="online-arcade" size={size} />;
  }
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="object-contain rounded-[4px] bg-white p-[2px] border border-black/15 shrink-0"
      style={{ width: size, height: size }}
    />
  );
};

export const GamesFolderApp: React.FC<{ win: WindowInstance }> = () => {
  const openApp = useOSStore((s) => s.openApp);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const setScreenSaverActive = useOSStore((s) => s.setScreenSaverActive);
  const sheepEnabled = useOSStore((s) => Boolean(s.preferences.desktopSheepEnabled));

  const [section, setSection] = useState<'all' | 'web'>('all');
  const [webCategory, setWebCategory] = useState<'All' | OnlineWebGameCategory>('All');
  const [search, setSearch] = useState('');
  const [installed, setInstalled] = useState<InstalledWebApp[]>(() => loadInstalledWebApps());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setInstalled(loadInstalledWebApps());
    window.addEventListener(WEB_APPS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(WEB_APPS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const installedUrls = useMemo(() => {
    return new Set(installed.map((w) => w.url.replace(/\/+$/, '').toLowerCase()));
  }, [installed]);

  const filteredWebGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ONLINE_WEB_GAMES.filter((g) => {
      if (webCategory !== 'All' && g.category !== webCategory) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        (g.badge || '').toLowerCase().includes(q)
      );
    });
  }, [webCategory, search]);

  const launchInWindow = (game: OnlineWebGame) => {
    preconnectOrigin(game.url);
    preloadGameChunk('web-app');
    openApp('web-app', {
      url: game.url,
      title: game.name,
      webAppIconUrl: game.iconUrl,
    });
  };

  const warmWebGame = (game: OnlineWebGame) => {
    preconnectOrigin(game.url);
    preloadGameChunk('web-app');
  };

  const installGame = (game: OnlineWebGame) => {
    installWebApp({
      name: game.name,
      url: game.url,
      iconUrl: game.iconUrl,
      openMode: 'window',
      description: game.description,
      pinnedToDesktop: false,
    });
    setNotice(`${game.name} added to Start Menu → Web Apps!`);
  };

  const previewSaver = (saver: 'pipes' | 'flowerbox') => {
    updatePreferences({ screenSaver: saver });
    setScreenSaverActive(true);
  };

  const renderWebGameCard = (g: OnlineWebGame) => {
    const key = g.url.replace(/\/+$/, '').toLowerCase();
    const isInst = installedUrls.has(key);
    return (
      <div
        key={g.id}
        onMouseEnter={() => warmWebGame(g)}
        className="win98-raised bg-[#f8fafc] hover:bg-[#eef4ff] p-2.5 flex flex-col justify-between gap-2 transition-colors"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <GameFavicon src={g.iconUrl} size={30} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-[11.5px] text-[#000080] truncate">{g.name}</span>
              {g.badge && (
                <span className="text-[9px] font-bold px-1.5 py-[1px] bg-[#dbeafe] text-[#1e3a8a] border border-[#93c5fd] shrink-0">
                  {g.badge}
                </span>
              )}
            </div>
            <div className="text-[10px] text-[#475569] leading-snug line-clamp-2 mt-0.5">
              {g.description}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-1 border-t border-[#e2e8f0]">
          <button
            type="button"
            onFocus={() => warmWebGame(g)}
            onClick={() => launchInWindow(g)}
            className="win98-btn flex-1 py-1 text-[10.5px] font-bold text-[#15803d] cursor-pointer"
          >
            ▶ Play Inside Window
          </button>
          <button
            type="button"
            onClick={() => (isInst ? launchInWindow(g) : installGame(g))}
            title={isInst ? 'Installed in Start Menu → Web Apps' : 'Install to Start Menu → Web Apps'}
            className="win98-btn px-2 py-1 text-[10px] cursor-pointer shrink-0"
          >
            {isInst ? '✓ Saved' : '+ Pin'}
          </button>
        </div>
      </div>
    );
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

      {notice && (
        <div className="bg-[#dcfce7] border-b border-[#16a34a] text-[#14532d] px-3 py-1 text-[11px] shrink-0">
          {notice}
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Classic Explorer Left Webview Banner */}
        <div className="hidden sm:flex flex-col w-[188px] shrink-0 bg-gradient-to-b from-[#eaf2ff] via-white to-[#f8fafc] border-r border-[#d4d4d4] p-4 gap-3 overflow-auto">
          <Win98Icon name="games-folder" size={40} />
          <div>
            <div className="text-[19px] font-bold leading-tight text-[#0f172a]">Games</div>
            <div className="h-[3px] mt-1.5 bg-gradient-to-r from-[#ff4d4f] via-[#facc15] to-[#3b82f6]" />
          </div>
          <p className="text-[11px] text-[#334155] leading-relaxed">
            Play built-in classics, real-time multiplayer rooms, or 40+ online web games directly inside Windows.
          </p>

          <div className="space-y-1 text-[11px]">
            <button
              type="button"
              onClick={() => setSection('all')}
              className={`w-full px-2 py-1 text-left cursor-pointer ${
                section === 'all' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
              }`}
            >
              All Games Hub
            </button>
            <button
              type="button"
              onClick={() => setSection('web')}
              className={`w-full px-2 py-1 text-left cursor-pointer ${
                section === 'web' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
              }`}
            >
              Web Games ({ONLINE_WEB_GAMES.length})
            </button>
            <button
              type="button"
              onMouseEnter={() => preloadGameChunk('online-arcade')}
              onFocus={() => preloadGameChunk('online-arcade')}
              onClick={() => openApp('online-arcade')}
              className="w-full win98-btn px-2 py-1 text-left font-bold text-[#000080] flex items-center gap-1.5 cursor-pointer"
            >
              <Win98Icon name="online-arcade" size={14} />
              <span className="truncate">Multiplayer Rooms</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#cbd5e1] space-y-1.5 text-[11px]">
            <div className="font-bold text-[#000080]">Desktop Toys</div>
            <button
              type="button"
              onClick={() => updatePreferences({ desktopSheepEnabled: !sheepEnabled })}
              className="w-full win98-btn px-2 py-1 text-left flex items-center gap-1.5 cursor-pointer"
            >
              <Win98Icon name="sheep" size={16} />
              <span className="truncate">{sheepEnabled ? 'Hide Sheep Pet' : 'Show Sheep Pet'}</span>
            </button>
            <button
              type="button"
              onClick={() => previewSaver('pipes')}
              className="w-full win98-btn px-2 py-1 text-left cursor-pointer"
            >
              3D Pipes Preview
            </button>
            <button
              type="button"
              onClick={() => previewSaver('flowerbox')}
              className="w-full win98-btn px-2 py-1 text-left cursor-pointer"
            >
              3D Flower Box Preview
            </button>
            <button
              type="button"
              onClick={() => openApp('buggy-program')}
              className="w-full win98-btn px-2 py-1 text-left flex items-center gap-1.5 text-[#991b1b] cursor-pointer"
            >
              <Win98Icon name="msg-error" size={14} />
              <span>buggyprogram.exe</span>
            </button>
          </div>
        </div>

        {/* Main Games Content */}
        <div className="flex-1 overflow-auto p-4 space-y-5">
          {/* Mobile Section Toggle */}
          <div className="flex sm:hidden gap-1.5">
            <button
              type="button"
              onClick={() => setSection('all')}
              className={`flex-1 py-1 text-[11px] ${
                section === 'all' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
              }`}
            >
              All Games
            </button>
            <button
              type="button"
              onClick={() => setSection('web')}
              className={`flex-1 py-1 text-[11px] ${
                section === 'web' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
              }`}
            >
              Web Games ({ONLINE_WEB_GAMES.length})
            </button>
          </div>

          {section === 'all' && (
            <>
              <section className="win98-raised bg-gradient-to-r from-[#000080] to-[#1e40af] text-white p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Win98Icon name="online-arcade" size={40} />
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold leading-tight">
                      Online Multiplayer Arcade
                    </div>
                    <div className="text-[10.5px] text-[#dbeafe] leading-snug mt-0.5">
                      Private rooms • Invite friends • Live chat • Leaderboard • Saved records
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onMouseEnter={() => preloadGameChunk('online-arcade')}
                  onFocus={() => preloadGameChunk('online-arcade')}
                  onClick={() => openApp('online-arcade')}
                  className="win98-btn text-black font-bold px-3.5 py-1.5 text-[11.5px] shrink-0 cursor-pointer"
                >
                  Open Arcade
                </button>
              </section>

              <section>
                <div className="text-[12px] font-bold text-[#000080] border-b border-[#d0d7de] pb-1 mb-3">
                  Built-in Playable Games ({NATIVE_GAMES.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {NATIVE_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onMouseEnter={() => preloadGameChunk(g.id)}
                      onFocus={() => preloadGameChunk(g.id)}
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
            </>
          )}

          {/* Online Web Games (Play Directly Inside Windows!) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d0d7de] pb-1.5">
              <div>
                <div className="text-[12.5px] font-bold text-[#15803d]">
                  Online Web Games — Play Inside Windows ({filteredWebGames.length})
                </div>
                <div className="text-[10.5px] text-[#475569]">
                  Verified games that launch directly inside a Windows window without leaving this site.
                </div>
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search games..."
                className="win98-sunken bg-white px-2 py-1 text-[11px] w-full sm:w-[190px]"
              />
            </div>

            {/* Category Filter Buttons */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setWebCategory('All')}
                className={`px-2 py-0.5 text-[10.5px] cursor-pointer ${
                  webCategory === 'All' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
                }`}
              >
                All ({ONLINE_WEB_GAMES.length})
              </button>
              {ONLINE_WEB_GAME_CATEGORIES.map((cat) => {
                const count = ONLINE_WEB_GAMES.filter((g) => g.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setWebCategory(cat)}
                    className={`px-2 py-0.5 text-[10.5px] cursor-pointer ${
                      webCategory === cat ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            {filteredWebGames.length === 0 ? (
              <div className="win98-sunken bg-[#f8fafc] p-6 text-center text-[11px] text-[#64748b]">
                No online web games match &ldquo;{search}&rdquo;.
              </div>
            ) : webCategory === 'All' && !search.trim() ? (
              <div className="space-y-4">
                {ONLINE_WEB_GAME_CATEGORIES.map((cat) => {
                  const items = filteredWebGames.filter((g) => g.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-2">
                      <div className="flex items-center justify-between text-[11.5px] font-bold text-[#0f172a]">
                        <span>{cat}</span>
                        <button
                          type="button"
                          onClick={() => setWebCategory(cat)}
                          className="text-[10px] text-[#0000ee] underline cursor-pointer font-normal"
                        >
                          Show only ({items.length})
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {items.map(renderWebGameCard)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {filteredWebGames.map(renderWebGameCard)}
              </div>
            )}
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
        <span>{NATIVE_GAMES.length + ONLINE_WEB_GAMES.length + 1} object(s)</span>
        <span>In-Window Online Arcade</span>
      </div>
    </div>
  );
};

export default GamesFolderApp;
