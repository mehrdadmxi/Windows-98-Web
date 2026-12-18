import React, { useEffect, useRef, useState } from 'react';
import { DesktopIconItem } from '../../types/os';
import { Win98Icon } from '../icons/Win98Icons';

interface DesktopIconProps {
  icon: DesktopIconItem;
  selected: boolean;
  renaming: boolean;
  large?: boolean;
  hasWallpaper?: boolean;
  onPointerDown: (e: React.PointerEvent, icon: DesktopIconItem) => void;
  onDoubleClick: (icon: DesktopIconItem) => void;
  onContextMenu: (e: React.MouseEvent, icon: DesktopIconItem) => void;
  onRenameCommit: (id: string, value: string) => void;
  onRenameCancel: () => void;
}

export const DesktopIcon: React.FC<DesktopIconProps> = ({
  icon,
  selected,
  renaming,
  large,
  hasWallpaper,
  onPointerDown,
  onDoubleClick,
  onContextMenu,
  onRenameCommit,
  onRenameCancel,
}) => {
  const [draft, setDraft] = useState(icon.label);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(icon.label);
    if (renaming) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
    }
  }, [renaming, icon.label]);

  const iconSize = large ? 40 : 32;

  return (
    <div
      data-desktop-icon-id={icon.id}
      className="absolute flex flex-col items-center cursor-default select-none touch-none"
      style={{
        left: icon.x,
        top: icon.y,
        width: large ? 82 : 74,
        padding: '2px 2px',
      }}
      onPointerDown={(e) => onPointerDown(e, icon)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick(icon);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, icon);
      }}
    >
      <div className="relative flex items-center justify-center mb-[3px]">
        <Win98Icon name={icon.icon} size={iconSize} />
        {selected && <div className="win98-icon-sel-tint absolute inset-0 pointer-events-none" />}
      </div>

      {renaming ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => onRenameCommit(icon.id, draft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              onRenameCommit(icon.id, draft);
            } else if (e.key === 'Escape') {
              onRenameCancel();
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-full text-center bg-white text-black border border-black px-[2px] py-[1px] text-[11px] leading-tight outline-none"
        />
      ) : (
        <span
          className={`text-center text-[11px] leading-[1.18] px-[2px] py-[1px] break-words max-w-full ${
            selected ? 'win98-focus-dotted' : ''
          }`}
          style={{
            backgroundColor: selected
              ? 'var(--win-select)'
              : hasWallpaper
                ? 'var(--win-desktop)'
                : 'transparent',
            color: selected ? 'var(--win-select-text)' : '#ffffff',
          }}
        >
          {icon.label}
        </span>
      )}
    </div>
  );
};
