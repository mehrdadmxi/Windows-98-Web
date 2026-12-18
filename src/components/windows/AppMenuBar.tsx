import React, { useEffect, useState } from 'react';
import { ContextMenuItem } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';

export interface AppMenuBarSection {
  label: string;
  items: ContextMenuItem[];
}

export const AppMenuBar: React.FC<{ sections: AppMenuBarSection[] }> = ({ sections }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  useEffect(() => {
    if (openIdx === null) return;
    const close = () => setOpenIdx(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [openIdx]);

  return (
    <div
      className="flex items-center bg-[var(--win-face)] px-[2px] py-[1px] select-none shrink-0"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {sections.map((section, idx) => (
        <div key={section.label} className="relative">
          <button
            type="button"
            className={`px-[6px] py-[2px] text-[11px] whitespace-nowrap leading-none ${
              openIdx === idx
                ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                : 'hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)]'
            }`}
            onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
            onMouseEnter={() => {
              if (openIdx !== null) setOpenIdx(idx);
            }}
          >
            <span className="underline">{section.label.charAt(0)}</span>
            {section.label.slice(1)}
          </button>
          {openIdx === idx && (
            <div className="win98-menu absolute left-0 top-full z-[9950] min-w-[162px]">
              {section.items.map((item, i) =>
                item.separator ? (
                  <hr key={`sep-${i}`} className="win98-hr my-[2px] mx-[2px]" />
                ) : (
                  <button
                    key={item.label || i}
                    type="button"
                    disabled={item.disabled}
                    className={`win98-menu-item w-full flex items-center justify-between gap-4 px-2 py-[2px] text-left whitespace-nowrap ${
                      item.disabled ? 'text-[var(--win-disabled-text)] pointer-events-none' : ''
                    }`}
                    onClick={() => {
                      setOpenIdx(null);
                      item.onClick?.();
                    }}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 inline-block text-center text-[10px]">{item.checked ? '✓' : ''}</span>
                      <span>{item.label}</span>
                    </span>
                    {item.shortcut && <span className="text-[10px] ml-4">{item.shortcut}</span>}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
