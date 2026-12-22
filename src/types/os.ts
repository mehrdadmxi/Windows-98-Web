export type AppId =
  | 'my-computer'
  | 'explorer'
  | 'recycle-bin'
  | 'network'
  | 'briefcase'
  | 'notepad'
  | 'wordpad'
  | 'paint'
  | 'calculator'
  | 'charmap'
  | 'cmd'
  | 'ie'
  | 'outlook'
  | 'media-player'
  | 'sound-recorder'
  | 'volume-control'
  | 'control-panel'
  | 'minesweeper'
  | 'solitaire'
  | 'freecell'
  | 'hearts'
  | 'pinball'
  | 'ai-assistant'
  | 'cloud-storage'
  | 'admin-console'
  | 'web-app'
  | 'winamp'
  | 'games-folder'
  | 'online-arcade'
  | 'spider-solitaire'
  | 'snake'
  | 'tetris'
  | 'sticky-notes'
  | 'task-manager'
  | 'buggy-program'
  | 'help';

export type WindowDisplayState = 'normal' | 'minimized' | 'maximized';

export interface WindowLaunchParams {
  path?: string;
  fileId?: string;
  url?: string;
  tab?: string;
  title?: string;
  controlPanelPage?: string;
  content?: string;
  mode?: string;
  webAppId?: string;
  webAppIconUrl?: string;
  roomCode?: string;
}

export interface WindowInstance {
  id: string;
  appId: AppId;
  title: string;
  icon: IconName;
  state: WindowDisplayState;
  prevBounds?: { x: number; y: number; width: number; height: number };
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  resizable: boolean;
  maximizable: boolean;
  minimizable: boolean;
  params?: WindowLaunchParams;
}

export type IconName =
  | 'my-computer'
  | 'my-documents'
  | 'recycle-bin-empty'
  | 'recycle-bin-full'
  | 'network'
  | 'ie'
  | 'outlook'
  | 'briefcase'
  | 'explorer'
  | 'cmd'
  | 'folder'
  | 'folder-open'
  | 'drive-c'
  | 'drive-a'
  | 'drive-cd'
  | 'file-text'
  | 'file-doc'
  | 'file-image'
  | 'file-audio'
  | 'file-html'
  | 'file-exe'
  | 'file-unknown'
  | 'notepad'
  | 'wordpad'
  | 'paint'
  | 'calculator'
  | 'charmap'
  | 'media-player'
  | 'sound-recorder'
  | 'volume'
  | 'volume-mute'
  | 'control-panel'
  | 'printer'
  | 'minesweeper'
  | 'solitaire'
  | 'freecell'
  | 'hearts'
  | 'pinball'
  | 'programs'
  | 'documents'
  | 'settings'
  | 'find'
  | 'help'
  | 'run'
  | 'logoff'
  | 'shutdown'
  | 'windows-flag'
  | 'display'
  | 'mouse'
  | 'keyboard'
  | 'sounds'
  | 'datetime'
  | 'regional'
  | 'system'
  | 'add-remove'
  | 'internet-options'
  | 'taskbar-props'
  | 'msg-error'
  | 'msg-warning'
  | 'msg-info'
  | 'msg-question'
  | 'mail'
  | 'users'
  | 'ai-robot'
  | 'cloud-drive'
  | 'winamp'
  | 'games-folder'
  | 'online-arcade'
  | 'spider'
  | 'snake'
  | 'tetris'
  | 'sticky-note'
  | 'task-manager'
  | 'sheep';

export type VfsNodeType = 'drive' | 'folder' | 'file';

export interface VfsNode {
  id: string;
  name: string;
  parentId: string | null;
  type: VfsNodeType;
  mimeType?: string;
  content?: string; // text content or data URL for images/audio
  size: number;
  createdAt: number;
  updatedAt: number;
  readonly?: boolean;
  hidden?: boolean;
  trashed?: boolean;
  originalParentId?: string | null;
  originalName?: string;
  icon?: IconName;
  appId?: AppId;
}

export interface DesktopIconItem {
  id: string;
  label: string;
  icon: IconName;
  appId: AppId;
  x: number;
  y: number;
  params?: WindowLaunchParams;
  system?: boolean;
  vfsId?: string;
  customIconUrl?: string;
}

export interface ContextMenuItem {
  id?: string;
  label?: string;
  icon?: IconName;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  bold?: boolean;
  separator?: boolean;
  onClick?: () => void;
  submenu?: ContextMenuItem[];
}

export type BootPhase =
  | 'booting'
  | 'setup'
  | 'desktop'
  | 'shutting_down'
  | 'shutdown_complete'
  | 'logged_off';

export type DialogType =
  | 'message'
  | 'run'
  | 'shutdown'
  | 'logoff'
  | 'about'
  | 'properties'
  | 'rename'
  | 'delete-confirm'
  | 'find'
  | 'file-open'
  | 'file-save';

export interface DialogInstance {
  id: string;
  type: DialogType;
  title: string;
  message?: string;
  icon?: IconName;
  severity?: 'error' | 'warning' | 'info' | 'question';
  buttons?: Array<{
    label: string;
    primary?: boolean;
    value: string;
  }>;
  onResolve?: (result: unknown) => void;
  data?: Record<string, unknown>;
}

export type WindowsEditionId = 'win98' | 'win2000' | 'win7' | 'win10' | 'win11';

export type IconPackId = 'win98' | 'win2000' | 'win7' | 'win10' | 'win11' | 'custom';

export interface SystemPreferences {
  windowsEdition: WindowsEditionId;
  wallpaperId: string;
  wallpaperMode: 'fill' | 'center' | 'tile';
  desktopColor: string;
  colorSchemeId: string;
  screenSaver: 'none' | 'starfield' | 'mystify' | 'marquee' | 'pipes' | 'flowerbox';
  screenSaverWaitMinutes: number;
  screenSaverText: string;
  desktopSheepEnabled?: boolean;
  showBootSequence: boolean;
  showWelcomeOnStart: boolean;
  soundEnabled: boolean;
  soundScheme: 'windows-standard' | 'silent' | 'retro-beeps';
  masterVolume: number; // 0 to 1
  waveVolume: number;
  synthVolume: number;
  cdVolume: number;
  muted: boolean;
  taskbarPosition: 'bottom' | 'top';
  taskbarAutoHide: boolean;
  taskbarShowClock: boolean;
  taskbarSmallIcons: boolean;
  mouseDoubleClickMs: number;
  mouseSpeed: number;
  keyboardRepeatRate: number;
  keyboardRepeatDelay: number;
  regionalFormat: string;
  computerName: string;
  userName: string;
  internetHomeUrl: string;
  dateOffsetMs: number;
  iconSize: 'normal' | 'large';
  iconPack: IconPackId;
  crtEffect: boolean;
}

export interface AppDefinition {
  appId: AppId;
  title: string;
  icon: IconName;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  resizable: boolean;
  maximizable: boolean;
  minimizable: boolean;
  singleInstance?: boolean;
}
