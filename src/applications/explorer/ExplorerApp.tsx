import React, { useMemo, useState } from 'react';
import { VfsNode, WindowInstance } from '../../types/os';
import { vfs } from '../../filesystem/vfs';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { soundEngine } from '../../utils/sounds';

interface ExplorerAppProps {
  win: WindowInstance;
  mode: 'my-computer' | 'explorer' | 'recycle-bin';
}

export const ExplorerApp: React.FC<ExplorerAppProps> = ({ win, mode }) => {
  const vfsVersion = useOSStore((s) => s.vfsVersion);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const vfsClipboard = useOSStore((s) => s.vfsClipboard);
  const setVfsClipboard = useOSStore((s) => s.setVfsClipboard);
  const openApp = useOSStore((s) => s.openApp);
  const openDialog = useOSStore((s) => s.openDialog);
  const showContextMenu = useOSStore((s) => s.showContextMenu);
  const showMessage = useOSStore((s) => s.showMessage);
  const setRecycleBinHasItems = useOSStore((s) => s.setRecycleBinHasItems);
  const updateWindowTitle = useOSStore((s) => s.updateWindowTitle);
  const iconPack = useOSStore((s) => s.preferences.iconPack);
  const useWin2k = iconPack !== 'win98';

  const initialNode =
    mode === 'my-computer'
      ? null
      : mode === 'recycle-bin'
        ? '__recycle__'
        : vfs.resolvePath(win.params?.path || 'C:\\')?.id || 'drive-c';

  const [history, setHistory] = useState<Array<string | null>>([initialNode]);
  const [histIdx, setHistIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'icons' | 'list' | 'details'>(
    mode === 'explorer' || mode === 'recycle-bin' ? 'details' : 'icons'
  );
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'type' | 'date'>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState('');
  const [addressFocused, setAddressFocused] = useState(false);
  const [addressMenuOpen, setAddressMenuOpen] = useState(false);

  const currentId = history[histIdx];
  const showTree = mode === 'explorer';

  const navigateTo = (id: string | null) => {
    const nextHist = history.slice(0, histIdx + 1);
    nextHist.push(id);
    setHistory(nextHist);
    setHistIdx(nextHist.length - 1);
    setSelectedId(null);

    if (id === null) {
      updateWindowTitle(win.id, 'My Computer', 'my-computer');
    } else if (id === '__recycle__') {
      updateWindowTitle(win.id, 'Recycle Bin', vfs.getTrashed().length > 0 ? 'recycle-bin-full' : 'recycle-bin-empty');
    } else {
      const node = vfs.getNode(id);
      if (node) updateWindowTitle(win.id, mode === 'explorer' ? `Exploring - ${vfs.getPath(id)}` : node.name, node.icon || 'folder');
    }
  };

  const displayAddress =
    currentId === null
      ? 'My Computer'
      : currentId === '__recycle__'
        ? 'Recycle Bin'
        : vfs.getPath(currentId);

  const items = useMemo(() => {
    void vfsVersion;
    if (currentId === null) return [];
    const list = currentId === '__recycle__' ? vfs.getTrashed() : vfs.getChildren(currentId);
    return [...list].sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      let cmp = 0;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'size') cmp = a.size - b.size;
      else if (sortBy === 'type') cmp = a.type.localeCompare(b.type);
      else cmp = a.updatedAt - b.updatedAt;
      return sortAsc ? cmp : -cmp;
    });
  }, [currentId, vfsVersion, sortBy, sortAsc]);

  const usedBytes = vfs.getTotalUsedBytes();
  const virtualCapacity = 2 * 1024 * 1024 * 1024; // 2 GB simulated drive

  const openNode = (node: VfsNode) => {
    if (currentId === '__recycle__') {
      showMessage({
        title: node.name,
        message: 'Restore this item before opening it.',
        severity: 'info',
        buttons: [
          { label: 'Restore', primary: true, value: 'restore' },
          { label: 'Cancel', value: 'cancel' },
        ],
        onResolve: async (val) => {
          if (val === 'restore') {
            await vfs.restoreFromTrash(node.id);
            setRecycleBinHasItems(vfs.getTrashed().length > 0);
            bumpVfsVersion();
          }
        },
      });
      return;
    }
    if (node.type === 'drive' || node.type === 'folder') {
      navigateTo(node.id);
    } else {
      const app = node.appId || 'notepad';
      openApp(app, { fileId: node.id, title: `${node.name} - ${app}`, content: node.content });
    }
  };

  const handleDelete = async (node: VfsNode) => {
    if (node.type === 'drive') return;
    if (currentId === '__recycle__') {
      openDialog({
        type: 'delete-confirm',
        title: 'Confirm File Delete',
        message: `Are you sure you want to permanently delete "${node.name}"?`,
        onResolve: async (ok) => {
          if (!ok) return;
          await vfs.permanentDelete(node.id);
          setRecycleBinHasItems(vfs.getTrashed().length > 0);
          bumpVfsVersion();
          setSelectedId(null);
        },
      });
    } else {
      openDialog({
        type: 'delete-confirm',
        title: 'Confirm File Delete',
        message: `Are you sure you want to send "${node.name}" to the Recycle Bin?`,
        onResolve: async (ok) => {
          if (!ok) return;
          await vfs.moveToTrash(node.id);
          soundEngine.play('recycle');
          setRecycleBinHasItems(true);
          bumpVfsVersion();
          setSelectedId(null);
        },
      });
    }
  };

  const handlePaste = async () => {
    if (!vfsClipboard || !currentId || currentId === '__recycle__') return;
    for (const nid of vfsClipboard.nodeIds) {
      if (vfsClipboard.mode === 'copy') await vfs.copyNode(nid, currentId);
      else await vfs.moveNode(nid, currentId);
    }
    if (vfsClipboard.mode === 'cut') setVfsClipboard(null);
    bumpVfsVersion();
  };

  const handleRename = (node: VfsNode) => {
    openDialog({
      type: 'rename',
      title: `Rename ${node.name}`,
      icon: node.icon || 'folder',
      data: { initialName: node.name },
      onResolve: async (newName) => {
        if (typeof newName === 'string') {
          await vfs.rename(node.id, newName);
          bumpVfsVersion();
        }
      },
    });
  };

  const showProperties = (node: VfsNode) => {
    openDialog({
      type: 'properties',
      title: `${node.name} Properties`,
      icon: node.icon || 'folder',
      data: {
        name: node.name,
        icon: node.icon || (node.type === 'folder' ? 'folder' : 'file-text'),
        type: node.type === 'folder' ? 'File Folder' : node.mimeType || 'File',
        location: node.parentId ? vfs.getPath(node.parentId) : 'C:\\',
        size: node.type === 'folder' ? `${vfs.getChildren(node.id).length} items` : vfs.formatSize(node.size),
        modified: new Date(node.updatedAt).toLocaleString(),
      },
    });
  };

  const handleItemContextMenu = (e: React.MouseEvent, node: VfsNode) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(node.id);
    if (currentId === '__recycle__') {
      showContextMenu(e.clientX, e.clientY, [
        {
          label: 'Restore',
          bold: true,
          onClick: async () => {
            await vfs.restoreFromTrash(node.id);
            setRecycleBinHasItems(vfs.getTrashed().length > 0);
            bumpVfsVersion();
          },
        },
        { label: 'Delete', onClick: () => handleDelete(node) },
        { separator: true },
        { label: 'Properties', onClick: () => showProperties(node) },
      ]);
      return;
    }
    showContextMenu(e.clientX, e.clientY, [
      { label: 'Open', bold: true, onClick: () => openNode(node) },
      { separator: true },
      { label: 'Cut', onClick: () => setVfsClipboard({ mode: 'cut', nodeIds: [node.id] }) },
      { label: 'Copy', onClick: () => setVfsClipboard({ mode: 'copy', nodeIds: [node.id] }) },
      { separator: true },
      { label: 'Delete', onClick: () => handleDelete(node) },
      { label: 'Rename', onClick: () => handleRename(node) },
      { separator: true },
      { label: 'Properties', onClick: () => showProperties(node) },
    ]);
  };

  const handleEmptySpaceContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!currentId || currentId === '__recycle__') return;
    showContextMenu(e.clientX, e.clientY, [
      {
        label: 'View',
        submenu: [
          { label: 'Large Icons', checked: viewMode === 'icons', onClick: () => setViewMode('icons') },
          { label: 'List', checked: viewMode === 'list', onClick: () => setViewMode('list') },
          { label: 'Details', checked: viewMode === 'details', onClick: () => setViewMode('details') },
        ],
      },
      { separator: true },
      { label: 'Paste', disabled: !vfsClipboard, onClick: handlePaste },
      { separator: true },
      {
        label: 'New',
        submenu: [
          {
            label: 'Folder',
            icon: 'folder',
            onClick: async () => {
              const f = await vfs.createFolder(currentId, 'New Folder');
              bumpVfsVersion();
              setSelectedId(f.id);
            },
          },
          {
            label: 'Text Document',
            icon: 'file-text',
            onClick: async () => {
              const f = await vfs.createFile(currentId, 'New Text Document.txt', '');
              bumpVfsVersion();
              setSelectedId(f.id);
            },
          },
        ],
      },
    ]);
  };

  const handleDropOnFolder = async (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const draggedId = e.dataTransfer.getData('text/win98-vfs-id');
    if (!draggedId || draggedId === targetFolderId) return;
    if (targetFolderId === '__recycle__') {
      await vfs.moveToTrash(draggedId);
      soundEngine.play('recycle');
      setRecycleBinHasItems(true);
      bumpVfsVersion();
      return;
    }
    const moved = await vfs.moveNode(draggedId, targetFolderId);
    if (moved) {
      soundEngine.play('click');
      bumpVfsVersion();
    }
  };

  const renderTree = (parentId: string, depth = 0): React.ReactNode => {
    const folders = vfs.getChildren(parentId).filter((n) => n.type === 'folder');
    return folders.map((f) => (
      <div key={f.id}>
        <button
          type="button"
          onClick={() => navigateTo(f.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleDropOnFolder(e, f.id)}
          className={`w-full flex items-center gap-1 px-1 py-[2px] text-left whitespace-nowrap ${
            currentId === f.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
          }`}
          style={{ paddingLeft: depth * 12 + 12 }}
        >
          <Win98Icon name={currentId === f.id ? 'folder-open' : (f.icon || 'folder')} size={14} />
          <span className="truncate">{f.name}</span>
        </button>
        {renderTree(f.id, depth + 1)}
      </div>
    ));
  };

  const selectedNode = selectedId ? vfs.getNode(selectedId) : undefined;
  const currentIcon =
    currentId === null
      ? 'my-computer'
      : currentId === '__recycle__'
        ? (vfs.getTrashed().length > 0 ? 'recycle-bin-full' : 'recycle-bin-empty')
        : vfs.getNode(currentId)?.icon || 'folder';

  const toolbarBtnClass = (disabled?: boolean) =>
    `win98-flat-btn flex flex-col items-center justify-center px-[6px] py-[2px] min-w-[44px] h-[38px] text-[10px] leading-tight shrink-0 ${
      disabled ? 'opacity-45 pointer-events-none grayscale' : ''
    }`;

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0" onPointerDown={() => setAddressMenuOpen(false)}>
      {/* Rebar Band 1: Menu Bar + Windows Flag Throbber */}
      <div className="flex items-center border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0 pl-[2px]">
        <div className="win98-rebar-grip mr-[2px] h-[16px]" />
        <div className="flex-1 min-w-0">
          <AppMenuBar
            sections={[
              {
                label: 'File',
                items: [
                  {
                    label: 'New Folder',
                    disabled: !currentId || currentId === '__recycle__',
                    onClick: async () => {
                      if (currentId && currentId !== '__recycle__') {
                        await vfs.createFolder(currentId, 'New Folder');
                        bumpVfsVersion();
                      }
                    },
                  },
                  {
                    label: 'New Text File',
                    disabled: !currentId || currentId === '__recycle__',
                    onClick: async () => {
                      if (currentId && currentId !== '__recycle__') {
                        await vfs.createFile(currentId, 'New Text Document.txt', '');
                        bumpVfsVersion();
                      }
                    },
                  },
                  ...(currentId === '__recycle__'
                    ? [
                        { separator: true },
                        {
                          label: 'Empty Recycle Bin',
                          onClick: async () => {
                            await vfs.emptyRecycleBin();
                            soundEngine.play('recycle');
                            setRecycleBinHasItems(false);
                            bumpVfsVersion();
                          },
                        },
                      ]
                    : []),
                  { separator: true },
                  {
                    label: 'Delete',
                    disabled: !selectedNode || selectedNode.type === 'drive',
                    onClick: () => selectedNode && handleDelete(selectedNode),
                  },
                  {
                    label: 'Rename',
                    disabled: !selectedNode || selectedNode.type === 'drive',
                    onClick: () => selectedNode && handleRename(selectedNode),
                  },
                  {
                    label: 'Properties',
                    disabled: !selectedNode,
                    onClick: () => selectedNode && showProperties(selectedNode),
                  },
                ],
              },
              {
                label: 'Edit',
                items: [
                  {
                    label: 'Cut',
                    shortcut: 'Ctrl+X',
                    disabled: !selectedNode || selectedNode.type === 'drive',
                    onClick: () => selectedNode && setVfsClipboard({ mode: 'cut', nodeIds: [selectedNode.id] }),
                  },
                  {
                    label: 'Copy',
                    shortcut: 'Ctrl+C',
                    disabled: !selectedNode || selectedNode.type === 'drive',
                    onClick: () => selectedNode && setVfsClipboard({ mode: 'copy', nodeIds: [selectedNode.id] }),
                  },
                  {
                    label: 'Paste',
                    shortcut: 'Ctrl+V',
                    disabled: !vfsClipboard || !currentId || currentId === '__recycle__',
                    onClick: handlePaste,
                  },
                ],
              },
              {
                label: 'View',
                items: [
                  { label: 'Large Icons', checked: viewMode === 'icons', onClick: () => setViewMode('icons') },
                  { label: 'List', checked: viewMode === 'list', onClick: () => setViewMode('list') },
                  { label: 'Details', checked: viewMode === 'details', onClick: () => setViewMode('details') },
                  { separator: true },
                  { label: 'Refresh', shortcut: 'F5', onClick: () => bumpVfsVersion() },
                ],
              },
              {
                label: 'Go',
                items: [
                  { label: 'Back', disabled: histIdx <= 0, onClick: () => setHistIdx((i) => Math.max(0, i - 1)) },
                  { label: 'Forward', disabled: histIdx >= history.length - 1, onClick: () => setHistIdx((i) => Math.min(history.length - 1, i + 1)) },
                  { label: 'My Computer', onClick: () => navigateTo(null) },
                  { label: 'Local Disk (C:)', onClick: () => navigateTo('drive-c') },
                  { label: 'Recycle Bin', onClick: () => navigateTo('__recycle__') },
                ],
              },
              {
                label: 'Favorites',
                items: [
                  { label: 'My Documents', onClick: () => navigateTo(vfs.resolvePath('C:\\My Documents')?.id || 'drive-c') },
                  { label: 'Internet Explorer', onClick: () => openApp('ie') },
                ],
              },
              {
                label: 'Help',
                items: [{ label: 'Help Topics', onClick: () => openApp('help') }],
              },
            ]}
          />
        </div>
        {/* Authentic black square waving flag box */}
        <div className="w-[34px] h-[20px] bg-black flex items-center justify-center shrink-0 border-l border-[var(--win-shadow)]">
          <Win98Icon name="windows-flag" size={16} />
        </div>
      </div>

      {/* Rebar Band 2: Standard Buttons Toolbar */}
      <div className="flex items-center gap-[1px] px-[2px] py-[2px] border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0 overflow-x-auto no-scrollbar">
        <div className="win98-rebar-grip mr-[3px] h-[34px]" />
        <button
          type="button"
          className={toolbarBtnClass(histIdx <= 0)}
          disabled={histIdx <= 0}
          onClick={() => setHistIdx((i) => Math.max(0, i - 1))}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <circle cx="9" cy="9" r="7.5" fill="#4aa844" stroke="#1e541a" strokeWidth="1" />
              <circle cx="7.5" cy="6" r="3.2" fill="#9de096" opacity="0.45" />
              <path d="M9.6 4.8 L5.2 9 L9.6 13.2 V10.6 H13.4 V7.4 H9.6 Z" fill="#ffffff" stroke="#1e541a" strokeWidth="0.6" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M9 3 L4 8 L9 13 V10 H13 V6 H9 Z" fill="#008000" stroke="#000" strokeWidth="0.7" />
            </svg>
          )}
          <span>Back</span>
        </button>
        <button
          type="button"
          className={toolbarBtnClass(histIdx >= history.length - 1)}
          disabled={histIdx >= history.length - 1}
          onClick={() => setHistIdx((i) => Math.min(history.length - 1, i + 1))}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <circle cx="9" cy="9" r="7.5" fill="#4aa844" stroke="#1e541a" strokeWidth="1" />
              <circle cx="7.5" cy="6" r="3.2" fill="#9de096" opacity="0.45" />
              <path d="M8.4 4.8 L12.8 9 L8.4 13.2 V10.6 H4.6 V7.4 H8.4 Z" fill="#ffffff" stroke="#1e541a" strokeWidth="0.6" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M7 3 L12 8 L7 13 V10 H3 V6 H7 Z" fill="#008000" stroke="#000" strokeWidth="0.7" />
            </svg>
          )}
          <span>Forward</span>
        </button>
        <button
          type="button"
          className={toolbarBtnClass(currentId === null || currentId === '__recycle__')}
          disabled={currentId === null || currentId === '__recycle__'}
          onClick={() => {
            if (!currentId || currentId === '__recycle__') return;
            const node = vfs.getNode(currentId);
            navigateTo(node?.parentId ?? null);
          }}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <path d="M1.5 4.5 H6.8 L8.5 6.5 H16 V15 H1.5 Z" fill="#dca942" stroke="#6b4e16" strokeWidth="0.8" />
              <polygon points="1.5,7 16,7 15,15 2.5,15" fill="#f7d77d" stroke="#6b4e16" strokeWidth="0.8" />
              <path d="M9 5.8 L5.4 9.5 H7.6 V13 H10.4 V9.5 H12.6 Z" fill="#3da337" stroke="#1a4e16" strokeWidth="0.6" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M1 4 H6 L8 6 H14 V13 H1 Z" fill="#ffd966" stroke="#000" strokeWidth="0.8" />
              <path d="M8 5 L5 8 H7 V11 H9 V8 H11 Z" fill="#008000" />
            </svg>
          )}
          <span>Up</span>
        </button>

        <div className="win98-vr h-[32px] mx-[2px] shrink-0" />

        <button
          type="button"
          className={toolbarBtnClass(!selectedNode || selectedNode.type === 'drive')}
          disabled={!selectedNode || selectedNode.type === 'drive'}
          onClick={() => selectedNode && setVfsClipboard({ mode: 'cut', nodeIds: [selectedNode.id] })}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <circle cx="5.2" cy="13.5" r="2.4" fill="none" stroke="#1d4d99" strokeWidth="1.4" />
              <circle cx="12.8" cy="13.5" r="2.4" fill="none" stroke="#1d4d99" strokeWidth="1.4" />
              <path d="M6.4 11.4 L12.4 2.4 M11.6 11.4 L5.6 2.4" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <circle cx="5" cy="12" r="2" fill="none" stroke="#000080" strokeWidth="1.2" />
              <circle cx="11" cy="12" r="2" fill="none" stroke="#000080" strokeWidth="1.2" />
              <path d="M6 10 L11 2 M10 10 L5 2" stroke="#404040" strokeWidth="1.3" />
            </svg>
          )}
          <span>Cut</span>
        </button>
        <button
          type="button"
          className={toolbarBtnClass(!selectedNode || selectedNode.type === 'drive')}
          disabled={!selectedNode || selectedNode.type === 'drive'}
          onClick={() => selectedNode && setVfsClipboard({ mode: 'copy', nodeIds: [selectedNode.id] })}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <rect x="2.2" y="2" width="9" height="11" rx="0.6" fill="#fdfeff" stroke="#3b4c63" strokeWidth="0.9" />
              <rect x="6.8" y="5" width="9" height="11" rx="0.6" fill="#fdfeff" stroke="#1d4d99" strokeWidth="0.9" />
              <line x1="8.8" y1="8.2" x2="13.8" y2="8.2" stroke="#1d4d99" strokeWidth="1" />
              <line x1="8.8" y1="10.6" x2="13.8" y2="10.6" stroke="#78899f" strokeWidth="0.9" />
              <line x1="8.8" y1="13" x2="12.5" y2="13" stroke="#78899f" strokeWidth="0.9" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="2" y="2" width="8" height="10" fill="#fff" stroke="#000" strokeWidth="0.8" />
              <rect x="6" y="4" width="8" height="10" fill="#fff" stroke="#000" strokeWidth="0.8" />
              <line x1="8" y1="7" x2="12" y2="7" stroke="#000080" strokeWidth="1" />
              <line x1="8" y1="9" x2="12" y2="9" stroke="#808080" strokeWidth="1" />
              <line x1="8" y1="11" x2="11" y2="11" stroke="#808080" strokeWidth="1" />
            </svg>
          )}
          <span>Copy</span>
        </button>
        <button
          type="button"
          className={toolbarBtnClass(!vfsClipboard || !currentId || currentId === '__recycle__')}
          disabled={!vfsClipboard || !currentId || currentId === '__recycle__'}
          onClick={handlePaste}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <rect x="2.2" y="3.5" width="10.5" height="12" rx="0.8" fill="#c79b52" stroke="#5e4314" strokeWidth="0.9" />
              <rect x="4.8" y="1.6" width="5.3" height="3.2" rx="0.6" fill="#94a3b8" stroke="#334155" strokeWidth="0.8" />
              <rect x="7.5" y="7" width="8" height="9" rx="0.6" fill="#fdfeff" stroke="#1d4d99" strokeWidth="0.9" />
              <line x1="9.2" y1="9.8" x2="13.8" y2="9.8" stroke="#64748b" strokeWidth="0.9" />
              <line x1="9.2" y1="12.4" x2="13.2" y2="12.4" stroke="#94a3b8" strokeWidth="0.9" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="2" y="3" width="9" height="11" fill="#c09853" stroke="#000" strokeWidth="0.8" />
              <rect x="4" y="1" width="5" height="3" fill="#808080" stroke="#000" strokeWidth="0.7" />
              <rect x="7" y="6" width="7" height="8" fill="#fff" stroke="#000" strokeWidth="0.8" />
            </svg>
          )}
          <span>Paste</span>
        </button>

        <div className="win98-vr h-[32px] mx-[2px] shrink-0" />

        <button
          type="button"
          className={toolbarBtnClass(!currentId || currentId === '__recycle__')}
          disabled={!currentId || currentId === '__recycle__'}
          onClick={async () => {
            if (currentId && currentId !== '__recycle__') {
              await vfs.createFolder(currentId, 'New Folder');
              bumpVfsVersion();
            }
          }}
        >
          <Win98Icon name="folder" size={16} />
          <span>New Folder</span>
        </button>
        {currentId === '__recycle__' ? (
          <button
            type="button"
            className={toolbarBtnClass(false)}
            onClick={async () => {
              await vfs.emptyRecycleBin();
              soundEngine.play('recycle');
              setRecycleBinHasItems(false);
              bumpVfsVersion();
            }}
          >
            <Win98Icon name="recycle-bin-empty" size={16} />
            <span>Empty</span>
          </button>
        ) : (
          <button
            type="button"
            className={toolbarBtnClass(!selectedNode || selectedNode.type === 'drive')}
            disabled={!selectedNode || selectedNode.type === 'drive'}
            onClick={() => selectedNode && handleDelete(selectedNode)}
          >
            {useWin2k ? (
              <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
                <path d="M4 4 L14 14 M14 4 L4 14" stroke="#7f1d1d" strokeWidth="4" strokeLinecap="round" />
                <path d="M4 4 L14 14 M14 4 L4 14" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
                <path d="M3 3 L13 13 M13 3 L3 13" stroke="#c00000" strokeWidth="2.5" />
              </svg>
            )}
            <span>Delete</span>
          </button>
        )}
        <button
          type="button"
          className={toolbarBtnClass(!selectedNode)}
          disabled={!selectedNode}
          onClick={() => selectedNode && showProperties(selectedNode)}
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <rect x="2.5" y="2.2" width="13" height="13.6" rx="0.8" fill="#fdfeff" stroke="#334155" strokeWidth="0.9" />
              <rect x="4.5" y="4.2" width="9" height="2.4" fill="#1d4d99" />
              <line x1="4.5" y1="9" x2="12.5" y2="9" stroke="#64748b" strokeWidth="1" />
              <line x1="4.5" y1="11.5" x2="11" y2="11.5" stroke="#94a3b8" strokeWidth="1" />
              <circle cx="12.8" cy="12.8" r="2.8" fill="#facc15" stroke="#713f12" strokeWidth="0.7" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="2" y="2" width="11" height="12" fill="#fff" stroke="#000" strokeWidth="0.8" />
              <rect x="4" y="4" width="7" height="2" fill="#000080" />
              <line x1="4" y1="8" x2="10" y2="8" stroke="#808080" strokeWidth="1" />
              <line x1="4" y1="10" x2="9" y2="10" stroke="#808080" strokeWidth="1" />
            </svg>
          )}
          <span>Properties</span>
        </button>

        <div className="win98-vr h-[32px] mx-[2px] shrink-0" />

        <button
          type="button"
          className={toolbarBtnClass(false)}
          onClick={() =>
            setViewMode(viewMode === 'icons' ? 'list' : viewMode === 'list' ? 'details' : 'icons')
          }
          title="Switch View (Large Icons / List / Details)"
        >
          {useWin2k ? (
            <svg width="18" height="18" viewBox="0 0 18 18" shapeRendering="geometricPrecision" aria-hidden="true">
              <rect x="2" y="2" width="6" height="6" rx="0.6" fill="#2584d8" stroke="#173e63" strokeWidth="0.8" />
              <rect x="10" y="2" width="6" height="6" rx="0.6" fill="#4aa844" stroke="#1e541a" strokeWidth="0.8" />
              <rect x="2" y="10" width="6" height="6" rx="0.6" fill="#f5b800" stroke="#7d5c00" strokeWidth="0.8" />
              <rect x="10" y="10" width="6" height="6" rx="0.6" fill="#94a3b8" stroke="#334155" strokeWidth="0.8" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="2" y="2" width="5" height="5" fill="#008080" stroke="#000" strokeWidth="0.7" />
              <rect x="9" y="2" width="5" height="5" fill="#000080" stroke="#000" strokeWidth="0.7" />
              <rect x="2" y="9" width="5" height="5" fill="#ffd700" stroke="#000" strokeWidth="0.7" />
              <rect x="9" y="9" width="5" height="5" fill="#808080" stroke="#000" strokeWidth="0.7" />
            </svg>
          )}
          <span>Views</span>
        </button>
      </div>

      {/* Rebar Band 3: Address Bar */}
      <form
        className="flex items-center gap-[4px] px-[2px] py-[2px] border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0 relative"
        onSubmit={(e) => {
          e.preventDefault();
          const target = addressDraft.trim();
          if (target.toLowerCase() === 'my computer') navigateTo(null);
          else if (target.toLowerCase() === 'recycle bin') navigateTo('__recycle__');
          else {
            const node = vfs.resolvePath(target);
            if (node && node.type !== 'file') navigateTo(node.id);
            else if (node) openNode(node);
            else showMessage({ title: 'Address', message: `Cannot find '${target}'.`, severity: 'error' });
          }
          setAddressFocused(false);
        }}
      >
        <div className="win98-rebar-grip mr-[1px] h-[16px]" />
        <span className="text-[11px] text-black px-[2px] shrink-0">Address</span>
        <div className="win98-sunken flex-1 flex items-center bg-white h-[21px] px-[2px] min-w-0 relative">
          <Win98Icon name={currentIcon} size={14} className="mr-[3px]" />
          <input
            type="text"
            value={addressFocused ? addressDraft : displayAddress}
            onFocus={() => {
              setAddressDraft(displayAddress);
              setAddressFocused(true);
            }}
            onBlur={() => setAddressFocused(false)}
            onChange={(e) => setAddressDraft(e.target.value)}
            className="flex-1 bg-white outline-none text-[11px] min-w-0"
          />
          <button
            type="button"
            className="win98-btn w-[16px] h-[17px] flex items-center justify-center shrink-0 p-0"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setAddressMenuOpen(!addressMenuOpen)}
            aria-label="Address dropdown"
          >
            <svg width="7" height="4" viewBox="0 0 7 4" shapeRendering="crispEdges">
              <path d="M0 0 L3.5 4 L7 0 Z" fill="#000" />
            </svg>
          </button>
          {addressMenuOpen && (
            <div
              className="win98-menu absolute left-0 right-0 top-full z-[9940] bg-white border border-black"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {[
                { label: 'My Computer', icon: 'my-computer' as const, go: () => navigateTo(null) },
                { label: 'Local Disk (C:)', icon: 'drive-c' as const, go: () => navigateTo('drive-c') },
                { label: 'My Documents', icon: 'my-documents' as const, go: () => navigateTo(vfs.resolvePath('C:\\My Documents')?.id || 'drive-c') },
                { label: 'Control Panel', icon: 'control-panel' as const, go: () => openApp('control-panel') },
                { label: 'Recycle Bin', icon: 'recycle-bin-empty' as const, go: () => navigateTo('__recycle__') },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  className="win98-menu-item w-full flex items-center gap-1.5 px-2 py-[2px] text-left text-[11px]"
                  onClick={() => {
                    setAddressMenuOpen(false);
                    opt.go();
                  }}
                >
                  <Win98Icon name={opt.icon} size={14} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="submit" className="win98-flat-btn px-[6px] h-[20px] flex items-center gap-1 text-[11px] shrink-0">
          <svg width="10" height="10" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 3 H5 V1 L9 5 L5 9 V7 H1 Z" fill="#008000" />
          </svg>
          <span>Go</span>
        </button>
      </form>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0 gap-[3px] p-[2px]">
        {showTree && (
          <div className="win98-sunken bg-white w-[184px] shrink-0 overflow-hidden flex-col hidden sm:flex">
            <div className="win98-raised-thin px-1.5 py-[2px] text-[11px] bg-[var(--win-face)] shrink-0">
              All Folders
            </div>
            <div className="flex-1 overflow-auto p-1">
              <button
                type="button"
                onClick={() => navigateTo(null)}
                className={`w-full flex items-center gap-1 px-1 py-[1px] text-left ${
                  currentId === null ? 'bg-[var(--win-select)] text-[var(--win-select-text)] win98-focus-dotted' : ''
                }`}
              >
                <Win98Icon name="my-computer" size={14} />
                <span>My Computer</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('drive-c')}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDropOnFolder(e, 'drive-c')}
                className={`w-full flex items-center gap-1 px-1 py-[1px] text-left pl-3 ${
                  currentId === 'drive-c' ? 'bg-[var(--win-select)] text-[var(--win-select-text)] win98-focus-dotted' : ''
                }`}
              >
                <span className="w-[9px] h-[9px] border border-[#808080] text-[8px] leading-[7px] text-center bg-white text-black inline-block shrink-0">-</span>
                <Win98Icon name="drive-c" size={14} />
                <span>Local Disk (C:)</span>
              </button>
              {renderTree('drive-c', 1)}
              <button
                type="button"
                onClick={() => navigateTo('__recycle__')}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDropOnFolder(e, '__recycle__')}
                className={`w-full flex items-center gap-1 px-1 py-[1px] text-left mt-1 ${
                  currentId === '__recycle__' ? 'bg-[var(--win-select)] text-[var(--win-select-text)] win98-focus-dotted' : ''
                }`}
              >
                <Win98Icon name={vfs.getTrashed().length > 0 ? 'recycle-bin-full' : 'recycle-bin-empty'} size={14} />
                <span>Recycle Bin</span>
              </button>
            </div>
          </div>
        )}

        <div
          className="win98-sunken bg-white flex-1 overflow-auto p-1"
          onClick={() => setSelectedId(null)}
          onContextMenu={handleEmptySpaceContextMenu}
        >
          {currentId === null ? (
            /* My Computer root drives view */
            <div className="grid grid-cols-[repeat(auto-fill,minmax(98px,1fr))] gap-2 p-2">
              {[
                { id: 'drive-a', label: '3½ Floppy (A:)', icon: 'drive-a' as const, action: () => showMessage({ title: 'A:\\', message: 'A:\\ is not accessible.\nThe device is not ready.', severity: 'error' }) },
                { id: 'drive-c', label: 'Local Disk (C:)', icon: 'drive-c' as const, action: () => navigateTo('drive-c') },
                { id: 'drive-cd', label: 'CD-ROM (D:)', icon: 'drive-cd' as const, action: () => navigateTo('dir-games') },
                { id: 'cp', label: 'Control Panel', icon: 'control-panel' as const, action: () => openApp('control-panel') },
                { id: 'printers', label: 'Printers', icon: 'printer' as const, action: () => openApp('control-panel', { controlPanelPage: 'printers' }) },
                { id: 'recycle', label: 'Recycle Bin', icon: (vfs.getTrashed().length > 0 ? 'recycle-bin-full' : 'recycle-bin-empty') as 'recycle-bin-full' | 'recycle-bin-empty', action: () => navigateTo('__recycle__') },
              ].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(d.id);
                  }}
                  onDoubleClick={d.action}
                  className="flex flex-col items-center gap-1 p-1.5 cursor-default"
                >
                  <div className="relative">
                    <Win98Icon name={d.icon} size={32} />
                    {selectedId === d.id && <div className="win98-icon-sel-tint absolute inset-0 pointer-events-none" />}
                  </div>
                  <span
                    className={`text-center text-[11px] px-[2px] ${
                      selectedId === d.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)] win98-focus-dotted' : ''
                    }`}
                  >
                    {d.label}
                  </span>
                </button>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-4 text-[#808080]">
              {currentId === '__recycle__' ? 'The Recycle Bin is empty.' : 'This folder is empty.'}
            </div>
          ) : viewMode === 'details' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--win-face)] sticky top-0">
                  {(['name', 'size', 'type', 'date'] as const).map((col) => (
                    <th
                      key={col}
                      onClick={() => {
                        if (sortBy === col) setSortAsc(!sortAsc);
                        else {
                          setSortBy(col);
                          setSortAsc(true);
                        }
                      }}
                      className="win98-btn px-2 py-[2px] font-normal cursor-pointer capitalize whitespace-nowrap text-left"
                    >
                      {col === 'date' ? 'Modified' : col} {sortBy === col ? (sortAsc ? '▲' : '▼') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((node) => (
                  <tr
                    key={node.id}
                    draggable={node.type !== 'drive' && currentId !== '__recycle__'}
                    onDragStart={(e) => e.dataTransfer.setData('text/win98-vfs-id', node.id)}
                    onDragOver={node.type === 'folder' ? (e) => e.preventDefault() : undefined}
                    onDrop={node.type === 'folder' ? (e) => handleDropOnFolder(e, node.id) : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node.id);
                    }}
                    onDoubleClick={() => openNode(node)}
                    onContextMenu={(e) => handleItemContextMenu(e, node)}
                    className={`cursor-default ${
                      selectedId === node.id
                        ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                        : ''
                    }`}
                  >
                    <td className="px-2 py-[1px] flex items-center gap-1.5">
                      <Win98Icon name={node.icon || (node.type === 'folder' ? 'folder' : 'file-text')} size={14} />
                      <span className="truncate">{node.name}</span>
                    </td>
                    <td className="px-2 py-[1px] tabular-nums whitespace-nowrap text-right">
                      {node.type === 'folder' ? '' : vfs.formatSize(node.size)}
                    </td>
                    <td className="px-2 py-[1px] whitespace-nowrap">
                      {node.type === 'folder' ? 'File Folder' : node.mimeType || 'File'}
                    </td>
                    <td className="px-2 py-[1px] whitespace-nowrap tabular-nums">
                      {new Date(node.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div
              className={
                viewMode === 'icons'
                  ? 'grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2 p-2'
                  : 'grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-1 p-1'
              }
            >
              {items.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  draggable={node.type !== 'drive' && currentId !== '__recycle__'}
                  onDragStart={(e) => e.dataTransfer.setData('text/win98-vfs-id', node.id)}
                  onDragOver={node.type === 'folder' ? (e) => e.preventDefault() : undefined}
                  onDrop={node.type === 'folder' ? (e) => handleDropOnFolder(e, node.id) : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(node.id);
                  }}
                  onDoubleClick={() => openNode(node)}
                  onContextMenu={(e) => handleItemContextMenu(e, node)}
                  className={
                    viewMode === 'icons'
                      ? 'flex flex-col items-center gap-1 p-1.5 cursor-default'
                      : 'flex items-center gap-1.5 px-1.5 py-[2px] text-left cursor-default'
                  }
                >
                  <div className="relative">
                    <Win98Icon
                      name={node.icon || (node.type === 'folder' ? 'folder' : 'file-text')}
                      size={viewMode === 'icons' ? 32 : 16}
                    />
                    {selectedId === node.id && <div className="win98-icon-sel-tint absolute inset-0 pointer-events-none" />}
                  </div>
                  <span
                    className={`text-[11px] px-[2px] break-words max-w-full ${
                      selectedId === node.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)] win98-focus-dotted' : ''
                    }`}
                  >
                    {node.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Authentic 3-pane sunken Status Bar */}
      <div className="flex items-center gap-[2px] px-[2px] py-[2px] shrink-0 text-[11px] pr-[16px]">
        <div className="win98-sunken-thin px-1.5 py-[1px] flex-1 truncate">
          {currentId === null
            ? '6 object(s)'
            : `${items.length} object(s)${selectedNode ? ` (${selectedNode.name})` : ''}`}
        </div>
        <div className="win98-sunken-thin px-2 py-[1px] tabular-nums whitespace-nowrap min-w-[92px]">
          {currentId === null
            ? `${vfs.formatSize(usedBytes)} / ${(virtualCapacity / 1024 / 1024 / 1024).toFixed(0)} GB`
            : selectedNode
              ? selectedNode.type === 'folder'
                ? `${vfs.getChildren(selectedNode.id).length} items`
                : vfs.formatSize(selectedNode.size)
              : ''}
        </div>
        <div className="win98-sunken-thin px-1.5 py-[1px] flex items-center gap-1 whitespace-nowrap min-w-[100px]">
          <Win98Icon name={currentId === '__recycle__' ? 'recycle-bin-empty' : 'my-computer'} size={12} />
          <span>{currentId === '__recycle__' ? 'Recycle Bin' : 'My Computer'}</span>
        </div>
      </div>
    </div>
  );
};

export default ExplorerApp;
