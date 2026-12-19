import React from 'react';
import { IconName } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { WindowControls } from './WindowControls';

interface WindowTitleBarProps {
  title: string;
  icon: IconName;
  active: boolean;
  minimizable: boolean;
  maximizable: boolean;
  isMaximized: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onDoubleClick: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

export const WindowTitleBar: React.FC<WindowTitleBarProps> = ({
  title,
  icon,
  active,
  minimizable,
  maximizable,
  isMaximized,
  onPointerDown,
  onDoubleClick,
  onMinimize,
  onMaximize,
  onClose,
}) => {
  const edition = useOSStore((s) => s.preferences.windowsEdition);

  const heightCls =
    edition === 'win11'
      ? 'h-[34px] pl-3 pr-0'
      : edition === 'win10'
        ? 'h-[32px] pl-2.5 pr-0'
        : edition === 'win7'
          ? 'h-[26px] pl-1.5 pr-0.5'
          : 'h-[18px] px-[2px]';

  const titleCls =
    edition === 'win11'
      ? 'text-[12px] font-medium truncate leading-none'
      : edition === 'win10'
        ? 'text-[12px] font-normal truncate leading-none'
        : edition === 'win7'
          ? 'text-[12px] font-normal truncate leading-none'
          : 'text-[11px] font-bold truncate leading-none tracking-[0px]';

  const iconSize = edition === 'win11' || edition === 'win10' ? 16 : edition === 'win7' ? 16 : 14;

  return (
    <div
      className={`${heightCls} flex items-center justify-between gap-1 select-none touch-none cursor-default shrink-0 ${
        active ? 'win98-titlebar-active' : 'win98-titlebar-inactive'
      }`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      <div className="flex items-center gap-[6px] min-w-0 flex-1 pl-[1px]">
        <Win98Icon name={icon} size={iconSize} />
        <span className={titleCls}>{title}</span>
      </div>
      <WindowControls
        minimizable={minimizable}
        maximizable={maximizable}
        isMaximized={isMaximized}
        onMinimize={onMinimize}
        onMaximize={onMaximize}
        onClose={onClose}
      />
    </div>
  );
};
