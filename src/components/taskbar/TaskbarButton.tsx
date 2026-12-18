import React from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../icons/Win98Icons';

interface TaskbarButtonProps {
  win: WindowInstance;
  active: boolean;
  onClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export const TaskbarButton: React.FC<TaskbarButtonProps> = ({
  win,
  active,
  onClick,
  onContextMenu,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={win.title}
      className={`h-[22px] min-w-[60px] max-w-[160px] flex-1 flex items-center gap-1 px-1.5 text-left truncate ${
        active ? 'win98-btn-pressed-checker font-bold' : 'win98-btn'
      }`}
    >
      <Win98Icon name={win.icon} size={14} />
      <span className="truncate text-[11px]">{win.title}</span>
    </button>
  );
};
