import React, { useState } from 'react';
import { AppId, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { getProfileStorageKey } from '../../utils/userProfiles';

const FAVORITES = [
  { title: 'Welcome Portal (1998)', url: 'home://welcome' },
  { title: 'WebSearch 98 Directory', url: 'search://web' },
  { title: 'GeoCities Retro Fanpage', url: 'web://geocities.98' },
  { title: 'Classic Arcade Hub', url: 'web://arcade.98' },
  { title: 'Visitor Guestbook', url: 'web://guestbook.98' },
  { title: 'RetroByte Tech News', url: 'web://technews.98' },
  { title: 'Cosmic Space Archive', url: 'web://space.98' },
  { title: 'Wallpaper Gallery', url: 'web://gallery.98' },
  { title: 'Weather Channel 98', url: 'web://weather.98' },
];

const GB_KEY = 'win98_ie_guestbook_v1';

interface GuestEntry {
  name: string;
  msg: string;
  date: string;
}

function loadGuestbook(): GuestEntry[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(GB_KEY));
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    { name: 'CyberSurfer98', msg: 'Awesome site! Love the teal background!', date: '06/25/1998' },
    { name: 'PixelWizard', msg: 'Signed your guestbook from Netscape Navigator!', date: '06/24/1998' },
  ];
}

export const InternetExplorerApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const homeUrl = useOSStore((s) => s.preferences.internetHomeUrl || 'home://welcome');
  const openApp = useOSStore((s) => s.openApp);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const closeWindow = useOSStore((s) => s.closeWindow);

  const [history, setHistory] = useState<string[]>([win.params?.url || homeUrl]);
  const [histIdx, setHistIdx] = useState(0);
  const [address, setAddress] = useState(win.params?.url || homeUrl);
  const [sidePanel, setSidePanel] = useState<'none' | 'favorites' | 'history'>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [guestEntries, setGuestEntries] = useState<GuestEntry[]>(loadGuestbook);
  const [gbName, setGbName] = useState('');
  const [gbMsg, setGbMsg] = useState('');

  const currentUrl = history[histIdx];

  const navigate = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    let url = trimmed;
    if (!url.includes('://')) {
      if (url.includes('.') && !url.includes(' ')) url = `https://${url}`;
      else url = `search://web?q=${encodeURIComponent(url)}`;
    }
    const next = history.slice(0, histIdx + 1);
    next.push(url);
    setHistory(next);
    setHistIdx(next.length - 1);
    setAddress(url);
  };

  const signGuestbook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gbName.trim() || !gbMsg.trim()) return;
    const next = [
      { name: gbName.trim(), msg: gbMsg.trim(), date: new Date().toLocaleDateString() },
      ...guestEntries,
    ];
    setGuestEntries(next);
    try { localStorage.setItem(getProfileStorageKey(GB_KEY), JSON.stringify(next)); } catch {}
    setGbName('');
    setGbMsg('');
  };

  const renderPage = () => {
    if (currentUrl === 'home://welcome') {
      return (
        <div className="p-5 bg-white text-black font-serif min-h-full">
          <div className="bg-[#000080] text-white px-4 py-3 mb-4 flex items-center justify-between border-b-4 border-[#ffd700]">
            <div>
              <h1 className="text-[22px] font-bold tracking-tight">Welcome to the Web · 1998</h1>
              <p className="text-[11px] font-sans text-[#d0e8ff]">Your Classic Internet Explorer Start Portal</p>
            </div>
            <Win98Icon name="ie" size={38} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 font-sans">
            <div className="border border-[#808080] bg-[#f4f7fb] p-3">
              <h2 className="font-bold text-[#000080] text-[13px] mb-2 border-b border-[#c0c0c0] pb-1">Web Directory</h2>
              <ul className="space-y-1.5 text-[12px]">
                {FAVORITES.map((f) => (
                  <li key={f.url}>
                    <button type="button" className="text-[#0000ee] underline hover:text-[#ff0000]" onClick={() => navigate(f.url)}>
                      {f.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border border-[#808080] bg-[#fffff0] p-3">
              <h2 className="font-bold text-[#800000] text-[13px] mb-2 border-b border-[#c0c0c0] pb-1">Quick Search</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(`search://web?q=${encodeURIComponent(searchQuery)}`);
                }}
                className="flex gap-1"
              >
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="win98-sunken bg-white flex-1 px-1.5 py-1"
                  placeholder="Search retro sites..."
                />
                <button type="submit" className="win98-btn px-3 py-1">Search</button>
              </form>
              <div className="mt-4 p-2 border border-dashed border-[#808080] bg-white text-[11px]">
                <strong>Featured:</strong> Check out the{' '}
                <button type="button" className="text-[#0000ee] underline" onClick={() => navigate('web://arcade.98')}>Classic Arcade Hub</button>,{' '}
                <button type="button" className="text-[#0000ee] underline" onClick={() => navigate('web://geocities.98')}>GeoCities Fanpage</button>, or sign the{' '}
                <button type="button" className="text-[#0000ee] underline" onClick={() => navigate('web://guestbook.98')}>Visitor Guestbook</button>!
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://geocities.98') {
      return (
        <div
          className="p-5 min-h-full text-[#ffff00] font-sans"
          style={{
            backgroundColor: '#000044',
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        >
          <div className="max-w-[560px] mx-auto border-4 border-[#00ffff] bg-[#000080]/90 p-5 text-center">
            <h1 className="text-[26px] font-bold text-[#ff66cc] mb-1" style={{ fontFamily: 'Comic Sans MS, Tahoma, sans-serif' }}>
              ★ Welcome to My Home Page! ★
            </h1>
            <p className="text-[12px] text-[#00ffff] mb-3">Best viewed in Internet Explorer at 800×600 resolution!</p>
            <div className="border-t-2 border-b-2 border-[#ffd700] py-2 my-3 text-[#ffffff] text-[12px]">
              Hi! I love classic PC games, MIDI music, pixel art, and building cool pages on the Information Superhighway!
            </div>
            <div className="flex justify-center gap-3 flex-wrap my-4">
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://arcade.98')}>Play Games</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://guestbook.98')}>Sign Guestbook</button>
              <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('web://gallery.98')}>Cool Wallpapers</button>
            </div>
            <div className="mt-4 inline-block bg-black border-2 border-[#c0c0c0] px-3 py-1 font-mono text-[#00ff00] text-[12px]">
              Visitor Count: 001998
            </div>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://arcade.98') {
      const games: Array<{ id: AppId; name: string; desc: string }> = [
        { id: 'minesweeper', name: 'Minesweeper', desc: 'Classic logic grid with chord-click & best times.' },
        { id: 'solitaire', name: 'Solitaire', desc: 'Klondike with drag-and-drop & win cascade.' },
        { id: 'freecell', name: 'FreeCell', desc: 'Strategic card puzzle with game number picker.' },
        { id: 'hearts', name: 'Hearts', desc: '4-player trick-taking with rotating passes.' },
        { id: 'pinball', name: '3D Pinball', desc: 'Space Cadet flippers, slingshots & targets.' },
      ];
      return (
        <div className="p-5 bg-[#101830] text-white min-h-full font-sans">
          <h1 className="text-[22px] font-bold text-[#ffd700] mb-1">Classic Arcade Hub 98</h1>
          <p className="text-[11px] text-[#b0c8ff] mb-4">Launch any installed Windows 98 game straight from the web!</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {games.map((g) => (
              <div key={g.id} className="bg-[#1b2952] border-2 border-[#5c7fd6] p-3 flex items-center gap-3">
                <Win98Icon name={g.id as 'minesweeper'} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[13px]">{g.name}</div>
                  <div className="text-[11px] text-[#c8d8ff]">{g.desc}</div>
                </div>
                <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => openApp(g.id)}>
                  Play
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://guestbook.98') {
      return (
        <div className="p-5 bg-[#fffff0] text-black min-h-full font-serif">
          <h1 className="text-[22px] font-bold text-[#800000] border-b-2 border-[#800000] pb-1 mb-3">Visitor Guestbook</h1>
          <form onSubmit={signGuestbook} className="font-sans bg-[#f4f0e0] border border-[#808080] p-3 mb-4 space-y-2 max-w-[460px]">
            <div className="font-bold text-[12px]">Sign the Guestbook (saved locally)</div>
            <input value={gbName} onChange={(e) => setGbName(e.target.value)} placeholder="Your handle" className="win98-sunken bg-white w-full px-2 py-1" />
            <textarea value={gbMsg} onChange={(e) => setGbMsg(e.target.value)} placeholder="Leave a retro note..." className="win98-sunken bg-white w-full px-2 py-1 h-16 resize-none" />
            <button type="submit" className="win98-btn px-4 py-1 font-bold">Sign Guestbook</button>
          </form>
          <div className="space-y-3 font-sans max-w-[520px]">
            {guestEntries.map((entry, idx) => (
              <div key={idx} className="border-b border-[#ccc] pb-2">
                <div className="font-bold text-[#000080] text-[12px]">
                  {entry.name} <span className="font-normal text-[#666]">· {entry.date}</span>
                </div>
                <div className="text-[12px] mt-0.5">{entry.msg}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://weather.98') {
      return (
        <div className="p-5 bg-[#e6f2ff] text-black min-h-full font-sans">
          <h1 className="text-[20px] font-bold text-[#004080] mb-3">Weather Channel 98 (Forecast)</h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-[560px]">
            {[
              { city: 'Redmond, WA', temp: '68°F', cond: 'Partly Cloudy' },
              { city: 'San Francisco, CA', temp: '64°F', cond: 'Sunny & Crisp' },
              { city: 'New York, NY', temp: '78°F', cond: 'Clear Skies' },
              { city: 'Tokyo, JP', temp: '74°F', cond: 'Light Breeze' },
            ].map((w) => (
              <div key={w.city} className="win98-raised bg-white p-3 text-center">
                <div className="font-bold text-[12px] text-[#000080]">{w.city}</div>
                <div className="text-[22px] font-bold my-1">{w.temp}</div>
                <div className="text-[11px] text-[#404040]">{w.cond}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl.startsWith('search://web')) {
      const q = decodeURIComponent((currentUrl.split('?q=')[1] || '').trim());
      const matches = FAVORITES.filter((f) => !q || f.title.toLowerCase().includes(q.toLowerCase()) || f.url.toLowerCase().includes(q.toLowerCase()));
      return (
        <div className="p-5 bg-white text-black min-h-full font-sans">
          <h1 className="text-[20px] font-bold text-[#000080] mb-3">WebSearch 98</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`search://web?q=${encodeURIComponent(searchQuery)}`);
            }}
            className="flex gap-2 mb-4 max-w-[440px]"
          >
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="win98-sunken flex-1 px-2 py-1 bg-white" placeholder="Search internal directory..." />
            <button type="submit" className="win98-btn px-4 py-1">Find</button>
          </form>
          {q && <div className="text-[11px] text-[#555] mb-3">Showing results for "{q}"</div>}
          <div className="space-y-3">
            {matches.map((m) => (
              <div key={m.url}>
                <button type="button" className="text-[13px] font-bold text-[#0000ee] underline" onClick={() => navigate(m.url)}>{m.title}</button>
                <div className="text-[11px] text-[#008000]">{m.url}</div>
              </div>
            ))}
            {matches.length === 0 && <p className="text-[12px] text-[#666]">No simulated pages matched "{q}".</p>}
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://technews.98') {
      return (
        <div className="p-5 bg-white text-black min-h-full font-serif">
          <h1 className="text-[22px] font-bold border-b-2 border-black pb-1 mb-3">RetroByte Daily · June 1998</h1>
          <div className="space-y-4 text-[13px] leading-relaxed">
            <article>
              <h2 className="font-bold text-[#000080] text-[15px]">USB Support Arrives on Home Desktops</h2>
              <p>Plugging in mice, scanners, and digital cameras without rebooting is changing how people use home computers everywhere.</p>
            </article>
            <article>
              <h2 className="font-bold text-[#000080] text-[15px]">3D Graphics Accelerators Make Pinball Shine</h2>
              <p>Desktop games now boast crisp physics, vibrant colors, and instant keyboard responsiveness right inside everyday PCs.</p>
            </article>
          </div>
        </div>
      );
    }

    if (currentUrl === 'web://space.98') {
      return (
        <div className="p-5 bg-[#081124] text-[#dce8ff] min-h-full font-sans">
          <h1 className="text-[20px] font-bold text-[#70c4ff] mb-2">Cosmic Space Archive</h1>
          <p className="text-[12px] mb-3 max-w-[520px]">A nostalgic gallery of planetary rings, distant nebulae, and classic late-90s starfield wallpapers.</p>
          <img src="/src/assets/images/wallpaper_space_1797614395423.jpg" alt="Deep Space Planet Horizon" referrerPolicy="no-referrer" className="w-full max-w-[460px] border-2 border-[#70c4ff]" />
          <button type="button" className="win98-btn mt-3 px-3 py-1" onClick={() => updatePreferences({ wallpaperId: 'space', wallpaperMode: 'fill' })}>Set as Desktop Wallpaper</button>
        </div>
      );
    }

    if (currentUrl === 'web://gallery.98') {
      return (
        <div className="p-5 bg-[#f0f0f0] text-black min-h-full font-sans">
          <h1 className="text-[18px] font-bold text-[#000080] mb-3">Desktop Wallpaper Gallery</h1>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { id: 'bliss', name: 'Meadow Bliss', src: '/src/assets/images/wallpaper_bliss_1797614394892.jpg' },
              { id: 'clouds', name: 'Clouds', src: '/src/assets/images/wallpaper_clouds_1797614394549.jpg' },
              { id: 'space', name: 'Deep Space', src: '/src/assets/images/wallpaper_space_1797614395423.jpg' },
            ].map((w) => (
              <div key={w.id} className="win98-raised p-2 flex flex-col gap-2">
                <img src={w.src} alt={w.name} referrerPolicy="no-referrer" className="w-full h-[90px] object-cover border border-[#808080]" />
                <div className="font-bold text-[11px]">{w.name}</div>
                <button type="button" className="win98-btn py-0.5" onClick={() => updatePreferences({ wallpaperId: w.id, wallpaperMode: 'fill' })}>Apply Wallpaper</button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (currentUrl.startsWith('https://') || currentUrl.startsWith('http://')) {
      return (
        <div className="flex flex-col h-full bg-white">
          <div className="bg-[#ffffe1] border-b border-[#808080] px-2 py-1 text-[10px] flex items-center justify-between">
            <span>Loading external page inside sandboxed frame. Some sites restrict embedding.</span>
            <button type="button" className="win98-btn px-2 py-0" onClick={() => navigate('home://welcome')}>Back to Portal</button>
          </div>
          <iframe src={currentUrl} title="Internet Explorer Frame" sandbox="allow-scripts allow-forms allow-same-origin" className="flex-1 w-full border-0 bg-white" />
        </div>
      );
    }

    return (
      <div className="p-6 bg-white text-black font-sans min-h-full">
        <div className="flex items-center gap-2 mb-3">
          <Win98Icon name="msg-info" size={28} />
          <h1 className="text-[18px] font-bold">The page cannot be displayed</h1>
        </div>
        <p className="text-[12px] mb-3">The page you are looking for ({currentUrl}) is currently unavailable or uses an unsupported protocol.</p>
        <button type="button" className="win98-btn px-3 py-1" onClick={() => navigate('home://welcome')}>Return Home</button>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <AppMenuBar
        sections={[
          { label: 'File', items: [{ label: 'New Window', onClick: () => openApp('ie') }, { label: 'Close', onClick: () => closeWindow(win.id) }] },
          {
            label: 'View',
            items: [
              { label: 'Favorites Bar', checked: sidePanel === 'favorites', onClick: () => setSidePanel(sidePanel === 'favorites' ? 'none' : 'favorites') },
              { label: 'History Bar', checked: sidePanel === 'history', onClick: () => setSidePanel(sidePanel === 'history' ? 'none' : 'history') },
            ],
          },
          { label: 'Favorites', items: FAVORITES.map((f) => ({ label: f.title, onClick: () => navigate(f.url) })) },
        ]}
      />

      <div className="flex items-center gap-1 px-1 py-1 border-b border-[var(--win-shadow)] shrink-0 flex-wrap">
        <button type="button" className="win98-btn px-2 py-0.5" disabled={histIdx <= 0} onClick={() => { const i = histIdx - 1; setHistIdx(i); setAddress(history[i]); }}>← Back</button>
        <button type="button" className="win98-btn px-2 py-0.5" disabled={histIdx >= history.length - 1} onClick={() => { const i = histIdx + 1; setHistIdx(i); setAddress(history[i]); }}>→ Fwd</button>
        <button type="button" className="win98-btn px-2 py-0.5" onClick={() => navigate(currentUrl)}>Refresh</button>
        <button type="button" className="win98-btn px-2 py-0.5" onClick={() => navigate('home://welcome')}>Home</button>
        <div className="win98-vr h-5 mx-0.5" />
        <button type="button" className={`px-2 py-0.5 ${sidePanel === 'favorites' ? 'win98-btn-pressed' : 'win98-btn'}`} onClick={() => setSidePanel(sidePanel === 'favorites' ? 'none' : 'favorites')}>Favorites</button>
        <button type="button" className={`px-2 py-0.5 ${sidePanel === 'history' ? 'win98-btn-pressed' : 'win98-btn'}`} onClick={() => setSidePanel(sidePanel === 'history' ? 'none' : 'history')}>History</button>
        <button type="button" className="win98-btn px-2 py-0.5" onClick={() => navigate('search://web')}>Search</button>
      </div>

      <form className="flex items-center gap-1.5 px-1.5 py-1 border-b border-[var(--win-shadow)] shrink-0" onSubmit={(e) => { e.preventDefault(); navigate(address); }}>
        <span className="text-[#404040]">Address</span>
        <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="win98-sunken flex-1 px-1.5 py-[2px] bg-white" />
        <button type="submit" className="win98-btn px-2.5 py-[2px]">Go</button>
      </form>

      <div className="flex-1 flex min-h-0 gap-[2px] p-[2px]">
        {sidePanel !== 'none' && (
          <div className="win98-sunken bg-white w-[184px] shrink-0 overflow-auto p-2">
            <div className="font-bold text-[11px] mb-2 border-b border-[#c0c0c0] pb-1">
              {sidePanel === 'favorites' ? 'Favorites' : 'History'}
            </div>
            {(sidePanel === 'favorites' ? FAVORITES.map((f) => ({ label: f.title, url: f.url })) : history.map((u) => ({ label: u, url: u }))).map((item, idx) => (
              <button key={`${item.url}-${idx}`} type="button" onClick={() => navigate(item.url)} className="w-full text-left px-1 py-1 truncate hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)] text-[11px]">
                {item.label}
              </button>
            ))}
          </div>
        )}
        <div className="win98-sunken flex-1 overflow-auto bg-white min-h-0">
          {renderPage()}
        </div>
      </div>

      <div className="flex items-center justify-between px-1 py-[2px] text-[11px] shrink-0">
        <div className="win98-sunken-thin px-2 flex-1 truncate">Done · {currentUrl}</div>
        <div className="win98-sunken-thin px-2 whitespace-nowrap">Internet Zone</div>
      </div>
    </div>
  );
};

export default InternetExplorerApp;
