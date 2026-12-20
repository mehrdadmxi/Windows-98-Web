import React, { useEffect, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { soundEngine } from '../../utils/sounds';

const FUN_ERRORS = [
  'Task failed successfully!',
  'Keyboard not found. Press F1 to continue.',
  'Error 418: I am a teapot running Windows 98.',
  'Too many errors occurred while reporting previous errors.',
  'Please insert Floppy Disk #14 of 29.',
  'Your computer has performed an awesome operation.',
];

export const BuggyProgramApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const [popups, setPopups] = useState<Array<{ id: number; msg: string; x: number; y: number }>>([]);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    if (stopped) return;
    let count = 0;
    const t = window.setInterval(() => {
      count += 1;
      if (count > 8) {
        window.clearInterval(t);
        return;
      }
      soundEngine.play('error');
      setPopups((prev) => [
        ...prev,
        {
          id: Date.now() + count,
          msg: FUN_ERRORS[(count - 1) % FUN_ERRORS.length],
          x: Math.min(window.innerWidth - 310, 80 + count * 26),
          y: Math.min(window.innerHeight - 160, 70 + count * 24),
        },
      ]);
    }, 520);
    return () => window.clearInterval(t);
  }, [stopped]);

  const stopAndClose = () => {
    setStopped(true);
    setPopups([]);
    closeWindow(win.id);
  };

  return (
    <>
      <div className="flex-1 flex flex-col justify-between bg-[var(--win-face)] text-black p-4 gap-3">
        <div className="flex items-start gap-3">
          <Win98Icon name="msg-error" size={32} />
          <div className="space-y-1 text-[11.5px]">
            <div className="font-bold">buggyprogram.exe has stopped pretending to work.</div>
            <p className="text-[#444]">This is a harmless classic Windows 98 prank simulator inspired by retro desktops.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="win98-btn px-3 py-1 text-[11px]"
            onClick={() => {
              soundEngine.play('error');
              setPopups((prev) => [
                ...prev.slice(-10),
                {
                  id: Date.now(),
                  msg: FUN_ERRORS[Math.floor(Math.random() * FUN_ERRORS.length)],
                  x: 60 + Math.floor(Math.random() * Math.max(80, window.innerWidth - 360)),
                  y: 60 + Math.floor(Math.random() * Math.max(80, window.innerHeight - 200)),
                },
              ]);
            }}
          >
            Spawn Error
          </button>
          <button type="button" className="win98-btn px-4 py-1 text-[11px] font-bold" onClick={stopAndClose}>
            Stop All &amp; Close
          </button>
        </div>
      </div>

      {popups.map((p) => (
        <div
          key={p.id}
          className="fixed z-[9950] w-[290px] win98-raised bg-[var(--win-face)] text-black shadow-xl"
          style={{ left: p.x, top: p.y }}
        >
          <div className="bg-[#000080] text-white px-2 py-0.5 text-[11px] font-bold flex items-center justify-between">
            <span>Fatal Exception</span>
            <button
              type="button"
              onClick={() => setPopups((prev) => prev.filter((x) => x.id !== p.id))}
              className="win98-btn px-1 py-0 text-[9px] text-black leading-tight"
            >
              ×
            </button>
          </div>
          <div className="p-3 flex items-center gap-2.5 text-[11px]">
            <Win98Icon name="msg-error" size={24} />
            <span className="flex-1">{p.msg}</span>
          </div>
          <div className="pb-2.5 px-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPopups((prev) => prev.filter((x) => x.id !== p.id))}
              className="win98-btn px-3 py-0.5 text-[10.5px]"
            >
              OK
            </button>
            <button
              type="button"
              onClick={stopAndClose}
              className="win98-btn px-3 py-0.5 text-[10.5px] font-bold"
            >
              Close All
            </button>
          </div>
        </div>
      ))}
    </>
  );
};

export default BuggyProgramApp;
