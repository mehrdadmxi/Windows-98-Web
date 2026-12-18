import React from 'react';
import { WindowInstance } from '../../types/os';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { useOSStore } from '../../state/useOSStore';

export const NetworkNeighborhoodApp: React.FC<{ win: WindowInstance }> = () => {
  const openApp = useOSStore((s) => s.openApp);
  const showMessage = useOSStore((s) => s.showMessage);

  const hosts = [
    { name: 'Entire Network', icon: 'network' as const, action: () => showMessage({ title: 'Entire Network', message: 'WORKGROUP contains 2 simulated local computers.', severity: 'info' }) },
    { name: 'WIN98-PC (This PC)', icon: 'my-computer' as const, action: () => openApp('explorer', { path: 'C:\\' }) },
    { name: 'SHARED-DOCS', icon: 'folder' as const, action: () => openApp('explorer', { path: 'C:\\My Documents' }) },
    { name: 'WORKGROUP-PRINTER', icon: 'printer' as const, action: () => openApp('control-panel', { controlPanelPage: 'printers' }) },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <div className="px-2 py-1 border-b border-[var(--win-shadow)] text-[11px]">Workgroup: WORKGROUP</div>
      <div className="win98-sunken flex-1 bg-white p-3 grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3 content-start">
        {hosts.map((h) => (
          <button key={h.name} type="button" onDoubleClick={h.action} onClick={h.action} className="flex flex-col items-center gap-1 p-2 hover:bg-[#eef4ff]">
            <Win98Icon name={h.icon} size={32} />
            <span className="text-center text-[11px]">{h.name}</span>
          </button>
        ))}
      </div>
      <div className="win98-sunken-thin px-2 py-[2px] text-[11px]">{hosts.length} object(s)</div>
    </div>
  );
};

export default NetworkNeighborhoodApp;
