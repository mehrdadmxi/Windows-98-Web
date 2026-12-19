import React from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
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
  const edition = useOSStore((s) => s.preferences.windowsEdition);

  if (edition === 'win11') {
    return (
      <button
        type="button"
        onClick={onClick}
        onContextMenu={onContextMenu}
        title={win.title}
        className={`h-[36px] min-w-[38px] max-w-[152px] flex items-center justify-center gap-1.5 px-2 shrink-0 cursor-default ${
          active ? 'win11-task-btn win11-task-btn-active font-medium' : 'win11-task-btn'
        }`}
      >
        <Win98Icon name={win.icon} size={20} />
        <span className="hidden lg:inline truncate text-[11.5px] max-w-[110px]">{win.title}</span>
      </button>
    );
  }

  if (edition === 'win10') {
    return (
      <button
        type="button"
        onClick={onClick}
        onContextMenu={onContextMenu}
        title={win.title}
        className={`h-[38px] min-w-[44px] max-w-[168px] flex-1 flex items-center gap-2 px-2.5 text-left truncate cursor-default ${
          active ? 'win10-task-btn win10-task-btn-active font-medium' : 'win10-task-btn'
        }`}
      >
        <Win98Icon name={win.icon} size={18} />
        <span className="truncate text-[11.5px]">{win.title}</span>
      </button>
    );
  }

  if (edition === 'win7') {
    return (
      <button
        type="button"
        onClick={onClick}
        onContextMenu={onContextMenu}
        title={win.title}
        className={`h-[32px] min-w-[46px] max-w-[168px] flex-1 flex items-center gap-1.5 px-2 text-left truncate cursor-default ${
          active ? 'win7-task-btn win7-task-btn-active font-medium' : 'win7-task-btn'
        }`}
      >
        <Win98Icon name={win.icon} size={20} />
        <span className="truncate text-[11.5px]">{win.title}</span>
      </button>
    );
  }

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
