import React from 'react';
import { IconName } from '../../types/os';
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
  return (
    <div
      className={`h-[18px] px-[2px] flex items-center justify-between gap-1 select-none touch-none cursor-default shrink-0 ${
        active ? 'win98-titlebar-active' : 'win98-titlebar-inactive'
      }`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      <div className="flex items-center gap-[3px] min-w-0 flex-1 pl-[1px]">
        <Win98Icon name={icon} size={14} />
        <span className="text-[11px] font-bold truncate leading-none tracking-[0px]">{title}</span>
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
