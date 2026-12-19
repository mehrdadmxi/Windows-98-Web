import React, { useRef } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { WindowTitleBar } from './WindowTitleBar';
import { WindowContent } from './WindowContent';
import { getTaskbarHeight } from '../../utils/windowsEditions';

interface DesktopWindowProps {
  win: WindowInstance;
  active: boolean;
  children: React.ReactNode;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const DesktopWindow: React.FC<DesktopWindowProps> = ({ win, active, children }) => {
  const focusWindow = useOSStore((s) => s.focusWindow);
  const minimizeWindow = useOSStore((s) => s.minimizeWindow);
  const maximizeWindow = useOSStore((s) => s.maximizeWindow);
  const closeWindow = useOSStore((s) => s.closeWindow);
  const updateWindowBounds = useOSStore((s) => s.updateWindowBounds);
  const edition = useOSStore((s) => s.preferences.windowsEdition);
  const windowRef = useRef<HTMLDivElement>(null);

  if (win.state === 'minimized') return null;

  const isMax = win.state === 'maximized';

  const startDrag = (e: React.PointerEvent) => {
    if (e.button !== 0 || isMax) return;
    focusWindow(win.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.x;
    const origY = win.y;
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let nx = Math.max(-win.width + 60, Math.min(vw - 60, origX + (ev.clientX - startX)));
      let ny = Math.max(0, Math.min(vh - 50, origY + (ev.clientY - startY)));
      // Subtle magnetic edge snap
      if (Math.abs(nx) < 12) nx = 0;
      if (Math.abs(ny) < 12) ny = 0;
      if (Math.abs(nx + win.width - vw) < 12) nx = vw - win.width;
      updateWindowBounds(win.id, { x: nx, y: ny });
    };

    const onUp = (ev: PointerEvent) => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const prefs = useOSStore.getState().preferences;
      const tb = prefs.taskbarAutoHide ? 0 : getTaskbarHeight(prefs.windowsEdition);
      if (ev.clientY <= 4 && win.maximizable) {
        maximizeWindow(win.id);
      } else if (ev.clientX <= 4 && win.resizable) {
        updateWindowBounds(win.id, { x: 0, y: 0, width: Math.floor(vw / 2), height: vh - tb });
      } else if (ev.clientX >= vw - 4 && win.resizable) {
        updateWindowBounds(win.id, { x: Math.floor(vw / 2), y: 0, width: Math.ceil(vw / 2), height: vh - tb });
      }
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const startResize = (dir: ResizeDir) => (e: React.PointerEvent) => {
    if (e.button !== 0 || !win.resizable || isMax) return;
    e.stopPropagation();
    focusWindow(win.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: win.x, y: win.y, width: win.width, height: win.height };
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let { x, y, width, height } = orig;

      if (dir.includes('e')) {
        width = Math.max(win.minWidth, orig.width + dx);
      }
      if (dir.includes('s')) {
        height = Math.max(win.minHeight, orig.height + dy);
      }
      if (dir.includes('w')) {
        const nextW = Math.max(win.minWidth, orig.width - dx);
        x = orig.x + (orig.width - nextW);
        width = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(win.minHeight, orig.height - dy);
        y = Math.max(0, orig.y + (orig.height - nextH));
        height = nextH;
      }
      updateWindowBounds(win.id, { x, y, width, height });
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const style: React.CSSProperties = isMax
    ? {
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
        zIndex: win.zIndex,
      }
    : {
        position: 'absolute',
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <div
      ref={windowRef}
      style={style}
      className="win98-window flex flex-col select-text"
      onPointerDown={() => focusWindow(win.id)}
      onContextMenu={(e) => e.stopPropagation()}
    >
      <WindowTitleBar
        title={win.title}
        icon={win.icon}
        active={active}
        minimizable={win.minimizable}
        maximizable={win.maximizable}
        isMaximized={isMax}
        onPointerDown={startDrag}
        onDoubleClick={() => win.maximizable && maximizeWindow(win.id)}
        onMinimize={() => minimizeWindow(win.id)}
        onMaximize={() => maximizeWindow(win.id)}
        onClose={() => closeWindow(win.id)}
      />

      <WindowContent className={edition === 'win10' || edition === 'win11' ? 'mt-0' : 'mt-[2px]'}>
        {children}
      </WindowContent>

      {/* Resize handles */}
      {win.resizable && !isMax && (
        <>
          <div onPointerDown={startResize('n')} className="absolute top-[-2px] left-2 right-2 h-[5px] cursor-ns-resize touch-none" />
          <div onPointerDown={startResize('s')} className="absolute bottom-[-2px] left-2 right-2 h-[5px] cursor-ns-resize touch-none" />
          <div onPointerDown={startResize('w')} className="absolute left-[-2px] top-2 bottom-2 w-[5px] cursor-ew-resize touch-none" />
          <div onPointerDown={startResize('e')} className="absolute right-[-2px] top-2 bottom-2 w-[5px] cursor-ew-resize touch-none" />
          <div onPointerDown={startResize('nw')} className="absolute left-[-2px] top-[-2px] w-[8px] h-[8px] cursor-nwse-resize touch-none" />
          <div onPointerDown={startResize('ne')} className="absolute right-[-2px] top-[-2px] w-[8px] h-[8px] cursor-nesw-resize touch-none" />
          <div onPointerDown={startResize('sw')} className="absolute left-[-2px] bottom-[-2px] w-[8px] h-[8px] cursor-nesw-resize touch-none" />
          <div
            onPointerDown={startResize('se')}
            className={`${
              edition === 'win98' || edition === 'win2000' ? 'win98-resize-grip' : ''
            } absolute right-[2px] bottom-[2px] w-[12px] h-[12px] cursor-nwse-resize touch-none z-20`}
          />
        </>
      )}
    </div>
  );
};
