import { IconPackId, WindowsEditionId } from '../types/os';

export interface WindowsEditionPreset {
  id: WindowsEditionId;
  name: string;
  shortName: string;
  versionLabel: string;
  era: string;
  description: string;
  defaultIconPack: Exclude<IconPackId, 'custom'>;
  defaultWallpaperId: string;
  defaultColorSchemeId: string;
  defaultDesktopColor: string;
  taskbarHeight: number;
  previewAccent: string;
  previewTaskbarBg: string;
  previewWindowBg: string;
  previewWindowRadius: number;
}

export const WINDOWS_EDITIONS: WindowsEditionPreset[] = [
  {
    id: 'win98',
    name: 'Windows 98',
    shortName: 'Win 98',
    versionLabel: 'Version 4.10.1998 (Web Edition)',
    era: '1998',
    description: 'Classic 3D beveled gray chrome, pixel-art 16-color icons, teal desktop, and iconic Start banner.',
    defaultIconPack: 'win98',
    defaultWallpaperId: 'none',
    defaultColorSchemeId: 'win-standard',
    defaultDesktopColor: '#008080',
    taskbarHeight: 28,
    previewAccent: '#000080',
    previewTaskbarBg: '#c0c0c0',
    previewWindowBg: '#c0c0c0',
    previewWindowRadius: 0,
  },
  {
    id: 'win2000',
    name: 'Windows 2000',
    shortName: 'Win 2000',
    versionLabel: 'Version 5.00.2195 (Professional)',
    era: '2000',
    description: 'Refined steel-gray professional shell with smooth 256-color isometric icons and gradient title bars.',
    defaultIconPack: 'win2000',
    defaultWallpaperId: 'none',
    defaultColorSchemeId: 'win-standard',
    defaultDesktopColor: '#3a6ea5',
    taskbarHeight: 28,
    previewAccent: '#0a246a',
    previewTaskbarBg: '#d4d0c8',
    previewWindowBg: '#d4d0c8',
    previewWindowRadius: 0,
  },
  {
    id: 'win7',
    name: 'Windows 7 Aero',
    shortName: 'Win 7',
    versionLabel: 'Version 6.1.7601 (Ultimate Aero)',
    era: '2009',
    description: 'Translucent Aero Glass frames, glowing Start Orb, two-column glass Start Menu, and glossy 3D icons.',
    defaultIconPack: 'win7',
    defaultWallpaperId: 'win7-harmony',
    defaultColorSchemeId: 'win7-aero',
    defaultDesktopColor: '#1e69b5',
    taskbarHeight: 40,
    previewAccent: '#2b82d9',
    previewTaskbarBg: 'rgba(18, 42, 68, 0.85)',
    previewWindowBg: 'rgba(205, 228, 248, 0.9)',
    previewWindowRadius: 6,
  },
  {
    id: 'win10',
    name: 'Windows 10 Fluent',
    shortName: 'Win 10',
    versionLabel: 'Version 22H2 (Build 19045)',
    era: '2015',
    description: 'Crisp flat geometry, dark translucent taskbar, sharp blue accents, live-tile Start Menu, and flat icons.',
    defaultIconPack: 'win10',
    defaultWallpaperId: 'win10-hero',
    defaultColorSchemeId: 'win10-fluent',
    defaultDesktopColor: '#004e8c',
    taskbarHeight: 40,
    previewAccent: '#0078d4',
    previewTaskbarBg: 'rgba(16, 20, 26, 0.94)',
    previewWindowBg: '#ffffff',
    previewWindowRadius: 0,
  },
  {
    id: 'win11',
    name: 'Windows 11 Mica',
    shortName: 'Win 11',
    versionLabel: 'Version 24H2 (Build 26100)',
    era: '2021',
    description: 'Rounded Mica surfaces, centered frosted taskbar, floating Start Menu, soft bloom wallpaper, and 2.5D icons.',
    defaultIconPack: 'win11',
    defaultWallpaperId: 'win11-bloom',
    defaultColorSchemeId: 'win11-mica',
    defaultDesktopColor: '#dceafa',
    taskbarHeight: 48,
    previewAccent: '#0067c0',
    previewTaskbarBg: 'rgba(243, 243, 243, 0.9)',
    previewWindowBg: '#f9f9f9',
    previewWindowRadius: 8,
  },
];

export function getEditionPreset(id?: WindowsEditionId): WindowsEditionPreset {
  return WINDOWS_EDITIONS.find((e) => e.id === id) ?? WINDOWS_EDITIONS[0];
}

export function getTaskbarHeight(id?: WindowsEditionId): number {
  return getEditionPreset(id).taskbarHeight;
}

export function isModernEdition(id?: WindowsEditionId): boolean {
  return id === 'win7' || id === 'win10' || id === 'win11';
}

export function applyWindowsEdition(editionId: WindowsEditionId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.osEdition = editionId;
}

export function getHexLuminance(hexColor: string): number | null {
  if (!hexColor) return null;
  let hex = hexColor.trim().replace('#', '');
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (hex.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const KNOWN_LIGHT_WALLPAPERS = new Set(['win11-bloom', 'clouds']);
const KNOWN_DARK_WALLPAPERS = new Set(['win10-hero', 'win7-harmony', 'space', 'bliss', 'blue-rivets', 'carved-stone']);

export function isLightWallpaper(wallpaperId: string, desktopColor: string): boolean {
  if (KNOWN_LIGHT_WALLPAPERS.has(wallpaperId)) return true;
  if (KNOWN_DARK_WALLPAPERS.has(wallpaperId)) return false;
  const lum = getHexLuminance(desktopColor);
  if (lum !== null) {
    return lum > 155;
  }
  return false;
}

