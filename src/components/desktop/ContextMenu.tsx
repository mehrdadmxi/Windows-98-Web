import React, { useEffect, useRef, useState } from 'react';
import { ContextMenuItem } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';

const MenuList: React.FC<{
  items: ContextMenuItem[];
  onClose: () => void;
  depth?: number;
}> = ({ items, onClose, depth = 0 }) => {
  const [openSubIdx, setOpenSubIdx] = useState<number | null>(null);

  return (
    <div className="win98-menu min-w-[168px] py-[2px] shadow-[2px_2px_0_rgba(0,0,0,0.28)]" role="menu">
      {items.map((item, idx) => {
        if (item.separator) {
          return <hr key={`sep-${idx}`} className="win98-hr my-[2px] mx-[2px]" />;
        }
        const hasSub = item.submenu && item.submenu.length > 0;
        return (
          <div
            key={item.id || `${item.label}-${idx}`}
            className="relative"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setOpenSubIdx(hasSub ? idx : null);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse' && hasSub && openSubIdx === idx) setOpenSubIdx(null);
            }}
          >
            <button
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={`win98-menu-item w-full flex items-center gap-2 px-2 py-[3px] text-left whitespace-nowrap ${
                item.disabled ? 'opacity-50 pointer-events-none' : ''
              } ${item.bold ? 'font-bold' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                if (hasSub) {
                  setOpenSubIdx(openSubIdx === idx ? null : idx);
                  return;
                }
                item.onClick?.();
                onClose();
              }}
            >
              <span className="w-4 h-4 flex items-center justify-center shrink-0">
                {item.checked ? (
                  <span className="text-[11px] font-bold">✓</span>
                ) : item.icon ? (
                  <Win98Icon name={item.icon} size={14} />
                ) : null}
              </span>
              <span className="flex-1 truncate">{item.label}</span>
              {item.shortcut && <span className="ml-4 text-[10px] opacity-80">{item.shortcut}</span>}
              {hasSub && <span className="ml-2 text-[9px]">▶</span>}
            </button>

            {hasSub && openSubIdx === idx && (
              <div
                className="absolute top-[-2px] z-[9999]"
                style={
                  typeof window !== 'undefined' && window.innerWidth < 520
                    ? { left: 10, top: 'calc(100% - 2px)' }
                    : depth >= 2
                      ? { right: 'calc(100% - 2px)' }
                      : { left: 'calc(100% - 2px)' }
                }
              >
                <MenuList items={item.submenu!} onClose={onClose} depth={depth + 1} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const ContextMenu: React.FC = () => {
  const contextMenu = useOSStore((s) => s.contextMenu);
  const closeContextMenu = useOSStore((s) => s.closeContextMenu);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (!contextMenu) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = menuRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 180;
    const h = rect?.height ?? 200;
    setPos({
      x: Math.max(4, Math.min(contextMenu.x, vw - w - 4)),
      y: Math.max(4, Math.min(contextMenu.y, vh - h - 34)),
    });
  }, [contextMenu]);

  if (!contextMenu) return null;

  return (
    <div
      ref={menuRef}
      className="fixed z-[9990]"
      style={{ left: pos.x, top: pos.y }}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <MenuList items={contextMenu.items} onClose={closeContextMenu} />
    </div>
  );
};
