import React, { useEffect, useState } from 'react';
import { useOSStore } from '../../state/useOSStore';

export const DesktopSheep: React.FC = () => {
  const enabled = useOSStore((s) => Boolean(s.preferences.desktopSheepEnabled));
  const bootPhase = useOSStore((s) => s.bootPhase);
  const taskbarPos = useOSStore((s) => s.preferences.taskbarPosition);
  const edition = useOSStore((s) => s.preferences.windowsEdition);
  const updatePreferences = useOSStore((s) => s.updatePreferences);

  const [x, setX] = useState(140);
  const [dir, setDir] = useState<1 | -1>(1);
  const [jumping, setJumping] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!enabled || bootPhase !== 'desktop') return;
    const t = window.setInterval(() => {
      setFrame((f) => (f + 1) % 2);
      setX((cur) => {
        const maxX = Math.max(120, window.innerWidth - 56);
        let next = cur + dir * 4;
        if (next >= maxX) {
          setDir(-1);
          next = maxX;
        } else if (next <= 8) {
          setDir(1);
          next = 8;
        } else if (Math.random() < 0.015) {
          setDir((d) => (d === 1 ? -1 : 1));
        }
        return next;
      });
    }, 140);
    return () => clearInterval(t);
  }, [enabled, bootPhase, dir]);

  if (!enabled || bootPhase !== 'desktop') return null;

  const tbHeight = edition === 'win11' ? 48 : edition === 'win7' || edition === 'win10' ? 40 : 28;

  const handleClick = () => {
    setJumping(true);
    setBubble(Math.random() > 0.5 ? 'Baa! 🐑' : 'Meee!');
    window.setTimeout(() => setJumping(false), 380);
    window.setTimeout(() => setBubble(null), 1600);
  };

  return (
    <div
      className="fixed z-[9700] pointer-events-none select-none"
      style={{
        left: x,
        ...(taskbarPos === 'top' ? { top: tbHeight + 2 } : { bottom: tbHeight + 1 }),
        transform: jumping ? 'translateY(-24px)' : 'translateY(0px)',
        transition: 'transform 180ms ease-out',
      }}
    >
      {bubble && (
        <div className="mb-1 px-1.5 py-0.5 bg-white border border-black rounded-[4px] text-[10px] font-bold text-black shadow whitespace-nowrap text-center">
          {bubble}
        </div>
      )}
      <button
        type="button"
        onClick={handleClick}
        onContextMenu={(e) => {
          e.preventDefault();
          updatePreferences({ desktopSheepEnabled: false });
        }}
        title="Desktop Sheep! Click to jump, right-click to hide."
        className="pointer-events-auto cursor-pointer bg-transparent border-0 p-0 block"
        style={{ transform: dir === -1 ? 'scaleX(-1)' : undefined }}
      >
        <svg width="40" height="32" viewBox="0 0 40 32" aria-label="Desktop Sheep">
          {/* Fluffy body */}
          <ellipse cx="18" cy="17" rx="12" ry="9" fill="#ffffff" stroke="#111" strokeWidth="1.5" />
          <circle cx="11" cy="12" r="4.5" fill="#fff" stroke="#111" strokeWidth="0.9" />
          <circle cx="18" cy="10" r="5" fill="#fff" stroke="#111" strokeWidth="0.9" />
          <circle cx="25" cy="12.5" r="4.2" fill="#fff" stroke="#111" strokeWidth="0.9" />
          {/* Head */}
          <ellipse cx="30" cy="14" rx="5.5" ry="4.5" fill="#222" stroke="#000" strokeWidth="1" />
          <ellipse cx="27" cy="12.5" rx="2.5" ry="1.4" fill="#333" transform="rotate(-25 27 12.5)" />
          <circle cx="31.5" cy="13.2" r="1.2" fill="#fff" />
          <circle cx="31.8" cy="13.2" r="0.5" fill="#000" />
          {/* Legs walking */}
          <rect x={frame === 0 ? 11 : 13} y="24" width="3" height="7" rx="1" fill="#222" />
          <rect x={frame === 0 ? 22 : 20} y="24" width="3" height="7" rx="1" fill="#222" />
          {/* Tail */}
          <circle cx="5.5" cy="16.5" r="2.8" fill="#fff" stroke="#111" strokeWidth="1" />
        </svg>
      </button>
    </div>
  );
};

export default DesktopSheep;
