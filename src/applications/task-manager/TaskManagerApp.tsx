import React, { useEffect, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { WEB_APPS_CHANGED_EVENT, loadInstalledWebApps } from '../../utils/webApps';

export const TaskManagerApp: React.FC<{ win: WindowInstance }> = () => {
  const windows = useOSStore((s) => s.windows);
  const desktopIcons = useOSStore((s) => s.desktopIcons);
  const focusWindow = useOSStore((s) => s.focusWindow);
  const closeWindow = useOSStore((s) => s.closeWindow);
  const minimizeAllWindows = useOSStore((s) => s.minimizeAllWindows);
  const openDialog = useOSStore((s) => s.openDialog);
  const openApp = useOSStore((s) => s.openApp);

  const [tab, setTab] = useState<'apps' | 'perf'>('apps');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [installedCount, setInstalledCount] = useState<number>(() => loadInstalledWebApps().length);
  const [history, setHistory] = useState<number[]>(() => Array.from({ length: 28 }, () => 8));
  const [uptimeSec, setUptimeSec] = useState(0);

  useEffect(() => {
    const sync = () => setInstalledCount(loadInstalledWebApps().length);
    window.addEventListener(WEB_APPS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(WEB_APPS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setUptimeSec((u) => u + 1);
      const baseLoad = Math.min(92, 6 + windows.length * 7 + Math.round(Math.random() * 14));
      setHistory((prev) => [...prev.slice(-27), baseLoad]);
    }, 1000);
    return () => clearInterval(t);
  }, [windows.length]);

  const memInfo = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  const usedMb = memInfo ? Math.round(memInfo.usedJSHeapSize / (1024 * 1024)) : null;
  const limitMb = memInfo ? Math.round(memInfo.jsHeapSizeLimit / (1024 * 1024)) : null;
  const currentLoad = history[history.length - 1] || 0;

  const formatUptime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${Math.floor(m / 60)}h ${m % 60}m ${s}s`;
  };

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] text-black p-2 gap-2 min-h-0">
      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--win-shadow)] shrink-0">
        <button
          type="button"
          onClick={() => setTab('apps')}
          className={`px-3 py-1 text-[11px] ${tab === 'apps' ? 'win98-btn-pressed font-bold' : 'win98-btn'}`}
        >
          Applications
        </button>
        <button
          type="button"
          onClick={() => setTab('perf')}
          className={`px-3 py-1 text-[11px] ${tab === 'perf' ? 'win98-btn-pressed font-bold' : 'win98-btn'}`}
        >
          Performance
        </button>
      </div>

      {tab === 'apps' ? (
        <div className="flex-1 flex flex-col gap-2 min-h-0">
          <div className="flex-1 win98-sunken bg-white overflow-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-[var(--win-face)] sticky top-0 border-b border-[#808080]">
                <tr>
                  <th className="text-left px-2 py-1">Task</th>
                  <th className="text-left px-2 py-1 w-[84px]">State</th>
                </tr>
              </thead>
              <tbody>
                {windows.map((w) => {
                  const sel = w.id === selectedId;
                  return (
                    <tr
                      key={w.id}
                      onClick={() => setSelectedId(w.id)}
                      onDoubleClick={() => focusWindow(w.id)}
                      className={`cursor-default ${sel ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : 'hover:bg-[#eef4ff]'}`}
                    >
                      <td className="px-2 py-1 flex items-center gap-1.5">
                        <Win98Icon name={w.icon} size={15} />
                        <span className="truncate max-w-[240px]">{w.title}</span>
                      </td>
                      <td className="px-2 py-1 capitalize">{w.state === 'minimized' ? 'Minimized' : 'Running'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-1.5 flex-wrap shrink-0">
            <button
              type="button"
              className="win98-btn px-2.5 py-1 text-[11px]"
              disabled={!selectedId}
              onClick={() => {
                if (selectedId) {
                  closeWindow(selectedId);
                  setSelectedId(null);
                }
              }}
            >
              End Task
            </button>
            <button
              type="button"
              className="win98-btn px-2.5 py-1 text-[11px]"
              disabled={!selectedId}
              onClick={() => selectedId && focusWindow(selectedId)}
            >
              Switch To
            </button>
            <button
              type="button"
              className="win98-btn px-2.5 py-1 text-[11px]"
              onClick={minimizeAllWindows}
            >
              Minimize All
            </button>
            <button
              type="button"
              className="win98-btn px-2.5 py-1 text-[11px] font-bold"
              onClick={() => openDialog({ type: 'run', title: 'Run', icon: 'run' })}
            >
              New Task...
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-3 overflow-auto p-1">
          <div className="win98-raised p-2.5 space-y-1.5">
            <div className="flex justify-between text-[11px] font-bold">
              <span>Window Activity History</span>
              <span className="text-[#008000]">{currentLoad}%</span>
            </div>
            <div className="h-[110px] bg-black border-2 border-t-[#404040] border-l-[#404040] border-r-white border-b-white p-1 flex items-end gap-[2px]">
              {history.map((val, idx) => (
                <div
                  key={idx}
                  className="flex-1 bg-[#22c55e]"
                  style={{ height: `${Math.max(4, val)}%` }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="win98-raised p-2.5 space-y-1">
              <div className="font-bold text-[#000080]">Session Totals</div>
              <div className="flex justify-between"><span>Open Windows:</span><strong>{windows.length}</strong></div>
              <div className="flex justify-between"><span>Desktop Icons:</span><strong>{desktopIcons.length}</strong></div>
              <div className="flex justify-between"><span>Installed Web Apps:</span><strong>{installedCount}</strong></div>
              <div className="flex justify-between"><span>Uptime:</span><strong>{formatUptime(uptimeSec)}</strong></div>
            </div>

            <div className="win98-raised p-2.5 space-y-1 flex flex-col justify-between">
              <div>
                <div className="font-bold text-[#000080]">Memory (Browser)</div>
                {usedMb !== null && limitMb !== null ? (
                  <>
                    <div className="flex justify-between"><span>JS Heap Used:</span><strong>{usedMb} MB</strong></div>
                    <div className="flex justify-between"><span>Heap Limit:</span><strong>{limitMb} MB</strong></div>
                  </>
                ) : (
                  <div className="text-[#555] text-[10.5px]">Live heap readout not exposed by this browser.</div>
                )}
              </div>
              <button
                type="button"
                className="win98-btn px-2 py-1 text-[10.5px] mt-2"
                onClick={() => openApp('ie', { url: 'app://installed' })}
              >
                Manage Web Apps...
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-[10.5px] pt-0.5 shrink-0">
        <div className="win98-sunken-thin px-2 flex-1">Windows: {windows.length}</div>
        <div className="win98-sunken-thin px-2">Activity: {currentLoad}%</div>
      </div>
    </div>
  );
};

export default TaskManagerApp;
