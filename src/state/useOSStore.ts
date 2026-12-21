import { create } from 'zustand';
import {
  AppId,
  BootPhase,
  ContextMenuItem,
  DesktopIconItem,
  DialogInstance,
  IconName,
  SystemPreferences,
  WindowInstance,
  WindowLaunchParams,
} from '../types/os';
import { APP_REGISTRY } from '../utils/appRegistry';
import { applyColorScheme } from '../utils/colorSchemes';
import { soundEngine } from '../utils/sounds';
import { vfs } from '../filesystem/vfs';
import { loadCustomIconPack } from '../utils/iconPackManager';
import {
  UserProfile,
  getActiveProfileId,
  getProfileStorageKey,
  getRequireLogonOnStart,
  loadUserProfiles,
  setActiveProfileId,
  updateUserProfile,
} from '../utils/userProfiles';
import { logoutAdmin, syncProfileToServer } from '../utils/adminApi';
import { applyWindowsEdition, getEditionPreset } from '../utils/windowsEditions';
import { WindowsEditionId } from '../types/os';

const PREFS_KEY = 'win98_preferences_v1';
const ICONS_KEY = 'win98_desktop_icons_v1';

export const DEFAULT_PREFERENCES: SystemPreferences = {
  windowsEdition: 'win2000',
  wallpaperId: 'none',
  wallpaperMode: 'fill',
  desktopColor: '#008080',
  colorSchemeId: 'win-standard',
  screenSaver: 'starfield',
  screenSaverWaitMinutes: 5,
  screenSaverText: 'Windows 98',
  showBootSequence: true,
  showWelcomeOnStart: true,
  soundEnabled: true,
  soundScheme: 'windows-standard',
  masterVolume: 0.65,
  waveVolume: 0.75,
  synthVolume: 0.6,
  cdVolume: 0.7,
  muted: false,
  taskbarPosition: 'bottom',
  taskbarAutoHide: false,
  taskbarShowClock: true,
  taskbarSmallIcons: false,
  mouseDoubleClickMs: 420,
  mouseSpeed: 5,
  keyboardRepeatRate: 5,
  keyboardRepeatDelay: 2,
  regionalFormat: 'English (United States)',
  computerName: 'WIN98-PC',
  userName: 'User',
  internetHomeUrl: 'home://welcome',
  dateOffsetMs: 0,
  iconSize: 'normal',
  iconPack: 'win2000',
  crtEffect: false,
  desktopSheepEnabled: false,
};

const BUILTIN_GAME_APP_IDS = new Set<AppId>([
  'minesweeper',
  'solitaire',
  'freecell',
  'hearts',
  'pinball',
  'spider-solitaire',
  'snake',
  'tetris',
]);

export const DEFAULT_DESKTOP_ICONS: DesktopIconItem[] = [
  { id: 'icon-my-computer', label: 'My Computer', icon: 'my-computer', appId: 'my-computer', x: 4, y: 4, system: true },
  { id: 'icon-my-docs', label: 'My Documents', icon: 'my-documents', appId: 'explorer', params: { path: 'C:\\My Documents' }, x: 4, y: 80, system: true },
  { id: 'icon-recycle-bin', label: 'Recycle Bin', icon: 'recycle-bin-empty', appId: 'recycle-bin', x: 4, y: 156, system: true },
  { id: 'icon-network', label: 'Network Neighborhood', icon: 'network', appId: 'network', x: 4, y: 232, system: true },
  { id: 'icon-ie', label: 'Internet Explorer', icon: 'ie', appId: 'ie', x: 4, y: 314, system: true },
  { id: 'icon-outlook', label: 'Outlook Express', icon: 'outlook', appId: 'outlook', x: 4, y: 390, system: true },
  { id: 'icon-briefcase', label: 'My Briefcase', icon: 'briefcase', appId: 'briefcase', x: 80, y: 4, system: true },
  { id: 'icon-explorer', label: 'Windows Explorer', icon: 'explorer', appId: 'explorer', params: { path: 'C:\\' }, x: 80, y: 80, system: true },
  { id: 'icon-cmd', label: 'MS-DOS Prompt', icon: 'cmd', appId: 'cmd', x: 80, y: 156, system: true },
  { id: 'icon-ai-robot', label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant', x: 80, y: 232, system: true },
  { id: 'icon-cloud-storage', label: 'Cloud Storage', icon: 'cloud-drive', appId: 'cloud-storage', x: 80, y: 314, system: true },
  { id: 'icon-winamp', label: 'Winamp', icon: 'winamp', appId: 'winamp', x: 80, y: 390 },
  { id: 'icon-games', label: 'Games', icon: 'games-folder', appId: 'games-folder', x: 156, y: 4 },
  { id: 'icon-sticky-notes', label: 'Sticky Notes', icon: 'sticky-note', appId: 'sticky-notes', x: 156, y: 80 },
];

const WIN2K_MIGRATION_KEY = 'win2k_icon_pack_migrated_v1';
const GAMES_IN_FOLDER_MIGRATION_KEY = 'win98_games_in_folder_migrated_v1';

function loadPreferences(profileId?: string): SystemPreferences {
  try {
    const key = getProfileStorageKey(PREFS_KEY, profileId);
    const raw = localStorage.getItem(key);
    const migrated = localStorage.getItem(WIN2K_MIGRATION_KEY) === '1';
    if (!raw) {
      if (!profileId || profileId === 'default') localStorage.setItem(WIN2K_MIGRATION_KEY, '1');
      const profiles = loadUserProfiles();
      const targetId = profileId ?? getActiveProfileId();
      const prof = profiles.find((p) => p.id === targetId);
      return { ...DEFAULT_PREFERENCES, ...(prof ? { userName: prof.name } : {}) };
    }
    const parsed = JSON.parse(raw) as Partial<SystemPreferences>;
    if (!migrated && (!profileId || profileId === 'default')) {
      const next: SystemPreferences = {
        ...DEFAULT_PREFERENCES,
        ...parsed,
        iconPack: parsed.iconPack === 'custom' ? 'custom' : 'win2000',
      };
      localStorage.setItem(WIN2K_MIGRATION_KEY, '1');
      savePreferences(next, profileId);
      return next;
    }
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      windowsEdition: parsed.windowsEdition ?? (parsed.iconPack === 'win98' ? 'win98' : 'win2000'),
      iconPack: parsed.iconPack ?? 'win2000',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function savePreferences(prefs: SystemPreferences, profileId?: string) {
  try {
    localStorage.setItem(getProfileStorageKey(PREFS_KEY, profileId), JSON.stringify(prefs));
  } catch {}
}

function loadDesktopIcons(profileId?: string): DesktopIconItem[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(ICONS_KEY, profileId));
    if (!raw) return DEFAULT_DESKTOP_ICONS;
    const parsed = JSON.parse(raw) as DesktopIconItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_DESKTOP_ICONS;
    let next = parsed;
    let changed = false;
    // Automatically place the PixelBot AI icon next to existing icons for saved desktops
    if (!next.some((ic) => ic.appId === 'ai-assistant')) {
      next = [
        ...next,
        { id: 'icon-ai-robot', label: 'PixelBot AI', icon: 'ai-robot', appId: 'ai-assistant', x: 80, y: 232, system: true },
      ];
      changed = true;
    }
    // Automatically place the Cloud Storage icon next to existing icons for saved desktops
    if (!next.some((ic) => ic.appId === 'cloud-storage')) {
      next = [
        ...next,
        { id: 'icon-cloud-storage', label: 'Cloud Storage', icon: 'cloud-drive', appId: 'cloud-storage', x: 80, y: 314, system: true },
      ];
      changed = true;
    }
    if (!next.some((ic) => ic.appId === 'winamp')) {
      next = [
        ...next,
        { id: 'icon-winamp', label: 'Winamp', icon: 'winamp', appId: 'winamp', x: 80, y: 390 },
      ];
      changed = true;
    }
    if (!next.some((ic) => ic.appId === 'games-folder')) {
      next = [
        ...next,
        { id: 'icon-games', label: 'Games', icon: 'games-folder', appId: 'games-folder', x: 156, y: 4 },
      ];
      changed = true;
    }
    if (!next.some((ic) => ic.appId === 'sticky-notes')) {
      next = [
        ...next,
        { id: 'icon-sticky-notes', label: 'Sticky Notes', icon: 'sticky-note', appId: 'sticky-notes', x: 156, y: 80 },
      ];
      changed = true;
    }
    // One-time migration: remove all built-in games from the desktop so they live inside the Games folder
    const gamesMigrationKey = getProfileStorageKey(GAMES_IN_FOLDER_MIGRATION_KEY, profileId);
    if (localStorage.getItem(gamesMigrationKey) !== '1') {
      const filtered = next.filter((ic) => !BUILTIN_GAME_APP_IDS.has(ic.appId));
      if (filtered.length !== next.length) {
        next = filtered;
        changed = true;
      }
      localStorage.setItem(gamesMigrationKey, '1');
    }
    if (changed) {
      saveDesktopIcons(next, profileId);
    }
    return next;
  } catch {
    return DEFAULT_DESKTOP_ICONS;
  }
}

function saveDesktopIcons(icons: DesktopIconItem[], profileId?: string) {
  try {
    localStorage.setItem(getProfileStorageKey(ICONS_KEY, profileId), JSON.stringify(icons));
  } catch {}
}

interface OSStore {
  bootPhase: BootPhase;
  showWelcome: boolean;
  screenSaverActive: boolean;
  windows: WindowInstance[];
  activeWindowId: string | null;
  topZ: number;
  startMenuOpen: boolean;
  altTabOpen: boolean;
  altTabIndex: number;
  contextMenu: { x: number; y: number; items: ContextMenuItem[] } | null;
  dialogs: DialogInstance[];
  desktopIcons: DesktopIconItem[];
  selectedIconIds: string[];
  renamingIconId: string | null;
  preferences: SystemPreferences;
  vfsClipboard: { mode: 'copy' | 'cut'; nodeIds: string[] } | null;
  vfsVersion: number;
  customIconVersion: number;
  recycleBinHasItems: boolean;
  volumePopupOpen: boolean;
  cascadeCounter: number;
  activeProfileId: string;
  profiles: UserProfile[];
  sessionStarted: boolean;
  adminToken: string | null;
  adminUsername: string | null;

  // Boot & session
  setBootPhase: (phase: BootPhase) => void;
  setShowWelcome: (show: boolean) => void;
  setScreenSaverActive: (active: boolean) => void;
  restartSystem: () => void;

  // Window manager
  openApp: (appId: AppId, params?: WindowLaunchParams) => string;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  maximizeWindow: (id: string) => void;
  restoreWindow: (id: string) => void;
  toggleMinimizeMaximizeTaskbar: (id: string) => void;
  updateWindowBounds: (id: string, bounds: Partial<Pick<WindowInstance, 'x' | 'y' | 'width' | 'height'>>) => void;
  updateWindowTitle: (id: string, title: string, icon?: IconName) => void;
  minimizeAllWindows: () => void;
  cascadeWindows: () => void;
  tileWindows: (direction: 'horizontal' | 'vertical') => void;

  // Alt+Tab
  openAltTab: () => void;
  cycleAltTab: (reverse?: boolean) => void;
  commitAltTab: () => void;
  cancelAltTab: () => void;

  // Menus & popups
  setStartMenuOpen: (open: boolean) => void;
  setVolumePopupOpen: (open: boolean) => void;
  showContextMenu: (x: number, y: number, items: ContextMenuItem[]) => void;
  closeContextMenu: () => void;
  closeAllMenus: () => void;

  // Dialogs
  openDialog: (dialog: Omit<DialogInstance, 'id'>) => string;
  closeDialog: (id: string) => void;
  showMessage: (opts: {
    title: string;
    message: string;
    severity?: 'error' | 'warning' | 'info' | 'question';
    buttons?: Array<{ label: string; primary?: boolean; value: string }>;
    onResolve?: (result: unknown) => void;
  }) => void;

  // Desktop icons
  setSelectedIcons: (ids: string[]) => void;
  toggleIconSelection: (id: string) => void;
  moveDesktopIcons: (updates: Array<{ id: string; x: number; y: number }>) => void;
  renameDesktopIcon: (id: string, label: string) => void;
  setRenamingIconId: (id: string | null) => void;
  arrangeDesktopIcons: (by: 'grid' | 'name' | 'type') => void;
  addDesktopShortcut: (icon: Omit<DesktopIconItem, 'id' | 'x' | 'y'>) => void;
  removeDesktopIcon: (id: string) => void;

  // Preferences
  updatePreferences: (patch: Partial<SystemPreferences>) => void;
  applyEditionPreset: (editionId: WindowsEditionId, mode?: 'all' | 'theme' | 'icons' | 'wallpaper') => void;
  resetPreferences: () => void;

  // VFS state helpers
  setVfsClipboard: (clip: { mode: 'copy' | 'cut'; nodeIds: string[] } | null) => void;
  bumpVfsVersion: () => void;
  bumpCustomIconVersion: () => void;
  setRecycleBinHasItems: (has: boolean) => void;

  // User profiles
  refreshProfiles: () => void;
  switchUserProfile: (profileId: string) => Promise<void>;
  syncActiveProfileToRegistry: () => void;

  // Admin session (held in memory only, never persisted to browser storage)
  setAdminSession: (token: string, username: string) => void;
  clearAdminSession: () => void;
}

const initialPrefs = loadPreferences();
applyWindowsEdition(initialPrefs.windowsEdition);
applyColorScheme(initialPrefs.colorSchemeId, initialPrefs.desktopColor);
soundEngine.configure({
  enabled: initialPrefs.soundEnabled,
  muted: initialPrefs.muted,
  volume: initialPrefs.masterVolume,
  scheme: initialPrefs.soundScheme,
});

export const useOSStore = create<OSStore>((set, get) => ({
  bootPhase: initialPrefs.showBootSequence
    ? 'booting'
    : getRequireLogonOnStart()
      ? 'logged_off'
      : 'desktop',
  showWelcome: initialPrefs.showWelcomeOnStart && !initialPrefs.showBootSequence && !getRequireLogonOnStart(),
  screenSaverActive: false,
  windows: [],
  activeWindowId: null,
  topZ: 100,
  startMenuOpen: false,
  altTabOpen: false,
  altTabIndex: 0,
  contextMenu: null,
  dialogs: [],
  desktopIcons: loadDesktopIcons(),
  selectedIconIds: [],
  renamingIconId: null,
  preferences: initialPrefs,
  vfsClipboard: null,
  vfsVersion: 0,
  customIconVersion: 0,
  recycleBinHasItems: false,
  volumePopupOpen: false,
  cascadeCounter: 0,
  activeProfileId: getActiveProfileId(),
  profiles: loadUserProfiles(),
  sessionStarted: !initialPrefs.showBootSequence && !getRequireLogonOnStart(),
  adminToken: null,
  adminUsername: null,

  setBootPhase: (phase) =>
    set((state) => ({
      bootPhase: phase,
      startMenuOpen: false,
      contextMenu: null,
      screenSaverActive: false,
      sessionStarted:
        phase === 'desktop'
          ? true
          : phase === 'booting' || phase === 'shutting_down' || phase === 'shutdown_complete'
            ? false
            : state.sessionStarted,
    })),
  setShowWelcome: (show) => set({ showWelcome: show }),
  setScreenSaverActive: (active) => set({ screenSaverActive: active }),
  restartSystem: () => {
    soundEngine.play('shutdown');
    set({
      windows: [],
      activeWindowId: null,
      startMenuOpen: false,
      contextMenu: null,
      dialogs: [],
      bootPhase: 'booting',
      sessionStarted: false,
    });
  },

  openApp: (appId, params) => {
    const def = APP_REGISTRY[appId];
    const state = get();
    set({ startMenuOpen: false, contextMenu: null, volumePopupOpen: false });

    if (def.singleInstance) {
      const existing = state.windows.find((w) => w.appId === appId);
      if (existing) {
        const nextZ = state.topZ + 1;
        set({
          windows: state.windows.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  state: w.state === 'minimized' ? (w.prevBounds ? 'normal' : 'normal') : w.state,
                  zIndex: nextZ,
                  params: params ? { ...w.params, ...params } : w.params,
                }
              : w
          ),
          activeWindowId: existing.id,
          topZ: nextZ,
        });
        soundEngine.play('click');
        return existing.id;
      }
    }

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const isMobile = vw < 640;

    const width = isMobile ? Math.min(vw - 8, def.defaultWidth) : Math.min(def.defaultWidth, vw - 40);
    const height = isMobile ? Math.min(vh - 46, def.defaultHeight) : Math.min(def.defaultHeight, vh - 64);

    const step = (state.cascadeCounter % 7) * 24;
    const baseX = isMobile ? 4 : Math.max(20, Math.min(vw - width - 20, Math.floor((vw - width) / 2) - 40 + step));
    const baseY = isMobile ? 4 : Math.max(16, Math.min(vh - height - 42, Math.floor((vh - height - 30) / 2) - 30 + step));

    const id = `win-${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextZ = state.topZ + 1;

    const win: WindowInstance = {
      id,
      appId,
      title: params?.title || def.title,
      icon: appId === 'recycle-bin' && state.recycleBinHasItems ? 'recycle-bin-full' : def.icon,
      state: isMobile && def.maximizable ? 'maximized' : 'normal',
      x: baseX,
      y: baseY,
      width,
      height,
      minWidth: isMobile ? Math.min(def.minWidth, vw - 16) : def.minWidth,
      minHeight: isMobile ? Math.min(def.minHeight, vh - 56) : def.minHeight,
      zIndex: nextZ,
      resizable: def.resizable,
      maximizable: def.maximizable,
      minimizable: def.minimizable,
      params,
    };

    soundEngine.play('open');
    set({
      windows: [...state.windows, win],
      activeWindowId: id,
      topZ: nextZ,
      cascadeCounter: state.cascadeCounter + 1,
    });
    return id;
  },

  closeWindow: (id) => {
    soundEngine.play('close');
    const state = get();
    const remaining = state.windows.filter((w) => w.id !== id);
    const nextActive =
      remaining
        .filter((w) => w.state !== 'minimized')
        .sort((a, b) => b.zIndex - a.zIndex)[0]?.id ?? null;
    set({ windows: remaining, activeWindowId: nextActive });
  },

  focusWindow: (id) => {
    const state = get();
    const win = state.windows.find((w) => w.id === id);
    if (!win) return;
    if (state.activeWindowId === id && win.state !== 'minimized') {
      set({ startMenuOpen: false, contextMenu: null, volumePopupOpen: false });
      return;
    }
    const nextZ = state.topZ + 1;
    set({
      windows: state.windows.map((w) =>
        w.id === id ? { ...w, zIndex: nextZ, state: w.state === 'minimized' ? 'normal' : w.state } : w
      ),
      activeWindowId: id,
      topZ: nextZ,
      startMenuOpen: false,
      contextMenu: null,
      volumePopupOpen: false,
    });
  },

  minimizeWindow: (id) => {
    const state = get();
    const updated = state.windows.map((w) =>
      w.id === id ? { ...w, state: 'minimized' as const } : w
    );
    const nextActive =
      updated
        .filter((w) => w.state !== 'minimized')
        .sort((a, b) => b.zIndex - a.zIndex)[0]?.id ?? null;
    set({ windows: updated, activeWindowId: nextActive });
  },

  maximizeWindow: (id) => {
    const state = get();
    const nextZ = state.topZ + 1;
    set({
      windows: state.windows.map((w) => {
        if (w.id !== id || !w.maximizable) return w;
        if (w.state === 'maximized') {
          return {
            ...w,
            state: 'normal',
            ...(w.prevBounds ?? {}),
            zIndex: nextZ,
          };
        }
        return {
          ...w,
          prevBounds: { x: w.x, y: w.y, width: w.width, height: w.height },
          state: 'maximized',
          zIndex: nextZ,
        };
      }),
      activeWindowId: id,
      topZ: nextZ,
    });
  },

  restoreWindow: (id) => {
    const state = get();
    const nextZ = state.topZ + 1;
    set({
      windows: state.windows.map((w) =>
        w.id === id
          ? {
              ...w,
              state: 'normal',
              ...(w.prevBounds ?? {}),
              zIndex: nextZ,
            }
          : w
      ),
      activeWindowId: id,
      topZ: nextZ,
    });
  },

  toggleMinimizeMaximizeTaskbar: (id) => {
    const state = get();
    const win = state.windows.find((w) => w.id === id);
    if (!win) return;
    if (win.state === 'minimized') {
      get().focusWindow(id);
    } else if (state.activeWindowId === id) {
      get().minimizeWindow(id);
    } else {
      get().focusWindow(id);
    }
  },

  updateWindowBounds: (id, bounds) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, ...bounds } : w)),
    }));
  },

  updateWindowTitle: (id, title, icon) => {
    set((state) => ({
      windows: state.windows.map((w) =>
        w.id === id ? { ...w, title, ...(icon ? { icon } : {}) } : w
      ),
    }));
  },

  minimizeAllWindows: () => {
    set((state) => ({
      windows: state.windows.map((w) => ({ ...w, state: 'minimized' })),
      activeWindowId: null,
    }));
  },

  cascadeWindows: () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    set((state) => {
      let z = state.topZ;
      const updated = state.windows.map((w, idx) => {
        z++;
        return {
          ...w,
          state: 'normal' as const,
          x: 24 + (idx % 8) * 28,
          y: 24 + (idx % 8) * 28,
          width: Math.min(w.width, vw - 80),
          height: Math.min(w.height, vh - 100),
          zIndex: z,
        };
      });
      return {
        windows: updated,
        topZ: z,
        activeWindowId: updated[updated.length - 1]?.id ?? null,
      };
    });
  },

  tileWindows: (direction) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = (typeof window !== 'undefined' ? window.innerHeight : 720) - 32;
    set((state) => {
      const open = state.windows.filter((w) => w.state !== 'minimized');
      if (open.length === 0) return state;
      const updated = state.windows.map((w) => {
        const idx = open.findIndex((o) => o.id === w.id);
        if (idx === -1) return w;
        if (direction === 'horizontal') {
          const h = Math.floor(vh / open.length);
          return { ...w, state: 'normal' as const, x: 0, y: idx * h, width: vw, height: h };
        }
        const wd = Math.floor(vw / open.length);
        return { ...w, state: 'normal' as const, x: idx * wd, y: 0, width: wd, height: vh };
      });
      return { windows: updated };
    });
  },

  openAltTab: () => {
    const state = get();
    if (state.windows.length === 0) return;
    set({
      altTabOpen: true,
      altTabIndex: state.windows.length > 1 ? 1 : 0,
    });
  },
  cycleAltTab: (reverse) => {
    const state = get();
    if (state.windows.length === 0) return;
    const len = state.windows.length;
    const next = reverse
      ? (state.altTabIndex - 1 + len) % len
      : (state.altTabIndex + 1) % len;
    set({ altTabIndex: next });
  },
  commitAltTab: () => {
    const state = get();
    const sorted = [...state.windows].sort((a, b) => b.zIndex - a.zIndex);
    const chosen = sorted[state.altTabIndex];
    set({ altTabOpen: false });
    if (chosen) {
      get().focusWindow(chosen.id);
    }
  },
  cancelAltTab: () => set({ altTabOpen: false }),

  setStartMenuOpen: (open) => {
    if (open) soundEngine.play('menu');
    set({ startMenuOpen: open, contextMenu: null, volumePopupOpen: false });
  },
  setVolumePopupOpen: (open) => {
    set({ volumePopupOpen: open, startMenuOpen: false, contextMenu: null });
  },
  showContextMenu: (x, y, items) => {
    soundEngine.play('menu');
    set({ contextMenu: { x, y, items }, startMenuOpen: false, volumePopupOpen: false });
  },
  closeContextMenu: () => set({ contextMenu: null }),
  closeAllMenus: () => set({ startMenuOpen: false, contextMenu: null, volumePopupOpen: false }),

  openDialog: (dialog) => {
    const id = `dlg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (dialog.severity === 'error') soundEngine.play('error');
    else if (dialog.severity === 'warning') soundEngine.play('warning');
    else if (dialog.severity === 'info' || dialog.severity === 'question') soundEngine.play('info');
    set((state) => ({
      dialogs: [...state.dialogs, { ...dialog, id }],
      startMenuOpen: false,
      contextMenu: null,
    }));
    return id;
  },
  closeDialog: (id) => {
    set((state) => ({ dialogs: state.dialogs.filter((d) => d.id !== id) }));
  },
  showMessage: (opts) => {
    get().openDialog({
      type: 'message',
      title: opts.title,
      message: opts.message,
      severity: opts.severity || 'info',
      icon:
        opts.severity === 'error'
          ? 'msg-error'
          : opts.severity === 'warning'
            ? 'msg-warning'
            : opts.severity === 'question'
              ? 'msg-question'
              : 'msg-info',
      buttons: opts.buttons || [{ label: 'OK', primary: true, value: 'ok' }],
      onResolve: opts.onResolve,
    });
  },

  setSelectedIcons: (ids) => set({ selectedIconIds: ids }),
  toggleIconSelection: (id) =>
    set((state) => ({
      selectedIconIds: state.selectedIconIds.includes(id)
        ? state.selectedIconIds.filter((i) => i !== id)
        : [...state.selectedIconIds, id],
    })),
  moveDesktopIcons: (updates) => {
    set((state) => {
      const map = new Map(updates.map((u) => [u.id, u]));
      const next = state.desktopIcons.map((ic) => {
        const u = map.get(ic.id);
        return u ? { ...ic, x: Math.max(2, u.x), y: Math.max(2, u.y) } : ic;
      });
      saveDesktopIcons(next);
      return { desktopIcons: next };
    });
  },
  renameDesktopIcon: (id, label) => {
    const trimmed = label.trim();
    if (!trimmed) {
      set({ renamingIconId: null });
      return;
    }
    set((state) => {
      const next = state.desktopIcons.map((ic) => (ic.id === id ? { ...ic, label: trimmed } : ic));
      saveDesktopIcons(next);
      return { desktopIcons: next, renamingIconId: null };
    });
  },
  setRenamingIconId: (id) => set({ renamingIconId: id }),
  arrangeDesktopIcons: (by) => {
    const vh = (typeof window !== 'undefined' ? window.innerHeight : 720) - 42;
    const cellH = 76;
    const cellW = 76;
    const maxRows = Math.max(3, Math.floor(vh / cellH));
    set((state) => {
      const sorted = [...state.desktopIcons];
      if (by === 'name') {
        sorted.sort((a, b) => a.label.localeCompare(b.label));
      } else if (by === 'type') {
        sorted.sort((a, b) => (a.system === b.system ? a.appId.localeCompare(b.appId) : a.system ? -1 : 1));
      }
      const next = sorted.map((ic, idx) => ({
        ...ic,
        x: 4 + Math.floor(idx / maxRows) * cellW,
        y: 4 + (idx % maxRows) * cellH,
      }));
      saveDesktopIcons(next);
      return { desktopIcons: next };
    });
  },
  addDesktopShortcut: (icon) => {
    set((state) => {
      if (icon.appId === 'web-app' && icon.params?.webAppId) {
        const existingIdx = state.desktopIcons.findIndex(
          (ic) => ic.appId === 'web-app' && ic.params?.webAppId === icon.params?.webAppId
        );
        if (existingIdx >= 0) {
          const next = state.desktopIcons.map((ic, idx) =>
            idx === existingIdx
              ? {
                  ...ic,
                  label: icon.label,
                  icon: icon.icon,
                  customIconUrl: icon.customIconUrl,
                  params: icon.params,
                }
              : ic
          );
          saveDesktopIcons(next);
          return { desktopIcons: next };
        }
      }
      const count = state.desktopIcons.length;
      const next: DesktopIconItem[] = [
        ...state.desktopIcons,
        {
          ...icon,
          id: `icon-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          x: 156 + (count % 4) * 76,
          y: 4 + Math.floor((count % 16) / 4) * 76,
        },
      ];
      saveDesktopIcons(next);
      return { desktopIcons: next };
    });
  },
  removeDesktopIcon: (id) => {
    set((state) => {
      const next = state.desktopIcons.filter((ic) => ic.id !== id);
      saveDesktopIcons(next);
      return { desktopIcons: next };
    });
  },

  updatePreferences: (patch) => {
    set((state) => {
      const next = { ...state.preferences, ...patch };
      savePreferences(next);
      let nextProfiles = state.profiles;
      if (patch.userName !== undefined && patch.userName.trim()) {
        nextProfiles = updateUserProfile(state.activeProfileId, { name: patch.userName.trim() });
      }
      if (patch.windowsEdition !== undefined) {
        applyWindowsEdition(next.windowsEdition);
      }
      if (patch.colorSchemeId !== undefined || patch.desktopColor !== undefined || patch.windowsEdition !== undefined) {
        applyColorScheme(next.colorSchemeId, next.desktopColor);
      }
      soundEngine.configure({
        enabled: next.soundEnabled,
        muted: next.muted,
        volume: next.masterVolume,
        scheme: next.soundScheme,
      });
      return { preferences: next, profiles: nextProfiles };
    });
  },

  applyEditionPreset: (editionId, mode = 'all') => {
    const preset = getEditionPreset(editionId);
    const patch: Partial<SystemPreferences> = {};
    if (mode === 'all' || mode === 'theme') {
      patch.windowsEdition = preset.id;
      patch.colorSchemeId = preset.defaultColorSchemeId;
      patch.desktopColor = preset.defaultDesktopColor;
    }
    if (mode === 'all' || mode === 'icons') {
      patch.iconPack = preset.defaultIconPack;
    }
    if (mode === 'all' || mode === 'wallpaper') {
      patch.wallpaperId = preset.defaultWallpaperId;
      patch.desktopColor = preset.defaultDesktopColor;
    }
    get().updatePreferences(patch);
  },

  resetPreferences: () => {
    savePreferences(DEFAULT_PREFERENCES);
    applyWindowsEdition(DEFAULT_PREFERENCES.windowsEdition);
    applyColorScheme(DEFAULT_PREFERENCES.colorSchemeId, DEFAULT_PREFERENCES.desktopColor);
    soundEngine.configure({
      enabled: DEFAULT_PREFERENCES.soundEnabled,
      muted: DEFAULT_PREFERENCES.muted,
      volume: DEFAULT_PREFERENCES.masterVolume,
      scheme: DEFAULT_PREFERENCES.soundScheme,
    });
    set({ preferences: DEFAULT_PREFERENCES });
  },

  setVfsClipboard: (clip) => set({ vfsClipboard: clip }),
  bumpVfsVersion: () => set((state) => ({ vfsVersion: state.vfsVersion + 1 })),
  bumpCustomIconVersion: () => set((state) => ({ customIconVersion: state.customIconVersion + 1 })),
  refreshProfiles: () => set({ profiles: loadUserProfiles(), activeProfileId: getActiveProfileId() }),
  switchUserProfile: async (profileId) => {
    setActiveProfileId(profileId);
    const updatedProfiles = updateUserProfile(profileId, { lastLoginAt: Date.now() });
    const target = updatedProfiles.find((p) => p.id === profileId);
    const nextPrefs = loadPreferences(profileId);
    if (target && nextPrefs.userName !== target.name) {
      nextPrefs.userName = target.name;
      savePreferences(nextPrefs, profileId);
    }

    const nextIcons = loadDesktopIcons(profileId);
    applyWindowsEdition(nextPrefs.windowsEdition);
    applyColorScheme(nextPrefs.colorSchemeId, nextPrefs.desktopColor);
    soundEngine.configure({
      enabled: nextPrefs.soundEnabled,
      muted: nextPrefs.muted,
      volume: nextPrefs.masterVolume,
      scheme: nextPrefs.soundScheme,
    });

    set({
      activeProfileId: profileId,
      profiles: updatedProfiles,
      preferences: nextPrefs,
      desktopIcons: nextIcons,
      selectedIconIds: [],
      renamingIconId: null,
      windows: [],
      activeWindowId: null,
      startMenuOpen: false,
      contextMenu: null,
      volumePopupOpen: false,
      dialogs: [],
      vfsClipboard: null,
      bootPhase: 'desktop',
      sessionStarted: true,
      showWelcome: nextPrefs.showWelcomeOnStart,
    });

    await vfs.switchProfile(profileId);
    await loadCustomIconPack();
    soundEngine.play('startup');
    set((state) => ({
      vfsVersion: state.vfsVersion + 1,
      customIconVersion: state.customIconVersion + 1,
      recycleBinHasItems: vfs.getTrashed().length > 0,
      desktopIcons: state.desktopIcons.map((ic) =>
        ic.id === 'icon-recycle-bin'
          ? { ...ic, icon: vfs.getTrashed().length > 0 ? 'recycle-bin-full' : 'recycle-bin-empty' }
          : ic
      ),
    }));
    get().syncActiveProfileToRegistry();
  },
  syncActiveProfileToRegistry: () => {
    const state = get();
    const active = state.profiles.find((p) => p.id === state.activeProfileId);
    if (!active) return;
    const allNodes = vfs.getAllNodes();
    const fileCount = allNodes.filter((n) => n.type === 'file' && !n.trashed).length;
    const trashedCount = vfs.getTrashed().length;
    void syncProfileToServer(active, {
      desktopIconCount: state.desktopIcons.length,
      fileCount,
      trashedCount,
      wallpaperId: state.preferences.wallpaperId,
      iconPack: state.preferences.iconPack,
      computerName: state.preferences.computerName,
    });
  },
  setAdminSession: (token, username) => set({ adminToken: token, adminUsername: username }),
  clearAdminSession: () => {
    const current = get().adminToken;
    set({ adminToken: null, adminUsername: null });
    void logoutAdmin(current);
  },
  setRecycleBinHasItems: (has) =>
    set((state) => ({
      recycleBinHasItems: has,
      desktopIcons: state.desktopIcons.map((ic) =>
        ic.id === 'icon-recycle-bin'
          ? { ...ic, icon: has ? 'recycle-bin-full' : 'recycle-bin-empty' }
          : ic
      ),
      windows: state.windows.map((w) =>
        w.appId === 'recycle-bin'
          ? { ...w, icon: has ? 'recycle-bin-full' : 'recycle-bin-empty' }
          : w
      ),
    })),
}));
