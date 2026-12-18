import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../../components/icons/Win98Icons';

export const BriefcaseApp: React.FC<{ win: WindowInstance }> = () => {
  const [status, setStatus] = useState<'Up-to-date' | 'Syncing...'>('Up-to-date');

  const updateAll = () => {
    setStatus('Syncing...');
    setTimeout(() => setStatus('Up-to-date'), 600);
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <div className="flex items-center gap-2 px-1.5 py-1 border-b border-[var(--win-shadow)]">
        <button type="button" className="win98-btn px-3 py-0.5" onClick={updateAll}>Update All</button>
        <span className="text-[11px] text-[#404040]">{status}</span>
      </div>
      <div className="win98-sunken flex-1 bg-white overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[var(--win-face)]">
            <tr>
              <th className="win98-raised-thin px-2 py-1 font-normal">Name</th>
              <th className="win98-raised-thin px-2 py-1 font-normal">Sync Copy In</th>
              <th className="win98-raised-thin px-2 py-1 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {[
              { name: 'Welcome.txt', path: 'C:\\My Documents' },
              { name: 'Checklist.txt', path: 'C:\\My Documents\\Projects' },
            ].map((row) => (
              <tr key={row.name}>
                <td className="px-2 py-1 flex items-center gap-1.5">
                  <Win98Icon name="file-text" size={14} /> {row.name}
                </td>
                <td className="px-2 py-1">{row.path}</td>
                <td className="px-2 py-1">{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="win98-sunken-thin px-2 py-[2px] text-[11px]">2 item(s) in My Briefcase</div>
    </div>
  );
};

export default BriefcaseApp;
