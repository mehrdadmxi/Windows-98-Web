import { AppId, IconName, VfsNode } from '../types/os';
import { getProfileDbName } from '../utils/userProfiles';

const DB_NAME = 'Win98WebEditionVFS';
const DB_VERSION = 1;
const STORE_NAME = 'nodes';

function createSeedNodes(): VfsNode[] {
  const now = Date.now();
  const nodes: VfsNode[] = [
    // Root Drive C:
    {
      id: 'drive-c',
      name: 'C:',
      parentId: null,
      type: 'drive',
      size: 0,
      createdAt: now - 86400000 * 30,
      updatedAt: now - 86400000 * 30,
      icon: 'drive-c',
    },
    // Top-level directories
    { id: 'dir-windows', name: 'Windows', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-win-system', name: 'System', parentId: 'dir-windows', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-win-media', name: 'Media', parentId: 'dir-windows', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-progfiles', name: 'Program Files', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-pf-accessories', name: 'Accessories', parentId: 'dir-progfiles', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-pf-ie', name: 'Internet Explorer', parentId: 'dir-progfiles', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-pf-oe', name: 'Outlook Express', parentId: 'dir-progfiles', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-mydocs', name: 'My Documents', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'my-documents' },
    { id: 'dir-desktop', name: 'Desktop', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-games', name: 'Games', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-mypics', name: 'My Pictures', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-mymusic', name: 'My Music', parentId: 'drive-c', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },
    { id: 'dir-projects', name: 'Projects', parentId: 'dir-mydocs', type: 'folder', size: 0, createdAt: now, updatedAt: now, icon: 'folder' },

    // Sample Documents in My Documents
    {
      id: 'file-welcome',
      name: 'Welcome.txt',
      parentId: 'dir-mydocs',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `Welcome to Windows 98 Web Edition!
====================================

Thank you for exploring this browser-based Windows 98 desktop simulator.

Quick Tips:
- Double-click desktop icons to open applications.
- Right-click the desktop to arrange icons, refresh, or change wallpaper.
- Use the Start menu to launch Accessories, Games, Control Panel, and more.
- Files you save in Notepad, WordPad, or Paint persist in your browser
  using IndexedDB.
- Try the MS-DOS Prompt for classic commands like dir, cd, tree, type, mkdir.
- Press Alt+Tab to switch between open windows, or Escape to close menus.

Have fun computing like it's 1998!`,
      size: 625,
      createdAt: now - 3600000 * 12,
      updatedAt: now - 3600000 * 2,
    },
    {
      id: 'file-readme',
      name: 'Readme.txt',
      parentId: 'dir-mydocs',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `WINDOWS 98 WEB EDITION - RELEASE NOTES
--------------------------------------

Version: 4.10.1998 (Web Edition)
Storage: Local IndexedDB Virtual File System (C:\\)

Included Applications:
  * My Computer & Windows Explorer
  * Notepad & WordPad
  * Paint (pixel canvas editor)
  * Calculator & Character Map
  * MS-DOS Prompt
  * Internet Explorer (with built-in retro web pages)
  * Outlook Express (local mailbox simulator)
  * Media Player & Sound Recorder
  * Volume Control & Control Panel

Included Games:
  * Minesweeper
  * Solitaire (Klondike)
  * FreeCell
  * Hearts
  * 3D Pinball`,
      size: 590,
      createdAt: now - 3600000 * 24,
      updatedAt: now - 3600000 * 18,
    },
    {
      id: 'file-journal',
      name: 'My First Journal.rtf',
      parentId: 'dir-mydocs',
      type: 'file',
      mimeType: 'text/html',
      icon: 'file-doc',
      appId: 'wordpad',
      content: `<h2><b>Summer 1998 Notes</b></h2><p>Today I tried out the new <i>Windows 98</i> desktop! The teal background and beveled window frames look crisp on the CRT monitor.</p><p><u>To-do list:</u></p><p>• Beat my best Expert time in Minesweeper</p><p>• Draw a sunset in Paint and save it to My Pictures</p><p>• Organize project notes in My Documents</p>`,
      size: 368,
      createdAt: now - 3600000 * 5,
      updatedAt: now - 3600000 * 4,
    },
    {
      id: 'file-todo',
      name: 'Checklist.txt',
      parentId: 'dir-projects',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `Project Checklist
-----------------
[x] Set up virtual drive C:\\
[x] Configure classic teal desktop
[x] Install classic card games
[ ] Beat Solitaire in under 2 minutes
[ ] Set a custom wallpaper in Control Panel`,
      size: 204,
      createdAt: now - 3600000 * 8,
      updatedAt: now - 3600000 * 8,
    },
    {
      id: 'file-winini',
      name: 'WIN.INI',
      parentId: 'dir-windows',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `; for 16-bit app support
[windows]
load=
run=
NullPort=None

[Desktop]
Wallpaper=(None)
TileWallpaper=0
ScreenSaveActive=1

[intl]
iCountry=1
sCurrency=$`,
      size: 148,
      createdAt: now - 86400000 * 10,
      updatedAt: now - 86400000 * 10,
    },
    {
      id: 'file-autoexec',
      name: 'AUTOEXEC.BAT',
      parentId: 'drive-c',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `@ECHO OFF
PATH=C:\\WINDOWS;C:\\WINDOWS\\COMMAND
PROMPT $P$G
ECHO Windows 98 Web Edition Ready.`,
      size: 89,
      createdAt: now - 86400000 * 30,
      updatedAt: now - 86400000 * 30,
    },
    {
      id: 'file-configsys',
      name: 'CONFIG.SYS',
      parentId: 'drive-c',
      type: 'file',
      mimeType: 'text/plain',
      icon: 'file-text',
      appId: 'notepad',
      content: `FILES=40
BUFFERS=20
DOS=HIGH,UMB`,
      size: 36,
      createdAt: now - 86400000 * 30,
      updatedAt: now - 86400000 * 30,
    },
    {
      id: 'file-homepage',
      name: 'index.html',
      parentId: 'dir-pf-ie',
      type: 'file',
      mimeType: 'text/html',
      icon: 'file-html',
      appId: 'ie',
      content: `<html><body><h1>Welcome to Internet Explorer</h1><p>Explore the retro web from your desktop.</p></body></html>`,
      size: 108,
      createdAt: now - 86400000 * 15,
      updatedAt: now - 86400000 * 15,
    },
    // Sample images in My Pictures (linking to generated wallpapers)
    {
      id: 'file-pic-bliss',
      name: 'Meadow_Bliss.jpg',
      parentId: 'dir-mypics',
      type: 'file',
      mimeType: 'image/jpeg',
      icon: 'file-image',
      appId: 'paint',
      content: '/src/assets/images/wallpaper_bliss_1797614394892.jpg',
      size: 148200,
      createdAt: now - 86400000 * 6,
      updatedAt: now - 86400000 * 6,
    },
    {
      id: 'file-pic-clouds',
      name: 'Clouds.jpg',
      parentId: 'dir-mypics',
      type: 'file',
      mimeType: 'image/jpeg',
      icon: 'file-image',
      appId: 'paint',
      content: '/src/assets/images/wallpaper_clouds_1797614394549.jpg',
      size: 121400,
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000 * 5,
    },
    {
      id: 'file-pic-space',
      name: 'Deep_Space.jpg',
      parentId: 'dir-mypics',
      type: 'file',
      mimeType: 'image/jpeg',
      icon: 'file-image',
      appId: 'paint',
      content: '/src/assets/images/wallpaper_space_1797614395423.jpg',
      size: 136800,
      createdAt: now - 86400000 * 4,
      updatedAt: now - 86400000 * 4,
    },
    // Music placeholders (playable via built-in Media Player synth tracks)
    {
      id: 'file-music-1',
      name: 'Midnight_Synth.mid',
      parentId: 'dir-mymusic',
      type: 'file',
      mimeType: 'audio/midi',
      icon: 'file-audio',
      appId: 'media-player',
      content: 'track:midnight',
      size: 42180,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 3,
    },
    {
      id: 'file-music-2',
      name: 'Canyon_Breeze.mid',
      parentId: 'dir-mymusic',
      type: 'file',
      mimeType: 'audio/midi',
      icon: 'file-audio',
      appId: 'media-player',
      content: 'track:canyon',
      size: 38910,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 3,
    },
    {
      id: 'file-music-3',
      name: 'Startup_Chime.wav',
      parentId: 'dir-win-media',
      type: 'file',
      mimeType: 'audio/wav',
      icon: 'file-audio',
      appId: 'media-player',
      content: 'track:startup',
      size: 64200,
      createdAt: now - 86400000 * 20,
      updatedAt: now - 86400000 * 20,
    },
    // Games shortcuts in C:\Games
    { id: 'file-game-online', name: 'OnlineArcade.exe', parentId: 'dir-games', type: 'file', icon: 'online-arcade', appId: 'online-arcade', size: 114688, createdAt: now, updatedAt: now },
    { id: 'file-game-mine', name: 'Minesweeper.exe', parentId: 'dir-games', type: 'file', icon: 'minesweeper', appId: 'minesweeper', size: 28672, createdAt: now, updatedAt: now },
    { id: 'file-game-sol', name: 'Solitaire.exe', parentId: 'dir-games', type: 'file', icon: 'solitaire', appId: 'solitaire', size: 51200, createdAt: now, updatedAt: now },
    { id: 'file-game-spider', name: 'SpiderSolitaire.exe', parentId: 'dir-games', type: 'file', icon: 'spider', appId: 'spider-solitaire', size: 65536, createdAt: now, updatedAt: now },
    { id: 'file-game-free', name: 'FreeCell.exe', parentId: 'dir-games', type: 'file', icon: 'freecell', appId: 'freecell', size: 46080, createdAt: now, updatedAt: now },
    { id: 'file-game-hearts', name: 'Hearts.exe', parentId: 'dir-games', type: 'file', icon: 'hearts', appId: 'hearts', size: 62464, createdAt: now, updatedAt: now },
    { id: 'file-game-pinball', name: 'Pinball.exe', parentId: 'dir-games', type: 'file', icon: 'pinball', appId: 'pinball', size: 98304, createdAt: now, updatedAt: now },
    { id: 'file-game-tetris', name: 'Tetris98.exe', parentId: 'dir-games', type: 'file', icon: 'tetris', appId: 'tetris', size: 49152, createdAt: now, updatedAt: now },
    { id: 'file-game-snake', name: 'Snake98.exe', parentId: 'dir-games', type: 'file', icon: 'snake', appId: 'snake', size: 40960, createdAt: now, updatedAt: now },
  ];
  return nodes;
}

class VirtualFileSystem {
  private db: IDBDatabase | null = null;
  private cache: Map<string, VfsNode> = new Map();
  private initPromise: Promise<void> | null = null;
  private listeners: Set<() => void> = new Set();
  private currentDbName = getProfileDbName(DB_NAME);

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._init();
    return this.initPromise;
  }

  public async switchProfile(profileId: string): Promise<void> {
    const nextDbName = getProfileDbName(DB_NAME, profileId);
    if (this.db && this.currentDbName === nextDbName) {
      this.emit();
      return;
    }
    try {
      this.db?.close();
    } catch {}
    this.db = null;
    this.cache.clear();
    this.currentDbName = nextDbName;
    this.initPromise = this._init();
    return this.initPromise;
  }

  private async _init(): Promise<void> {
    try {
      const dbName = this.currentDbName;
      this.db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(dbName, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const existing = await this.loadAllFromDB();
      if (existing.length === 0) {
        const seeds = createSeedNodes();
        await this.putManyDB(seeds);
        seeds.forEach((n) => this.cache.set(n.id, n));
      } else {
        existing.forEach((n) => this.cache.set(n.id, n));
        if (this.cache.has('dir-games')) {
          const missingGames = createSeedNodes().filter(
            (n) => n.parentId === 'dir-games' && !this.cache.has(n.id)
          );
          if (missingGames.length > 0) {
            await this.putManyDB(missingGames);
            missingGames.forEach((n) => this.cache.set(n.id, n));
          }
        }
      }
    } catch {
      // Fallback to in-memory seed if IndexedDB is blocked
      const seeds = createSeedNodes();
      seeds.forEach((n) => this.cache.set(n.id, n));
    }
    this.emit();
  }

  private loadAllFromDB(): Promise<VfsNode[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) return resolve([]);
      const tx = this.db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as VfsNode[]);
      req.onerror = () => reject(req.error);
    });
  }

  private putDB(node: VfsNode): Promise<void> {
    return new Promise((resolve) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(node);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  private putManyDB(nodes: VfsNode[]): Promise<void> {
    return new Promise((resolve) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      nodes.forEach((n) => store.put(n));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  private deleteDB(id: string): Promise<void> {
    return new Promise((resolve) => {
      if (!this.db) return resolve();
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  public getNode(id: string): VfsNode | undefined {
    return this.cache.get(id);
  }

  public getAllNodes(): VfsNode[] {
    return Array.from(this.cache.values());
  }

  public getChildren(parentId: string | null, includeTrashed = false): VfsNode[] {
    return Array.from(this.cache.values())
      .filter((n) => n.parentId === parentId && (includeTrashed ? true : !n.trashed))
      .sort((a, b) => {
        if (a.type === 'folder' && b.type !== 'folder') return -1;
        if (a.type !== 'folder' && b.type === 'folder') return 1;
        return a.name.localeCompare(b.name);
      });
  }

  public getTrashed(): VfsNode[] {
    return Array.from(this.cache.values())
      .filter((n) => n.trashed)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public getPath(nodeId: string): string {
    const parts: string[] = [];
    let current = this.cache.get(nodeId);
    let safety = 0;
    while (current && safety++ < 40) {
      parts.unshift(current.name);
      current = current.parentId ? this.cache.get(current.parentId) : undefined;
    }
    if (parts.length === 0) return 'C:\\';
    if (parts.length === 1 && parts[0].endsWith(':')) return parts[0] + '\\';
    return parts.join('\\');
  }

  public resolvePath(rawPath: string): VfsNode | undefined {
    const cleaned = rawPath.trim().replace(/\//g, '\\').replace(/\\+$/g, '');
    if (!cleaned || cleaned.toUpperCase() === 'C:') {
      return this.cache.get('drive-c');
    }
    const parts = cleaned.split('\\').filter(Boolean);
    let current = this.cache.get('drive-c');
    let startIdx = 0;
    if (parts[0]?.toUpperCase() === 'C:') {
      startIdx = 1;
    }
    for (let i = startIdx; i < parts.length; i++) {
      if (!current) return undefined;
      const seg = parts[i];
      if (seg === '.') continue;
      if (seg === '..') {
        current = current.parentId ? this.cache.get(current.parentId) : this.cache.get('drive-c');
        continue;
      }
      const next = this.getChildren(current.id).find(
        (c) => c.name.toLowerCase() === seg.toLowerCase()
      );
      if (!next) return undefined;
      current = next;
    }
    return current;
  }

  public inferFileMeta(name: string): { icon: IconName; mimeType: string; appId: AppId } {
    const lower = name.toLowerCase();
    if (lower.endsWith('.txt') || lower.endsWith('.ini') || lower.endsWith('.bat') || lower.endsWith('.sys') || lower.endsWith('.log') || lower.endsWith('.md')) {
      return { icon: 'file-text', mimeType: 'text/plain', appId: 'notepad' };
    }
    if (lower.endsWith('.rtf') || lower.endsWith('.doc') || lower.endsWith('.wpd')) {
      return { icon: 'file-doc', mimeType: 'text/html', appId: 'wordpad' };
    }
    if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.bmp') || lower.endsWith('.gif')) {
      return { icon: 'file-image', mimeType: 'image/png', appId: 'paint' };
    }
    if (lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.mid') || lower.endsWith('.ogg')) {
      return { icon: 'file-audio', mimeType: 'audio/mpeg', appId: 'media-player' };
    }
    if (lower.endsWith('.htm') || lower.endsWith('.html')) {
      return { icon: 'file-html', mimeType: 'text/html', appId: 'ie' };
    }
    if (lower.endsWith('.exe')) {
      return { icon: 'file-exe', mimeType: 'application/octet-stream', appId: 'cmd' };
    }
    return { icon: 'file-unknown', mimeType: 'application/octet-stream', appId: 'notepad' };
  }

  private uniqueName(parentId: string | null, desiredName: string): string {
    const existing = new Set(
      this.getChildren(parentId).map((n) => n.name.toLowerCase())
    );
    if (!existing.has(desiredName.toLowerCase())) return desiredName;
    const dotIdx = desiredName.lastIndexOf('.');
    const base = dotIdx > 0 ? desiredName.slice(0, dotIdx) : desiredName;
    const ext = dotIdx > 0 ? desiredName.slice(dotIdx) : '';
    let i = 2;
    while (existing.has(`${base} (${i})${ext}`.toLowerCase())) i++;
    return `${base} (${i})${ext}`;
  }

  public async createFolder(parentId: string, name: string): Promise<VfsNode> {
    const finalName = this.uniqueName(parentId, name.trim() || 'New Folder');
    const now = Date.now();
    const node: VfsNode = {
      id: `folder-${now}-${Math.random().toString(36).slice(2, 7)}`,
      name: finalName,
      parentId,
      type: 'folder',
      size: 0,
      createdAt: now,
      updatedAt: now,
      icon: 'folder',
    };
    this.cache.set(node.id, node);
    await this.putDB(node);
    this.emit();
    return node;
  }

  public async createFile(
    parentId: string,
    name: string,
    content = '',
    mimeType?: string,
    appId?: AppId,
    icon?: IconName
  ): Promise<VfsNode> {
    const finalName = this.uniqueName(parentId, name.trim() || 'New Text Document.txt');
    const meta = this.inferFileMeta(finalName);
    const now = Date.now();
    const node: VfsNode = {
      id: `file-${now}-${Math.random().toString(36).slice(2, 7)}`,
      name: finalName,
      parentId,
      type: 'file',
      content,
      mimeType: mimeType || meta.mimeType,
      appId: appId || meta.appId,
      icon: icon || meta.icon,
      size: content.length,
      createdAt: now,
      updatedAt: now,
    };
    this.cache.set(node.id, node);
    await this.putDB(node);
    this.emit();
    return node;
  }

  public async writeFileContent(nodeId: string, content: string): Promise<VfsNode | undefined> {
    const node = this.cache.get(nodeId);
    if (!node || node.type !== 'file') return undefined;
    const updated: VfsNode = {
      ...node,
      content,
      size: content.length,
      updatedAt: Date.now(),
    };
    this.cache.set(nodeId, updated);
    await this.putDB(updated);
    this.emit();
    return updated;
  }

  public async rename(nodeId: string, newName: string): Promise<VfsNode | undefined> {
    const node = this.cache.get(nodeId);
    if (!node || node.type === 'drive') return undefined;
    const trimmed = newName.trim();
    if (!trimmed) return undefined;
    const meta = node.type === 'file' ? this.inferFileMeta(trimmed) : undefined;
    const updated: VfsNode = {
      ...node,
      name: trimmed,
      updatedAt: Date.now(),
      ...(meta && !node.appId ? { icon: meta.icon, mimeType: meta.mimeType, appId: meta.appId } : {}),
    };
    this.cache.set(nodeId, updated);
    await this.putDB(updated);
    this.emit();
    return updated;
  }

  public async moveToTrash(nodeId: string): Promise<void> {
    const node = this.cache.get(nodeId);
    if (!node || node.type === 'drive') return;
    const updated: VfsNode = {
      ...node,
      trashed: true,
      originalParentId: node.parentId,
      originalName: node.name,
      updatedAt: Date.now(),
    };
    this.cache.set(nodeId, updated);
    await this.putDB(updated);
    this.emit();
  }

  public async restoreFromTrash(nodeId: string): Promise<void> {
    const node = this.cache.get(nodeId);
    if (!node || !node.trashed) return;
    const parentId =
      node.originalParentId && this.cache.has(node.originalParentId)
        ? node.originalParentId
        : 'dir-mydocs';
    const updated: VfsNode = {
      ...node,
      trashed: false,
      parentId,
      updatedAt: Date.now(),
    };
    this.cache.set(nodeId, updated);
    await this.putDB(updated);
    this.emit();
  }

  private collectDescendants(nodeId: string): string[] {
    const ids = [nodeId];
    for (const child of Array.from(this.cache.values())) {
      if (child.parentId === nodeId) {
        ids.push(...this.collectDescendants(child.id));
      }
    }
    return ids;
  }

  public async permanentDelete(nodeId: string): Promise<void> {
    const ids = this.collectDescendants(nodeId);
    for (const id of ids) {
      this.cache.delete(id);
      await this.deleteDB(id);
    }
    this.emit();
  }

  public async emptyRecycleBin(): Promise<number> {
    const trashed = this.getTrashed();
    for (const node of trashed) {
      await this.permanentDelete(node.id);
    }
    return trashed.length;
  }

  public async copyNode(nodeId: string, targetParentId: string): Promise<VfsNode | undefined> {
    const src = this.cache.get(nodeId);
    if (!src || src.type === 'drive') return undefined;
    const cloneRecursive = async (n: VfsNode, parentId: string): Promise<VfsNode> => {
      const now = Date.now();
      const newName = this.uniqueName(parentId, n.name);
      const copy: VfsNode = {
        ...n,
        id: `${n.type}-${now}-${Math.random().toString(36).slice(2, 7)}`,
        parentId,
        name: newName,
        trashed: false,
        createdAt: now,
        updatedAt: now,
      };
      this.cache.set(copy.id, copy);
      await this.putDB(copy);
      if (n.type === 'folder') {
        for (const ch of this.getChildren(n.id)) {
          await cloneRecursive(ch, copy.id);
        }
      }
      return copy;
    };
    const result = await cloneRecursive(src, targetParentId);
    this.emit();
    return result;
  }

  public async moveNode(nodeId: string, targetParentId: string): Promise<VfsNode | undefined> {
    const src = this.cache.get(nodeId);
    if (!src || src.type === 'drive') return undefined;
    const descendants = this.collectDescendants(nodeId);
    if (descendants.includes(targetParentId)) return undefined; // prevent cycle
    const updated: VfsNode = {
      ...src,
      parentId: targetParentId,
      name: this.uniqueName(targetParentId, src.name),
      trashed: false,
      updatedAt: Date.now(),
    };
    this.cache.set(nodeId, updated);
    await this.putDB(updated);
    this.emit();
    return updated;
  }

  public search(query: string, rootId = 'drive-c'): VfsNode[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const allowed = new Set(this.collectDescendants(rootId));
    return Array.from(this.cache.values()).filter(
      (n) =>
        !n.trashed &&
        n.type !== 'drive' &&
        allowed.has(n.id) &&
        (n.name.toLowerCase().includes(q) || (n.content && n.content.toLowerCase().includes(q)))
    );
  }

  public getTotalUsedBytes(): number {
    let total = 0;
    for (const n of this.cache.values()) {
      if (n.type === 'file') total += n.size || 0;
    }
    return total;
  }

  public getRecentDocuments(limit = 8): VfsNode[] {
    return Array.from(this.cache.values())
      .filter((n) => n.type === 'file' && !n.trashed && n.parentId !== 'dir-games')
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
  }

  public formatTree(nodeId = 'drive-c', prefix = ''): string[] {
    const lines: string[] = [];
    const node = this.cache.get(nodeId);
    if (!node) return lines;
    if (prefix === '') lines.push(this.getPath(nodeId));
    const children = this.getChildren(nodeId);
    children.forEach((child, idx) => {
      const isLast = idx === children.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      lines.push(`${prefix}${connector}${child.name}`);
      if (child.type === 'folder') {
        const nextPrefix = prefix + (isLast ? '    ' : '│   ');
        lines.push(...this.formatTree(child.id, nextPrefix));
      }
    });
    return lines;
  }

  public formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} bytes`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}

export const vfs = new VirtualFileSystem();
