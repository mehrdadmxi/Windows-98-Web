import { getProfileStorageKey } from './userProfiles';

export interface InstalledWebApp {
  id: string;
  name: string;
  url: string;
  description?: string;
  iconUrl?: string;
  openMode: 'window' | 'external';
  installedAt: number;
  pinnedToDesktop: boolean;
}

export interface BrowserBookmark {
  title: string;
  url: string;
  iconUrl?: string;
  addedAt: number;
}

export interface SiteMetadata {
  url: string;
  title: string;
  description: string;
  iconUrl: string;
  manifestUrl?: string;
  embeddable: boolean;
  frameBlockReason?: string;
  reachable: boolean;
}

export interface CatalogWebApp {
  name: string;
  url: string;
  category: string;
  description: string;
  iconUrl: string;
  defaultOpenMode: 'window' | 'external';
}

const INSTALLED_APPS_KEY = 'win98_installed_web_apps_v1';
const BOOKMARKS_KEY = 'win98_ie_bookmarks_v1';
const HISTORY_KEY = 'win98_ie_history_v1';
export const WEB_APPS_CHANGED_EVENT = 'win98:web-apps-changed';

function fav(domain: string): string {
  return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`;
}

function catApp(
  name: string,
  url: string,
  category: string,
  description: string,
  defaultOpenMode: 'window' | 'external' = 'window',
  customIconUrl?: string
): CatalogWebApp {
  let domain = '';
  try {
    domain = new URL(url).hostname;
  } catch {
    domain = url;
  }
  return {
    name,
    url,
    category,
    description,
    iconUrl: customIconUrl || fav(domain),
    defaultOpenMode,
  };
}

export const WEB_APP_CATEGORIES = [
  'Office & Docs',
  'Design & Creative',
  'Code & Dev',
  'AI & Translation',
  'Cloud & Files',
  'Mail & Messaging',
  'Video & Audio',
  'Productivity & PDF',
  'Social & News',
  'Maps & Travel',
  'Learning & Science',
  'Games & Retro',
  'Utilities & Security',
] as const;

export const WEB_APP_CATALOG: CatalogWebApp[] = [
  // Office & Docs
  catApp('Google Docs', 'https://docs.google.com/', 'Office & Docs', 'Online word processor with real-time collaboration.', 'external'),
  catApp('Google Sheets', 'https://sheets.google.com/', 'Office & Docs', 'Cloud spreadsheets, formulas, and charts.', 'external'),
  catApp('Google Slides', 'https://slides.google.com/', 'Office & Docs', 'Create and present slide decks in the browser.', 'external'),
  catApp('Microsoft 365', 'https://www.office.com/', 'Office & Docs', 'Web versions of Word, Excel, and PowerPoint.', 'external'),
  catApp('Notion', 'https://www.notion.so/', 'Office & Docs', 'All-in-one workspace for notes, wikis, and databases.', 'external'),
  catApp('Coda', 'https://coda.io/', 'Office & Docs', 'Interactive documents that work like apps.', 'external'),
  catApp('CryptPad', 'https://cryptpad.fr/', 'Office & Docs', 'End-to-end encrypted collaborative office suite.', 'window'),
  catApp('Overleaf', 'https://www.overleaf.com/', 'Office & Docs', 'Online collaborative LaTeX document editor.', 'external'),
  catApp('Airtable', 'https://airtable.com/', 'Office & Docs', 'Spreadsheet-database hybrid for organizing work.', 'external'),

  // Design & Creative
  catApp('Photopea', 'https://www.photopea.com/', 'Design & Creative', 'Full online photo & PSD editor right inside a window.', 'window', 'https://www.photopea.com/promo/icon512.png'),
  catApp('Excalidraw', 'https://excalidraw.com/', 'Design & Creative', 'Virtual hand-drawn whiteboard and diagram tool.', 'window', 'https://excalidraw.com/apple-touch-icon.png'),
  catApp('Vectorpea', 'https://www.vectorpea.com/', 'Design & Creative', 'Online vector graphics editor (AI, SVG, PDF).', 'window'),
  catApp('Kleki', 'https://kleki.com/', 'Design & Creative', 'Fast digital painting and brush studio in browser.', 'window'),
  catApp('Tldraw', 'https://www.tldraw.com/', 'Design & Creative', 'Infinite collaborative sketching whiteboard.', 'window'),
  catApp('Figma', 'https://www.figma.com/', 'Design & Creative', 'Collaborative UI/UX design & prototyping tool.', 'external'),
  catApp('Canva', 'https://www.canva.com/', 'Design & Creative', 'Graphic design, posters, slides, and social templates.', 'external'),
  catApp('Pixlr', 'https://pixlr.com/', 'Design & Creative', 'Browser-based photo editing and retouching suite.', 'external'),
  catApp('Magma', 'https://magma.com/', 'Design & Creative', 'Multi-user online drawing canvas for artists.', 'external'),
  catApp('Coolors', 'https://coolors.co/', 'Design & Creative', 'Super fast color palette generator for designers.', 'external'),
  catApp('Remove.bg', 'https://www.remove.bg/', 'Design & Creative', 'Remove image backgrounds automatically.', 'external'),
  catApp('Squoosh', 'https://squoosh.app/', 'Design & Creative', 'Compress and resize images locally in browser.', 'window'),

  // Code & Dev
  catApp('GitHub', 'https://github.com/', 'Code & Dev', 'Code hosting, version control, and collaboration.', 'external'),
  catApp('GitLab', 'https://gitlab.com/', 'Code & Dev', 'DevSecOps platform and Git repositories.', 'external'),
  catApp('VS Code Web', 'https://vscode.dev/', 'Code & Dev', 'Visual Studio Code running directly in the browser.', 'external'),
  catApp('JSFiddle', 'https://jsfiddle.net/', 'Code & Dev', 'Test HTML, CSS, and JavaScript snippets live.', 'window'),
  catApp('CodePen', 'https://codepen.io/', 'Code & Dev', 'Social frontend playground and live demos.', 'external'),
  catApp('StackBlitz', 'https://stackblitz.com/', 'Code & Dev', 'Instant WebContainers IDE for full-stack apps.', 'external'),
  catApp('CodeSandbox', 'https://codesandbox.io/', 'Code & Dev', 'Cloud devboxes for JavaScript and TypeScript.', 'external'),
  catApp('Replit', 'https://replit.com/', 'Code & Dev', 'Collaborative online IDE and instant deployments.', 'external'),
  catApp('Regex101', 'https://regex101.com/', 'Code & Dev', 'Build, test, and debug regular expressions.', 'external'),
  catApp('Hoppscotch', 'https://hoppscotch.io/', 'Code & Dev', 'Fast open-source API development ecosystem.', 'window'),
  catApp('Mermaid Live', 'https://mermaid.live/', 'Code & Dev', 'Create flowcharts and UML diagrams from text.', 'window'),
  catApp('Carbon', 'https://carbon.now.sh/', 'Code & Dev', 'Create crisp shareable images of source code.', 'window'),
  catApp('JSON Crack', 'https://jsoncrack.com/editor', 'Code & Dev', 'Visualize JSON data as interactive graphs.', 'window'),
  catApp('DevDocs', 'https://devdocs.io/', 'Code & Dev', 'Unified fast API documentation browser.', 'window'),

  // AI & Translation
  catApp('ChatGPT', 'https://chatgpt.com/', 'AI & Translation', 'Conversational AI assistant for writing and coding.', 'external'),
  catApp('Gemini', 'https://gemini.google.com/', 'AI & Translation', 'Multimodal AI assistant by Google.', 'external'),
  catApp('Claude', 'https://claude.ai/', 'AI & Translation', 'AI assistant for analysis, writing, and coding.', 'external'),
  catApp('Perplexity', 'https://www.perplexity.ai/', 'AI & Translation', 'AI-powered answer engine with live sources.', 'external'),
  catApp('Hugging Face', 'https://huggingface.co/', 'AI & Translation', 'Open-source AI models, datasets, and demos.', 'external'),
  catApp('Poe', 'https://poe.com/', 'AI & Translation', 'Fast chat interface for multiple AI models.', 'external'),
  catApp('Google Translate', 'https://translate.google.com/', 'AI & Translation', 'Instant translation across 100+ languages.', 'external'),
  catApp('DeepL', 'https://www.deepl.com/translator', 'AI & Translation', 'High-accuracy neural machine translator.', 'external'),

  // Cloud & Files
  catApp('Google Drive', 'https://drive.google.com/', 'Cloud & Files', 'Cloud storage and file sharing.', 'external'),
  catApp('Dropbox', 'https://www.dropbox.com/', 'Cloud & Files', 'Sync, store, and share files across devices.', 'external'),
  catApp('OneDrive', 'https://onedrive.live.com/', 'Cloud & Files', 'Microsoft personal cloud storage.', 'external'),
  catApp('MEGA', 'https://mega.nz/', 'Cloud & Files', 'Encrypted cloud storage and transfers.', 'external'),
  catApp('Proton Drive', 'https://drive.proton.me/', 'Cloud & Files', 'Private end-to-end encrypted cloud storage.', 'external'),
  catApp('WeTransfer', 'https://wetransfer.com/', 'Cloud & Files', 'Send large files quickly via link or email.', 'external'),
  catApp('PairDrop', 'https://pairdrop.net/', 'Cloud & Files', 'Local network AirDrop-style file sharing.', 'window'),
  catApp('Convertio', 'https://convertio.co/', 'Cloud & Files', 'Convert audio, video, image, and document files.', 'external'),

  // Mail & Messaging
  catApp('Gmail', 'https://mail.google.com/', 'Mail & Messaging', 'Fast email by Google with smart filters.', 'external'),
  catApp('Outlook Web', 'https://outlook.live.com/', 'Mail & Messaging', 'Email, calendar, and contacts by Microsoft.', 'external'),
  catApp('Proton Mail', 'https://mail.proton.me/', 'Mail & Messaging', 'Encrypted privacy-first webmail.', 'external'),
  catApp('Telegram Web', 'https://web.telegram.org/', 'Mail & Messaging', 'Fast cloud messaging in your browser.', 'external'),
  catApp('WhatsApp Web', 'https://web.whatsapp.com/', 'Mail & Messaging', 'Sync WhatsApp chats directly on desktop.', 'external'),
  catApp('Discord', 'https://discord.com/app', 'Mail & Messaging', 'Voice, video, and community text chat.', 'external'),
  catApp('Slack', 'https://app.slack.com/', 'Mail & Messaging', 'Team messaging, channels, and huddles.', 'external'),
  catApp('Google Meet', 'https://meet.google.com/', 'Mail & Messaging', 'Secure video meetings in the browser.', 'external'),
  catApp('Zoom Web', 'https://app.zoom.us/', 'Mail & Messaging', 'Video conferencing without installing software.', 'external'),

  // Video & Audio
  catApp('YouTube', 'https://www.youtube.com/', 'Video & Audio', 'Stream videos, tutorials, music, and live events.', 'external'),
  catApp('Spotify Web', 'https://open.spotify.com/', 'Video & Audio', 'Music and podcast streaming web player.', 'external'),
  catApp('SoundCloud', 'https://soundcloud.com/', 'Video & Audio', 'Discover independent music and audio mixes.', 'external'),
  catApp('BandLab', 'https://www.bandlab.com/', 'Video & Audio', 'Online music studio and multitrack DAW.', 'external'),
  catApp('Audiotool', 'https://www.audiotool.com/', 'Video & Audio', 'Collaborative modular synth studio in browser.', 'external'),
  catApp('CapCut Web', 'https://www.capcut.com/', 'Video & Audio', 'Browser-based video editor and captions.', 'external'),
  catApp('Twitch', 'https://www.twitch.tv/', 'Video & Audio', 'Live gaming, coding, and creative streams.', 'external'),
  catApp('Radio Garden', 'https://radio.garden/', 'Video & Audio', 'Listen to live radio stations across the globe.', 'window'),

  // Productivity & PDF
  catApp('Trello', 'https://trello.com/', 'Productivity & PDF', 'Visual Kanban boards for projects and tasks.', 'external'),
  catApp('Todoist', 'https://app.todoist.com/', 'Productivity & PDF', 'Clean task manager and daily planner.', 'external'),
  catApp('Google Calendar', 'https://calendar.google.com/', 'Productivity & PDF', 'Schedules, events, and shared calendars.', 'external'),
  catApp('Miro', 'https://miro.com/', 'Productivity & PDF', 'Online visual collaboration whiteboard.', 'external'),
  catApp('diagrams.net', 'https://app.diagrams.net/', 'Productivity & PDF', 'Free flowchart, network, and architecture diagrams.', 'window'),
  catApp('iLovePDF', 'https://www.ilovepdf.com/', 'Productivity & PDF', 'Merge, split, compress, and convert PDF files.', 'external'),
  catApp('PDF24 Tools', 'https://tools.pdf24.org/', 'Productivity & PDF', 'Free all-in-one online PDF toolkit.', 'window'),
  catApp('Pomofocus', 'https://pomofocus.io/', 'Productivity & PDF', 'Simple Pomodoro focus timer with tasks.', 'window'),
  catApp('Bitwarden', 'https://vault.bitwarden.com/', 'Productivity & PDF', 'Open-source password manager web vault.', 'external'),

  // Social & News
  catApp('X (Twitter)', 'https://x.com/', 'Social & News', 'Real-time news, posts, and discussions.', 'external'),
  catApp('Reddit', 'https://www.reddit.com/', 'Social & News', 'Communities and forums on every topic.', 'external'),
  catApp('LinkedIn', 'https://www.linkedin.com/', 'Social & News', 'Professional networking and jobs.', 'external'),
  catApp('Instagram', 'https://www.instagram.com/', 'Social & News', 'Photos, reels, and creator stories.', 'external'),
  catApp('Pinterest', 'https://www.pinterest.com/', 'Social & News', 'Visual inspiration boards and design ideas.', 'external'),
  catApp('Hacker News', 'https://news.ycombinator.com/', 'Social & News', 'Tech, startup, and software news feed.', 'external'),
  catApp('Medium', 'https://medium.com/', 'Social & News', 'Articles and essays from independent writers.', 'external'),

  // Maps & Travel
  catApp('OpenStreetMap', 'https://www.openstreetmap.org/', 'Maps & Travel', 'Interactive open-source world map.', 'window'),
  catApp('Google Maps', 'https://maps.google.com/', 'Maps & Travel', 'Directions, street view, and place discovery.', 'external'),
  catApp('Google Earth', 'https://earth.google.com/web/', 'Maps & Travel', 'Interactive 3D globe and satellite imagery.', 'external'),
  catApp('Windy', 'https://www.windy.com/', 'Maps & Travel', 'Live animated wind, rain, and weather radar.', 'window'),
  catApp('Flightradar24', 'https://www.flightradar24.com/', 'Maps & Travel', 'Live worldwide flight tracking map.', 'external'),
  catApp('Rome2Rio', 'https://www.rome2rio.com/', 'Maps & Travel', 'Compare flights, trains, buses, and routes.', 'external'),

  // Learning & Science
  catApp('Wikipedia (FA)', 'https://fa.wikipedia.org/', 'Learning & Science', 'Free encyclopedia — Persian edition.', 'window', 'https://fa.wikipedia.org/static/apple-touch/wikipedia.png'),
  catApp('Wikipedia (EN)', 'https://en.wikipedia.org/', 'Learning & Science', 'Free encyclopedia — English edition.', 'window', 'https://en.wikipedia.org/static/apple-touch/wikipedia.png'),
  catApp('Desmos', 'https://www.desmos.com/calculator', 'Learning & Science', 'Interactive graphing & scientific calculator.', 'window'),
  catApp('GeoGebra', 'https://www.geogebra.org/calculator', 'Learning & Science', 'Geometry, algebra, and 3D math suite.', 'window'),
  catApp('WolframAlpha', 'https://www.wolframalpha.com/', 'Learning & Science', 'Computational knowledge & step-by-step math.', 'external'),
  catApp('MDN Web Docs', 'https://developer.mozilla.org/', 'Learning & Science', 'Reference documentation for web standards.', 'external'),
  catApp('Khan Academy', 'https://www.khanacademy.org/', 'Learning & Science', 'Free courses in math, science, and computing.', 'external'),
  catApp('Duolingo', 'https://www.duolingo.com/', 'Learning & Science', 'Interactive bite-sized language learning.', 'external'),
  catApp('Internet Archive', 'https://archive.org/', 'Learning & Science', 'Digital library of books, software, and retro web.', 'window'),

  // Games & Retro
  catApp('Bloxd.io', 'https://bloxd.io/', 'Games & Retro', 'Voxel multiplayer parkour, bedwars, and survival.', 'window'),
  catApp('Krunker.io', 'https://krunker.io/', 'Games & Retro', 'Fast-paced 3D online multiplayer FPS.', 'window'),
  catApp('Shell Shockers', 'https://shellshock.io/', 'Games & Retro', 'Online multiplayer 3D egg shooter.', 'window'),
  catApp('Slither.io', 'https://slither.io/', 'Games & Retro', 'Classic multiplayer glowing snake battle.', 'window'),
  catApp('Diep.io', 'https://diep.io/', 'Games & Retro', 'Multiplayer tank arena shooter.', 'window'),
  catApp('Smash Karts', 'https://smashkarts.io/', 'Games & Retro', '3D multiplayer kart combat arena.', 'window'),
  catApp('Minecraft Classic', 'https://classic.minecraft.net/', 'Games & Retro', 'Original 2009 Minecraft sandbox in-window.', 'window'),
  catApp('Skribbl.io', 'https://skribbl.io/', 'Games & Retro', 'Free multiplayer drawing and guessing game.', 'window'),
  catApp('2048', 'https://gabrielecirulli.github.io/2048/', 'Games & Retro', 'Original sliding number merge puzzle.', 'window'),
  catApp('Chrome Dino', 'https://chromedino.com/', 'Games & Retro', 'Endless T-Rex desert runner.', 'window'),
  catApp('Pac-Man Classic', 'https://macek.github.io/google_pacman/', 'Games & Retro', 'Iconic retro arcade maze chase.', 'window'),
  catApp('DOOM (1993)', 'https://archive.org/embed/msdos_DOOM_1993', 'Games & Retro', 'Classic DOS FPS playable in-window.', 'window'),
  catApp('Quake (1996)', 'https://archive.org/embed/msdos_Quake_1996', 'Games & Retro', 'Classic DOS 3D shooter playable in-window.', 'window'),
  catApp('Prince of Persia', 'https://archive.org/embed/msdos_Prince_of_Persia_1990', 'Games & Retro', 'Original 1990 DOS platformer in-window.', 'window'),
  catApp('Lichess', 'https://lichess.org/', 'Games & Retro', 'Free open-source online chess platform.', 'external'),
  catApp('Chess.com', 'https://www.chess.com/', 'Games & Retro', 'Play chess, puzzles, and lessons online.', 'external'),
  catApp('DOS.Zone', 'https://dos.zone/', 'Games & Retro', 'Play classic DOS games right in the browser.', 'external'),
  catApp('ClassicReload', 'https://classicreload.com/', 'Games & Retro', 'Retro PC and console games archive.', 'external'),
  catApp('Gartic Phone', 'https://garticphone.com/', 'Games & Retro', 'Hilarious online telephone drawing game.', 'external'),
  catApp('Slow Roads', 'https://slowroads.io/', 'Games & Retro', 'Endless zen driving game in WebGL.', 'external'),

  // Utilities & Security
  catApp('CyberChef', 'https://gchq.github.io/CyberChef/', 'Utilities & Security', 'Swiss Army knife for encoding, crypto, and data.', 'window'),
  catApp('Speedtest', 'https://www.speedtest.net/', 'Utilities & Security', 'Check internet download, upload, and ping.', 'external'),
  catApp('TinyPNG', 'https://tinypng.com/', 'Utilities & Security', 'Smart lossy compression for PNG and JPEG images.', 'external'),
  catApp('QRCode Monkey', 'https://www.qrcode-monkey.com/', 'Utilities & Security', 'Generate custom high-res QR codes for free.', 'window'),
  catApp('Wayback Machine', 'https://web.archive.org/', 'Utilities & Security', 'Browse historical snapshots of any website.', 'window'),
  catApp('VirusTotal', 'https://www.virustotal.com/', 'Utilities & Security', 'Scan suspicious files and URLs for malware.', 'external'),
];

export const DEFAULT_BOOKMARKS: BrowserBookmark[] = [
  { title: 'Welcome Portal', url: 'home://welcome', addedAt: 1 },
  { title: 'Installed Web Apps', url: 'app://installed', addedAt: 2 },
  { title: 'Photopea Editor', url: 'https://www.photopea.com/', iconUrl: 'https://www.photopea.com/promo/icon512.png', addedAt: 3 },
  { title: 'Excalidraw', url: 'https://excalidraw.com/', iconUrl: 'https://excalidraw.com/apple-touch-icon.png', addedAt: 4 },
  { title: 'Wikipedia (FA)', url: 'https://fa.wikipedia.org/', iconUrl: 'https://fa.wikipedia.org/static/apple-touch/wikipedia.png', addedAt: 5 },
  { title: 'GeoCities Retro Fanpage', url: 'web://geocities.98', addedAt: 6 },
  { title: 'Classic Arcade Hub', url: 'web://arcade.98', addedAt: 7 },
];

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeWebUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject unsafe schemes immediately
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    return null;
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getHostLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function getFaviconForUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(parsed.hostname)}`;
  } catch {
    return '';
  }
}

export function isInternalPortalUrl(url: string): boolean {
  return (
    url === 'home://welcome' ||
    url === 'app://installed' ||
    url.startsWith('web://') ||
    url.startsWith('search://')
  );
}

export function emitWebAppsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WEB_APPS_CHANGED_EVENT));
  }
}

export function loadInstalledWebApps(): InstalledWebApp[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(INSTALLED_APPS_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is InstalledWebApp =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as InstalledWebApp).id === 'string' &&
        typeof (item as InstalledWebApp).name === 'string' &&
        typeof (item as InstalledWebApp).url === 'string' &&
        isSafeHttpUrl((item as InstalledWebApp).url)
    );
  } catch {
    return [];
  }
}

function saveInstalledWebApps(apps: InstalledWebApp[]): void {
  try {
    localStorage.setItem(getProfileStorageKey(INSTALLED_APPS_KEY), JSON.stringify(apps));
  } catch {
    // Ignore storage quota errors
  }
  emitWebAppsChanged();
}

export function installWebApp(input: {
  name: string;
  url: string;
  description?: string;
  iconUrl?: string;
  openMode: 'window' | 'external';
  pinnedToDesktop: boolean;
}): InstalledWebApp | null {
  const safeUrl = normalizeWebUrl(input.url);
  if (!safeUrl) return null;

  const safeIconUrl = input.iconUrl && isSafeHttpUrl(input.iconUrl) ? input.iconUrl.trim() : getFaviconForUrl(safeUrl);
  const cleanName = input.name.trim().slice(0, 48) || getHostLabel(safeUrl);
  const apps = loadInstalledWebApps();

  const existingIdx = apps.findIndex((a) => a.url.toLowerCase() === safeUrl.toLowerCase());
  const record: InstalledWebApp = {
    id: existingIdx >= 0 ? apps[existingIdx].id : `wapp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    url: safeUrl,
    description: input.description?.trim().slice(0, 180) || undefined,
    iconUrl: safeIconUrl || undefined,
    openMode: input.openMode,
    installedAt: existingIdx >= 0 ? apps[existingIdx].installedAt : Date.now(),
    pinnedToDesktop: input.pinnedToDesktop,
  };

  if (existingIdx >= 0) {
    apps[existingIdx] = record;
  } else {
    apps.unshift(record);
  }

  saveInstalledWebApps(apps);
  return record;
}

export function updateInstalledWebApp(
  id: string,
  patch: Partial<Pick<InstalledWebApp, 'name' | 'openMode' | 'pinnedToDesktop' | 'iconUrl'>>
): InstalledWebApp[] {
  const next = loadInstalledWebApps().map((app) => {
    if (app.id !== id) return app;
    return {
      ...app,
      ...patch,
      name: patch.name ? patch.name.trim().slice(0, 48) || app.name : app.name,
      iconUrl:
        patch.iconUrl !== undefined
          ? patch.iconUrl && isSafeHttpUrl(patch.iconUrl)
            ? patch.iconUrl
            : undefined
          : app.iconUrl,
    };
  });
  saveInstalledWebApps(next);
  return next;
}

export function uninstallWebApp(id: string): InstalledWebApp[] {
  const next = loadInstalledWebApps().filter((a) => a.id !== id);
  saveInstalledWebApps(next);
  return next;
}

export function findInstalledWebAppByUrl(url: string): InstalledWebApp | undefined {
  const normalized = normalizeWebUrl(url);
  if (!normalized) return undefined;
  return loadInstalledWebApps().find((a) => a.url.toLowerCase() === normalized.toLowerCase());
}

export function findInstalledWebAppById(id: string): InstalledWebApp | undefined {
  return loadInstalledWebApps().find((a) => a.id === id);
}

export function loadBookmarks(): BrowserBookmark[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(BOOKMARKS_KEY));
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_BOOKMARKS;
    return parsed.filter(
      (item): item is BrowserBookmark =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as BrowserBookmark).title === 'string' &&
        typeof (item as BrowserBookmark).url === 'string' &&
        (isInternalPortalUrl((item as BrowserBookmark).url) || isSafeHttpUrl((item as BrowserBookmark).url))
    );
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export function saveBookmarks(list: BrowserBookmark[]): void {
  try {
    localStorage.setItem(getProfileStorageKey(BOOKMARKS_KEY), JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBrowserHistory(): string[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(HISTORY_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (u): u is string => typeof u === 'string' && (isInternalPortalUrl(u) || isSafeHttpUrl(u))
    );
  } catch {
    return [];
  }
}

export function saveBrowserHistory(urls: string[]): void {
  try {
    localStorage.setItem(getProfileStorageKey(HISTORY_KEY), JSON.stringify(urls.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

const SITE_META_CACHE_KEY = 'win98_site_meta_cache_v1';
const SITE_META_TTL_OK_MS = 30 * 60 * 1000;
const SITE_META_TTL_FAIL_MS = 5 * 60 * 1000;
const SITE_META_MAX = 120;
const PRECONNECT_MAX = 24;

interface CachedSiteMeta {
  data: SiteMetadata;
  expiresAt: number;
}

const siteMetaMemCache = new Map<string, CachedSiteMeta>();
const siteMetaInFlight = new Map<string, Promise<SiteMetadata>>();
const preconnectedOrigins = new Set<string>();
let siteMetaHydrated = false;

function hydrateSiteMetaCache(): void {
  if (siteMetaHydrated || typeof sessionStorage === 'undefined') return;
  siteMetaHydrated = true;
  try {
    const raw = sessionStorage.getItem(SITE_META_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedSiteMeta>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && v.data && typeof v.expiresAt === 'number' && v.expiresAt > now) {
        siteMetaMemCache.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function persistSiteMetaCache(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const obj: Record<string, CachedSiteMeta> = {};
    const entries = Array.from(siteMetaMemCache.entries()).slice(-SITE_META_MAX);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    sessionStorage.setItem(SITE_META_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

export function getKnownSiteMetadataSync(rawUrl: string): SiteMetadata | undefined {
  hydrateSiteMetaCache();
  const safeUrl = normalizeWebUrl(rawUrl) || rawUrl;
  const entry = siteMetaMemCache.get(safeUrl);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    siteMetaMemCache.delete(safeUrl);
    return undefined;
  }
  return entry.data;
}

export function seedSiteMetadataCache(meta: SiteMetadata): void {
  hydrateSiteMetaCache();
  if (!isSafeHttpUrl(meta.url)) return;
  const ttl = meta.reachable ? SITE_META_TTL_OK_MS : SITE_META_TTL_FAIL_MS;
  if (siteMetaMemCache.size >= SITE_META_MAX) {
    const oldest = siteMetaMemCache.keys().next().value;
    if (oldest !== undefined) siteMetaMemCache.delete(oldest);
  }
  siteMetaMemCache.set(meta.url, { data: meta, expiresAt: Date.now() + ttl });
  persistSiteMetaCache();
}

export function invalidateSiteMetadataCache(rawUrl: string): void {
  hydrateSiteMetaCache();
  const safeUrl = normalizeWebUrl(rawUrl) || rawUrl;
  siteMetaMemCache.delete(safeUrl);
  persistSiteMetaCache();
}

/**
 * Warms DNS + TLS for an external website or online game origin on hover/open,
 * without blocking rendering or duplicating link tags.
 */
export function preconnectOrigin(rawUrl: string): void {
  if (typeof document === 'undefined') return;
  let origin = '';
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
    origin = parsed.origin;
  } catch {
    return;
  }
  if (!origin || preconnectedOrigins.has(origin) || preconnectedOrigins.size >= PRECONNECT_MAX) {
    return;
  }
  preconnectedOrigins.add(origin);
  try {
    const dnsLink = document.createElement('link');
    dnsLink.rel = 'dns-prefetch';
    dnsLink.href = origin;
    document.head.appendChild(dnsLink);

    const pcLink = document.createElement('link');
    pcLink.rel = 'preconnect';
    pcLink.href = origin;
    pcLink.crossOrigin = 'anonymous';
    document.head.appendChild(pcLink);
  } catch {
    // ignore DOM errors
  }
}

export async function fetchSiteMetadata(rawUrl: string, bypassCache = false): Promise<SiteMetadata> {
  const safeUrl = normalizeWebUrl(rawUrl) || rawUrl;
  const fallback: SiteMetadata = {
    url: safeUrl,
    title: getHostLabel(safeUrl),
    description: '',
    iconUrl: getFaviconForUrl(safeUrl),
    embeddable: true,
    reachable: false,
  };

  if (!isSafeHttpUrl(safeUrl)) return fallback;

  if (!bypassCache) {
    const cached = getKnownSiteMetadataSync(safeUrl);
    if (cached) return cached;
  }

  const existing = siteMetaInFlight.get(safeUrl);
  if (existing && !bypassCache) return existing;

  const task = (async (): Promise<SiteMetadata> => {
    try {
      const res = await fetch(`/api/web/manifest?url=${encodeURIComponent(safeUrl)}`);
      if (!res.ok) return fallback;
      const data = (await res.json()) as Partial<SiteMetadata>;
      const iconCandidate =
        typeof data.iconUrl === 'string' && isSafeHttpUrl(data.iconUrl)
          ? data.iconUrl
          : fallback.iconUrl;
      const meta: SiteMetadata = {
        url: typeof data.url === 'string' && isSafeHttpUrl(data.url) ? data.url : safeUrl,
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 64) : fallback.title,
        description: typeof data.description === 'string' ? data.description.trim().slice(0, 200) : '',
        iconUrl: iconCandidate,
        manifestUrl:
          typeof data.manifestUrl === 'string' && isSafeHttpUrl(data.manifestUrl)
            ? data.manifestUrl
            : undefined,
        embeddable: typeof data.embeddable === 'boolean' ? data.embeddable : true,
        frameBlockReason:
          typeof data.frameBlockReason === 'string' && data.frameBlockReason.trim()
            ? data.frameBlockReason.trim()
            : undefined,
        reachable: typeof data.reachable === 'boolean' ? data.reachable : true,
      };
      seedSiteMetadataCache({ ...meta, url: safeUrl });
      if (meta.url !== safeUrl) seedSiteMetadataCache(meta);
      return meta;
    } catch {
      return fallback;
    }
  })();

  siteMetaInFlight.set(safeUrl, task);
  try {
    return await task;
  } finally {
    siteMetaInFlight.delete(safeUrl);
  }
}
