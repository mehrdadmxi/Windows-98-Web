import React, { useEffect, useRef, useState } from 'react';
import { DesktopIconItem } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { isLightWallpaper, isModernEdition } from '../../utils/windowsEditions';
import { Win98Icon } from '../icons/Win98Icons';
import { isSafeHttpUrl } from '../../utils/webApps';

interface DesktopIconProps {
  icon: DesktopIconItem;
  selected: boolean;
  renaming: boolean;
  large?: boolean;
  hasWallpaper?: boolean;
  isLightBg?: boolean;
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
  isLightBg,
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
  const lightBg = isLightBg ?? isLightWallpaper(wallpaperId, desktopColor);

  const [draft, setDraft] = useState(icon.label);
  const [imgFailed, setImgFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [icon.customIconUrl]);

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
    width: large ? 84 : 76,
    padding: '4px 2px',
    ...(selected
      ? {
          backgroundColor: lightBg ? 'rgba(0, 103, 192, 0.12)' : 'rgba(255, 255, 255, 0.18)',
          border: lightBg ? '1px solid rgba(0, 103, 192, 0.35)' : '1px solid rgba(255, 255, 255, 0.42)',
          borderRadius: edition === 'win11' ? '6px' : edition === 'win7' ? '4px' : '2px',
          backdropFilter: modern ? 'blur(4px)' : undefined,
        }
      : {
          border: '1px solid transparent',
        }),
  };

  const labelShadow = hasWallpaper
    ? lightBg
      ? '0 1px 2px rgba(255, 255, 255, 0.96), 0 0 6px rgba(255, 255, 255, 0.85)'
      : '0 1px 2px rgba(0, 0, 0, 0.92), 0 2px 6px rgba(0, 0, 0, 0.65)'
    : lightBg
      ? 'none'
      : '0 1px 2px rgba(0, 0, 0, 0.65)';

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
      <div className="relative flex items-center justify-center mb-[4px]">
        {icon.customIconUrl && !imgFailed && isSafeHttpUrl(icon.customIconUrl) ? (
          <img
            src={icon.customIconUrl}
            alt=""
            width={iconSize}
            height={iconSize}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgFailed(true)}
            className="object-contain rounded-[6px] bg-white/90 p-[2px] shadow-sm border border-black/15"
            style={{ width: iconSize, height: iconSize }}
          />
        ) : (
          <Win98Icon name={icon.icon} size={iconSize} />
        )}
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
          className="w-full text-center bg-white text-black border border-[#0067c0] px-[3px] py-[1px] text-[11px] leading-tight outline-none"
        />
      ) : (
        <span
          className="text-center leading-[1.28] px-[1px] max-w-[82px]"
          style={{
            backgroundColor: 'transparent',
            color: lightBg ? '#111827' : '#ffffff',
            fontFamily: '"Segoe UI", "Tahoma", "Inter", system-ui, sans-serif',
            fontSize: large ? '11.5px' : '10.5px',
            fontWeight: lightBg ? 600 : 500,
            letterSpacing: '0.005em',
            textShadow: labelShadow,
            overflowWrap: 'break-word',
            wordBreak: 'normal',
            textWrap: 'balance',
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
          }}
        >
          {icon.label}
        </span>
      )}
    </div>
  );
};
