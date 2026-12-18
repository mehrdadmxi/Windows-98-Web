import React from 'react';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';

export const AltTabSwitcher: React.FC = () => {
  const altTabOpen = useOSStore((s) => s.altTabOpen);
  const altTabIndex = useOSStore((s) => s.altTabIndex);
  const windows = useOSStore((s) => s.windows);

  if (!altTabOpen || windows.length === 0) return null;
  const sorted = [...windows].sort((a, b) => b.zIndex - a.zIndex);
  const selected = sorted[altTabIndex] ?? sorted[0];

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center pointer-events-none">
      <div className="win98-window p-3 min-w-[260px] max-w-[90vw]">
        <div className="flex flex-wrap gap-2 justify-center mb-2">
          {sorted.map((w, idx) => (
            <div
              key={w.id}
              className="w-11 h-11 flex items-center justify-center"
              style={{
                border: idx === altTabIndex ? '2px solid #000080' : '2px solid transparent',
              }}
            >
              <Win98Icon name={w.icon} size={32} />
            </div>
          ))}
        </div>
        <div className="win98-sunken bg-[var(--win-face)] px-2 py-1 text-center font-bold truncate">
          {selected.title}
        </div>
      </div>
    </div>
  );
};
