import React, { useEffect, useRef, useState } from 'react';
import { DesktopIconItem } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { isLightWallpaper, isModernEdition } from '../../utils/windowsEditions';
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
  const edition = useOSStore((s) => s.preferences.windowsEdition);
  const wallpaperId = useOSStore((s) => s.preferences.wallpaperId);
  const desktopColor = useOSStore((s) => s.preferences.desktopColor);
  const modern = isModernEdition(edition);
  const lightBg = modern && isLightWallpaper(wallpaperId, desktopColor);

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

  const iconSize = large ? 40 : modern ? 36 : 32;

  const containerStyle: React.CSSProperties = {
    left: icon.x,
    top: icon.y,
    width: large ? 84 : modern ? 78 : 74,
    padding: modern ? '4px 3px' : '2px 2px',
    ...(modern && selected
      ? {
          backgroundColor: lightBg ? 'rgba(0, 103, 192, 0.14)' : 'rgba(120, 190, 255, 0.25)',
          border: lightBg ? '1px solid rgba(0, 103, 192, 0.4)' : '1px solid rgba(168, 218, 255, 0.55)',
          borderRadius: edition === 'win11' ? '5px' : '2px',
        }
      : {}),
  };

  return (
    <div
      data-desktop-icon-id={icon.id}
      className="absolute flex flex-col items-center cursor-default select-none touch-none"
      style={containerStyle}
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
        {!modern && selected && <div className="win98-icon-sel-tint absolute inset-0 pointer-events-none" />}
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
          className={`text-center text-[11px] leading-[1.2] px-[2px] py-[1px] break-words max-w-full ${
            !modern && selected ? 'win98-focus-dotted' : ''
          }`}
          style={
            modern
              ? {
                  backgroundColor: 'transparent',
                  color: lightBg ? '#0f172a' : '#ffffff',
                  textShadow: lightBg
                    ? '0 1px 2px rgba(255,255,255,0.95), 0 0 6px rgba(255,255,255,0.85)'
                    : '0 1px 3px rgba(0,0,0,0.92), 0 0 4px rgba(0,0,0,0.65)',
                }
              : {
                  backgroundColor: selected
                    ? 'var(--win-select)'
                    : hasWallpaper
                      ? 'var(--win-desktop)'
                      : 'transparent',
                  color: selected ? 'var(--win-select-text)' : '#ffffff',
                }
          }
        >
          {icon.label}
        </span>
      )}
    </div>
  );
};
