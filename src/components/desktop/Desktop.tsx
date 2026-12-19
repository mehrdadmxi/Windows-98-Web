import React, { useEffect, useRef, useState } from 'react';
import { DesktopIconItem } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { WALLPAPERS, getWallpaperStyle } from '../../utils/wallpapers';
import { vfs } from '../../filesystem/vfs';
import { DesktopIcon } from './DesktopIcon';
import { soundEngine } from '../../utils/sounds';
import { getTaskbarHeight, isLightWallpaper } from '../../utils/windowsEditions';

interface Marquee {
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export const Desktop: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const desktopIcons = useOSStore((s) => s.desktopIcons);
  const selectedIconIds = useOSStore((s) => s.selectedIconIds);
  const renamingIconId = useOSStore((s) => s.renamingIconId);
  const preferences = useOSStore((s) => s.preferences);
  const setSelectedIcons = useOSStore((s) => s.setSelectedIcons);
  const moveDesktopIcons = useOSStore((s) => s.moveDesktopIcons);
  const renameDesktopIcon = useOSStore((s) => s.renameDesktopIcon);
  const setRenamingIconId = useOSStore((s) => s.setRenamingIconId);
  const arrangeDesktopIcons = useOSStore((s) => s.arrangeDesktopIcons);
  const removeDesktopIcon = useOSStore((s) => s.removeDesktopIcon);
  const openApp = useOSStore((s) => s.openApp);
  const openDialog = useOSStore((s) => s.openDialog);
  const showContextMenu = useOSStore((s) => s.showContextMenu);
  const closeAllMenus = useOSStore((s) => s.closeAllMenus);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const setRecycleBinHasItems = useOSStore((s) => s.setRecycleBinHasItems);
  const updatePreferences = useOSStore((s) => s.updatePreferences);
  const showMessage = useOSStore((s) => s.showMessage);

  const desktopRef = useRef<HTMLDivElement>(null);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const dragRef = useRef<{
    ids: string[];
    startX: number;
    startY: number;
    origins: Map<string, { x: number; y: number }>;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  const wallpaperStyle = getWallpaperStyle(
    preferences.wallpaperId,
    preferences.wallpaperMode,
    preferences.desktopColor
  );

  const fallbackLightBg = isLightWallpaper(preferences.wallpaperId, preferences.desktopColor);
  const [detectedLightBg, setDetectedLightBg] = useState<boolean>(fallbackLightBg);

  useEffect(() => {
    const wp = WALLPAPERS.find((w) => w.id === preferences.wallpaperId);
    const fallback = isLightWallpaper(preferences.wallpaperId, preferences.desktopColor);
    setDetectedLightBg(fallback);

    if (!wp || wp.type !== 'image' || !wp.src) {
      return;
    }

    let cancelled = false;
    const img = new Image();
    if (/^https?:\/\//i.test(wp.src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = 48;
        const h = 32;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Paint desktop background color underneath so 'center' mode samples accurately
        ctx.fillStyle = preferences.desktopColor || wp.defaultColor || '#008080';
        ctx.fillRect(0, 0, w, h);

        if (preferences.wallpaperMode === 'tile') {
          const pat = ctx.createPattern(img, 'repeat');
          if (pat) {
            ctx.fillStyle = pat;
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(img, 0, 0, w, h);
          }
        } else if (preferences.wallpaperMode === 'center') {
          const dw = Math.min(w, Math.max(12, Math.round(w * 0.65)));
          const dh = Math.min(h, Math.max(10, Math.round((img.height / Math.max(1, img.width)) * dw)));
          ctx.drawImage(img, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
        } else {
          ctx.drawImage(img, 0, 0, w, h);
        }

        // Sample the left column region where desktop icons live
        const sampleW = Math.max(8, Math.round(w * 0.35));
        const data = ctx.getImageData(0, 0, sampleW, h).data;
        let sum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          count += 1;
        }
        if (count > 0 && !cancelled) {
          setDetectedLightBg(sum / count > 155);
        }
      } catch {
        if (!cancelled) setDetectedLightBg(fallback);
      }
    };
    img.src = wp.src;

    return () => {
      cancelled = true;
    };
  }, [preferences.wallpaperId, preferences.wallpaperMode, preferences.desktopColor]);

  const tbHeight = getTaskbarHeight(preferences.windowsEdition);
  const taskbarOffsetStyle: React.CSSProperties = preferences.taskbarAutoHide
    ? { top: 0, bottom: 0 }
    : preferences.taskbarPosition === 'top'
      ? { top: tbHeight, bottom: 0 }
      : { top: 0, bottom: tbHeight };

  // Keyboard navigation on desktop icons when no window or input is focused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target?.isContentEditable) return;
      if (useOSStore.getState().activeWindowId || useOSStore.getState().startMenuOpen) return;
      if (renamingIconId) return;

      const selId = selectedIconIds[0];
      if (e.key === 'Enter' && selId) {
        const ic = desktopIcons.find((i) => i.id === selId);
        if (ic) {
          e.preventDefault();
          openApp(ic.appId, ic.params);
        }
      } else if (e.key === 'F2' && selId) {
        e.preventDefault();
        setRenamingIconId(selId);
      } else if (e.key === 'Delete' && selId) {
        const ic = desktopIcons.find((i) => i.id === selId);
        if (ic && !ic.system) {
          e.preventDefault();
          openDialog({
            type: 'delete-confirm',
            title: 'Confirm Shortcut Delete',
            message: `Remove the desktop shortcut "${ic.label}"?`,
            icon: 'msg-question',
            onResolve: (ok) => {
              if (ok) removeDesktopIcon(ic.id);
            },
          });
        }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        if (!selId && desktopIcons.length > 0) {
          setSelectedIcons([desktopIcons[0].id]);
          return;
        }
        const cur = desktopIcons.find((i) => i.id === selId);
        if (!cur) return;
        const candidates = desktopIcons.filter((i) => {
          if (i.id === cur.id) return false;
          if (e.key === 'ArrowDown') return i.y > cur.y + 10;
          if (e.key === 'ArrowUp') return i.y < cur.y - 10;
          if (e.key === 'ArrowRight') return i.x > cur.x + 10;
          return i.x < cur.x - 10;
        });
        if (candidates.length === 0) return;
        candidates.sort(
          (a, b) =>
            Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y)
        );
        setSelectedIcons([candidates[0].id]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [desktopIcons, selectedIconIds, renamingIconId, openApp, openDialog, removeDesktopIcon, setRenamingIconId, setSelectedIcons]);

  const handleDesktopPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (e.target !== desktopRef.current) return;
    closeAllMenus();
    if (renamingIconId) setRenamingIconId(null);
    if (!e.ctrlKey && !e.shiftKey) setSelectedIcons([]);
    const rect = desktopRef.current.getBoundingClientRect();
    setMarquee({
      startX: e.clientX - rect.left,
      startY: e.clientY - rect.top,
      currX: e.clientX - rect.left,
      currY: e.clientY - rect.top,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = desktopRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        const updates: Array<{ id: string; x: number; y: number }> = [];
        dragRef.current.ids.forEach((id) => {
          const orig = dragRef.current!.origins.get(id);
          if (!orig) return;
          updates.push({
            id,
            x: Math.max(4, Math.min(rect.width - 78, orig.x + dx)),
            y: Math.max(4, Math.min(rect.height - 78, orig.y + dy)),
          });
        });
        moveDesktopIcons(updates);
      }
      return;
    }

    if (marquee) {
      const currX = e.clientX - rect.left;
      const currY = e.clientY - rect.top;
      setMarquee({ ...marquee, currX, currY });
      const left = Math.min(marquee.startX, currX);
      const right = Math.max(marquee.startX, currX);
      const top = Math.min(marquee.startY, currY);
      const bottom = Math.max(marquee.startY, currY);
      const hits = desktopIcons
        .filter((ic) => {
          const icRight = ic.x + 76;
          const icBottom = ic.y + 72;
          return ic.x < right && icRight > left && ic.y < bottom && icBottom > top;
        })
        .map((ic) => ic.id);
      setSelectedIcons(hits);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current && dragRef.current.moved) {
      const recycle = desktopIcons.find((ic) => ic.appId === 'recycle-bin');
      const rect = desktopRef.current?.getBoundingClientRect();
      if (recycle && rect) {
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hitRecycle =
          px >= recycle.x && px <= recycle.x + 76 && py >= recycle.y && py <= recycle.y + 72;
        if (hitRecycle) {
          const removable = dragRef.current.ids.filter((id) => {
            const ic = desktopIcons.find((x) => x.id === id);
            return ic && !ic.system;
          });
          if (removable.length > 0) {
            removable.forEach((id) => removeDesktopIcon(id));
            soundEngine.play('recycle');
            setRecycleBinHasItems(true);
            showMessage({
              title: 'Recycle Bin',
              message: `Removed ${removable.length} shortcut(s) from the desktop.`,
              severity: 'info',
            });
          }
        }
      }
    }
    dragRef.current = null;
    if (marquee) setMarquee(null);
  };

  const handleIconPointerDown = (e: React.PointerEvent, icon: DesktopIconItem) => {
    e.stopPropagation();
    closeAllMenus();
    if (e.button === 2) {
      if (!selectedIconIds.includes(icon.id)) {
        setSelectedIcons([icon.id]);
      }
      return;
    }
    if (renamingIconId && renamingIconId !== icon.id) {
      setRenamingIconId(null);
    }

    let nextSelected: string[];
    if (e.ctrlKey || e.shiftKey) {
      nextSelected = selectedIconIds.includes(icon.id)
        ? selectedIconIds.filter((id) => id !== icon.id)
        : [...selectedIconIds, icon.id];
    } else if (selectedIconIds.includes(icon.id)) {
      nextSelected = selectedIconIds;
    } else {
      nextSelected = [icon.id];
    }
    setSelectedIcons(nextSelected);

    // Touch double-tap detection
    if (e.pointerType === 'touch') {
      const now = Date.now();
      if (lastTapRef.current && lastTapRef.current.id === icon.id && now - lastTapRef.current.time < 420) {
        lastTapRef.current = null;
        openApp(icon.appId, icon.params);
        return;
      }
      lastTapRef.current = { id: icon.id, time: now };
    }

    const origins = new Map<string, { x: number; y: number }>();
    desktopIcons.forEach((ic) => {
      if (nextSelected.includes(ic.id)) {
        origins.set(ic.id, { x: ic.x, y: ic.y });
      }
    });
    dragRef.current = {
      ids: nextSelected,
      startX: e.clientX,
      startY: e.clientY,
      origins,
      moved: false,
    };
  };

  const handleIconContextMenu = (e: React.MouseEvent, icon: DesktopIconItem) => {
    const isRecycle = icon.appId === 'recycle-bin';
    showContextMenu(e.clientX, e.clientY, [
      {
        label: 'Open',
        bold: true,
        onClick: () => openApp(icon.appId, icon.params),
      },
      ...(isRecycle
        ? [
            {
              label: 'Empty Recycle Bin',
              onClick: async () => {
                const count = await vfs.emptyRecycleBin();
                soundEngine.play('recycle');
                setRecycleBinHasItems(false);
                bumpVfsVersion();
                if (count === 0) {
                  showMessage({ title: 'Recycle Bin', message: 'The Recycle Bin is already empty.', severity: 'info' });
                }
              },
            },
          ]
        : []),
      { separator: true },
      {
        label: 'Rename',
        onClick: () => setRenamingIconId(icon.id),
      },
      ...(icon.system
        ? []
        : [
            {
              label: 'Delete',
              onClick: () => {
                openDialog({
                  type: 'delete-confirm',
                  title: 'Confirm Shortcut Delete',
                  message: `Are you sure you want to remove the desktop shortcut "${icon.label}"?`,
                  icon: 'msg-question',
                  onResolve: (ok) => {
                    if (ok) removeDesktopIcon(icon.id);
                  },
                });
              },
            },
          ]),
      { separator: true },
      {
        label: 'Properties',
        onClick: () => {
          if (icon.appId === 'my-computer') {
            openApp('control-panel', { controlPanelPage: 'system' });
          } else {
            openDialog({
              type: 'properties',
              title: `${icon.label} Properties`,
              icon: icon.icon,
              data: {
                name: icon.label,
                type: icon.system ? 'System Folder / Icon' : 'Application Shortcut',
                location: 'C:\\Desktop',
                target: icon.appId,
                icon: icon.icon,
              },
            });
          }
        },
      },
    ]);
  };

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (e.target !== desktopRef.current) return;
    showContextMenu(e.clientX, e.clientY, [
      {
        label: 'Arrange Icons',
        submenu: [
          { label: 'by Name', onClick: () => arrangeDesktopIcons('name') },
          { label: 'by Type', onClick: () => arrangeDesktopIcons('type') },
          { separator: true },
          { label: 'Align to Grid', onClick: () => arrangeDesktopIcons('grid') },
        ],
      },
      {
        label: 'Line up Icons',
        onClick: () => arrangeDesktopIcons('grid'),
      },
      { separator: true },
      {
        label: 'Refresh',
        onClick: () => {
          bumpVfsVersion();
          soundEngine.play('click');
        },
      },
      { separator: true },
      {
        label: 'New',
        submenu: [
          {
            label: 'Folder',
            icon: 'folder',
            onClick: async () => {
              const node = await vfs.createFolder('dir-desktop', 'New Folder');
              bumpVfsVersion();
              openApp('explorer', { path: 'C:\\Desktop' });
              showMessage({ title: 'New Folder', message: `Created "${node.name}" in C:\\Desktop.`, severity: 'info' });
            },
          },
          {
            label: 'Text Document',
            icon: 'file-text',
            onClick: async () => {
              const node = await vfs.createFile('dir-desktop', 'New Text Document.txt', '');
              bumpVfsVersion();
              openApp('notepad', { fileId: node.id, title: `${node.name} - Notepad` });
            },
          },
        ],
      },
      { separator: true },
      {
        label: 'Icon Pack',
        icon: 'windows-flag',
        submenu: [
          {
            label: 'Windows 2000 Style',
            checked: preferences.iconPack === 'win2000',
            onClick: () => updatePreferences({ iconPack: 'win2000' }),
          },
          {
            label: 'Windows 98 Classic',
            checked: preferences.iconPack === 'win98',
            onClick: () => updatePreferences({ iconPack: 'win98' }),
          },
          {
            label: 'Custom Imported Pack (.zip)',
            checked: preferences.iconPack === 'custom',
            onClick: () => updatePreferences({ iconPack: 'custom' }),
          },
          { separator: true },
          {
            label: 'Manage / Import ZIP...',
            onClick: () => openApp('control-panel', { controlPanelPage: 'display', tab: 'icons' }),
          },
        ],
      },
      {
        label: 'Properties',
        icon: 'display',
        onClick: () => openApp('control-panel', { controlPanelPage: 'display' }),
      },
    ]);
  };

  return (
    <div
      ref={desktopRef}
      className="fixed left-0 right-0 overflow-hidden"
      style={{ ...wallpaperStyle, ...taskbarOffsetStyle }}
      onPointerDown={handleDesktopPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={handleDesktopContextMenu}
    >
      {/* Desktop Icons */}
      {desktopIcons.map((icon) => (
        <DesktopIcon
          key={icon.id}
          icon={icon}
          selected={selectedIconIds.includes(icon.id)}
          renaming={renamingIconId === icon.id}
          large={preferences.iconSize === 'large'}
          hasWallpaper={preferences.wallpaperId !== 'none'}
          isLightBg={detectedLightBg}
          onPointerDown={handleIconPointerDown}
          onDoubleClick={(ic) => openApp(ic.appId, ic.params)}
          onContextMenu={handleIconContextMenu}
          onRenameCommit={renameDesktopIcon}
          onRenameCancel={() => setRenamingIconId(null)}
        />
      ))}

      {/* Selection Marquee */}
      {marquee && (
        <div
          className="win98-marquee absolute pointer-events-none z-10"
          style={{
            left: Math.min(marquee.startX, marquee.currX),
            top: Math.min(marquee.startY, marquee.currY),
            width: Math.abs(marquee.currX - marquee.startX),
            height: Math.abs(marquee.currY - marquee.startY),
          }}
        />
      )}

      {/* Windows layer */}
      {children}
    </div>
  );
};
