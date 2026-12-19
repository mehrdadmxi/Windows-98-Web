import React, { useState } from 'react';
import { AppId, DialogInstance, IconName, VfsNode } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../icons/Win98Icons';
import { vfs } from '../../filesystem/vfs';
import { soundEngine } from '../../utils/sounds';

const DialogShell: React.FC<{
  title: string;
  icon?: IconName;
  width?: number;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, icon, width = 380, onClose, children }) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const startDrag = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const orig = { ...offset };
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      setOffset({
        x: orig.x + (ev.clientX - sx),
        y: orig.y + (ev.clientY - sy),
      });
    };
    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      className="fixed inset-0 z-[9960] flex items-center justify-center bg-black/15 p-2"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="win98-window max-w-full"
        style={{ width, transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <div
          className="win98-titlebar-active h-[18px] px-[2px] flex items-center justify-between font-bold select-none touch-none cursor-default"
          onPointerDown={startDrag}
        >
          <div className="flex items-center gap-[4px] truncate pl-[1px]">
            {icon && <Win98Icon name={icon} size={14} />}
            <span className="truncate text-[11px]">{title}</span>
          </div>
          <button
            type="button"
            className="win98-btn w-[16px] h-[14px] flex items-center justify-center p-0 shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label="Close"
          >
            <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges">
              <path d="M0 0 H2 V1 H3 V2 H5 V1 H6 V0 H8 V1 H7 V2 H6 V3 H5 V4 H6 V5 H7 V6 H8 V7 H6 V6 H5 V5 H3 V6 H2 V7 H0 V6 H1 V5 H2 V4 H3 V3 H2 V2 H1 V1 H0 Z" fill="#000" />
            </svg>
          </button>
        </div>
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
};

const RunDialog: React.FC<{ dlg: DialogInstance }> = ({ dlg }) => {
  const closeDialog = useOSStore((s) => s.closeDialog);
  const openApp = useOSStore((s) => s.openApp);
  const openDialog = useOSStore((s) => s.openDialog);
  const showMessage = useOSStore((s) => s.showMessage);
  const [cmd, setCmd] = useState('notepad');

  const run = (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = cmd.trim().toLowerCase();
    if (raw === 'winver' || raw === 'winver.exe') {
      closeDialog(dlg.id);
      openDialog({ type: 'about', title: 'About Windows' });
      return;
    }
    const aliases: Record<string, AppId> = {
      notepad: 'notepad',
      'notepad.exe': 'notepad',
      calc: 'calculator',
      'calc.exe': 'calculator',
      calculator: 'calculator',
      mspaint: 'paint',
      paint: 'paint',
      pbrush: 'paint',
      'pbrush.exe': 'paint',
      wordpad: 'wordpad',
      write: 'wordpad',
      charmap: 'charmap',
      cmd: 'cmd',
      command: 'cmd',
      'command.com': 'cmd',
      dos: 'cmd',
      explorer: 'explorer',
      'explorer.exe': 'explorer',
      iexplore: 'ie',
      'iexplore.exe': 'ie',
      ie: 'ie',
      outlook: 'outlook',
      control: 'control-panel',
      'control.exe': 'control-panel',
      'control panel': 'control-panel',
      winmine: 'minesweeper',
      minesweeper: 'minesweeper',
      sol: 'solitaire',
      solitaire: 'solitaire',
      freecell: 'freecell',
      mshearts: 'hearts',
      hearts: 'hearts',
      pinball: 'pinball',
      sndrec32: 'sound-recorder',
      sndvol32: 'volume-control',
      mplayer2: 'media-player',
      winhlp32: 'help',
      help: 'help',
    };
    if (raw in aliases) {
      closeDialog(dlg.id);
      openApp(aliases[raw]);
    } else if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('web://') || raw.startsWith('home://')) {
      closeDialog(dlg.id);
      openApp('ie', { url: cmd.trim() });
    } else if (raw.startsWith('c:\\') || raw.startsWith('c:/')) {
      const node = vfs.resolvePath(cmd.trim());
      if (node) {
        closeDialog(dlg.id);
        if (node.type === 'file') {
          openApp(node.appId || 'notepad', { fileId: node.id, title: node.name });
        } else {
          openApp('explorer', { path: vfs.getPath(node.id) });
        }
      } else {
        showMessage({
          title: cmd.trim(),
          message: `Cannot find the file '${cmd.trim()}' (or one of its components). Make sure the path and filename are correct.`,
          severity: 'error',
        });
      }
    } else if (raw) {
      showMessage({
        title: cmd.trim(),
        message: `Windows cannot find '${cmd.trim()}'. You may have typed the name incorrectly in the Run dialog box.`,
        severity: 'error',
      });
    }
  };

  return (
    <DialogShell title="Run" icon="run" width={360} onClose={() => closeDialog(dlg.id)}>
      <form onSubmit={run}>
        <div className="flex gap-3 mb-3">
          <Win98Icon name="run" size={32} />
          <p className="leading-snug">
            Type the name of a program, folder, document, or Internet resource, and Windows will open it for you.
          </p>
        </div>
        <div className="flex items-center gap-2 mb-4">
          <label className="w-[40px]">Open:</label>
          <input
            type="text"
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            className="win98-sunken flex-1 px-1.5 py-[3px] bg-white"
            autoFocus
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="submit" className="win98-btn win98-btn-default px-4 py-1 min-w-[70px]">
            OK
          </button>
          <button type="button" className="win98-btn px-4 py-1 min-w-[70px]" onClick={() => closeDialog(dlg.id)}>
            Cancel
          </button>
          <button
            type="button"
            className="win98-btn px-3 py-1"
            onClick={() => {
              openDialog({
                type: 'file-open',
                title: 'Browse',
                onResolve: (node) => {
                  const f = node as VfsNode;
                  if (f) setCmd(vfs.getPath(f.id));
                },
              });
            }}
          >
            Browse...
          </button>
        </div>
      </form>
    </DialogShell>
  );
};

const ShutdownDialog: React.FC<{ dlg: DialogInstance }> = ({ dlg }) => {
  const closeDialog = useOSStore((s) => s.closeDialog);
  const setBootPhase = useOSStore((s) => s.setBootPhase);
  const restartSystem = useOSStore((s) => s.restartSystem);
  const [choice, setChoice] = useState<'shutdown' | 'restart' | 'logoff'>('shutdown');

  const ok = () => {
    closeDialog(dlg.id);
    if (choice === 'shutdown') {
      soundEngine.play('shutdown');
      setBootPhase('shutting_down');
    } else if (choice === 'restart') {
      restartSystem();
    } else {
      setBootPhase('logged_off');
    }
  };

  return (
    <DialogShell title="Shut Down Windows" icon="shutdown" width={350} onClose={() => closeDialog(dlg.id)}>
      <div className="flex gap-3 mb-4">
        <Win98Icon name="shutdown" size={32} />
        <div className="flex-1">
          <p className="mb-2.5 font-normal">What do you want the computer to do?</p>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" className="win98-radio" checked={choice === 'shutdown'} onChange={() => setChoice('shutdown')} />
              Shut down
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" className="win98-radio" checked={choice === 'restart'} onChange={() => setChoice('restart')} />
              Restart
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" className="win98-radio" checked={choice === 'logoff'} onChange={() => setChoice('logoff')} />
              Log off current user
            </label>
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="win98-btn win98-btn-default px-4 py-1 min-w-[72px]" onClick={ok}>
          OK
        </button>
        <button type="button" className="win98-btn px-4 py-1 min-w-[72px]" onClick={() => closeDialog(dlg.id)}>
          Cancel
        </button>
      </div>
    </DialogShell>
  );
};

const FindDialog: React.FC<{ dlg: DialogInstance }> = ({ dlg }) => {
  const closeDialog = useOSStore((s) => s.closeDialog);
  const openApp = useOSStore((s) => s.openApp);
  const [query, setQuery] = useState('');
  const [contains, setContains] = useState('');
  const [results, setResults] = useState<VfsNode[]>([]);
  const [searched, setSearched] = useState(false);

  const doSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = query.trim();
    const c = contains.trim().toLowerCase();
    const found = vfs.search(q).filter((node) => {
      if (!c) return true;
      return (node.content || '').toLowerCase().includes(c);
    });
    setResults(found);
    setSearched(true);
  };

  return (
    <DialogShell title="Find: All Files" icon="find" width={460} onClose={() => closeDialog(dlg.id)}>
      <form onSubmit={doSearch} className="space-y-1.5 mb-3">
        <div className="flex gap-2 items-center">
          <label className="w-[88px] whitespace-nowrap">Named:</label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="win98-sunken flex-1 px-1.5 py-[3px] bg-white"
            placeholder="e.g. readme, .txt, welcome"
            autoFocus
          />
          <button type="submit" className="win98-btn win98-btn-default px-3 py-1 min-w-[78px]">
            Find Now
          </button>
        </div>
        <div className="flex gap-2 items-center">
          <label className="w-[88px] whitespace-nowrap">Containing text:</label>
          <input
            type="text"
            value={contains}
            onChange={(e) => setContains(e.target.value)}
            className="win98-sunken flex-1 px-1.5 py-[3px] bg-white"
            placeholder="Optional content search"
          />
          <button
            type="button"
            className="win98-btn px-3 py-1 min-w-[78px]"
            onClick={() => {
              setQuery('');
              setContains('');
              setResults([]);
              setSearched(false);
            }}
          >
            New Search
          </button>
        </div>
      </form>
      <div className="win98-sunken bg-white h-[180px] overflow-auto">
        {!searched ? (
          <div className="p-3 text-[#808080]">Enter a filename or text and click Find Now.</div>
        ) : results.length === 0 ? (
          <div className="p-3 text-[#808080]">No items match your search.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-[var(--win-face)] sticky top-0">
              <tr>
                <th className="px-2 py-1 border-b border-[var(--win-shadow)] font-normal">Name</th>
                <th className="px-2 py-1 border-b border-[var(--win-shadow)] font-normal">In Folder</th>
                <th className="px-2 py-1 border-b border-[var(--win-shadow)] font-normal text-right">Size</th>
              </tr>
            </thead>
            <tbody>
              {results.map((node) => (
                <tr
                  key={node.id}
                  className="hover:bg-[var(--win-select)] hover:text-[var(--win-select-text)] cursor-default"
                  onDoubleClick={() => {
                    if (node.type === 'folder') {
                      openApp('explorer', { path: vfs.getPath(node.id) });
                    } else {
                      openApp(node.appId || 'notepad', { fileId: node.id, title: node.name });
                    }
                    closeDialog(dlg.id);
                  }}
                >
                  <td className="px-2 py-1 flex items-center gap-1.5">
                    <Win98Icon name={node.icon || (node.type === 'folder' ? 'folder' : 'file-text')} size={14} />
                    <span>{node.name}</span>
                  </td>
                  <td className="px-2 py-1 truncate max-w-[160px]">
                    {node.parentId ? vfs.getPath(node.parentId) : 'C:\\'}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {node.type === 'folder' ? '' : vfs.formatSize(node.size)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="flex justify-between items-center mt-2">
        <span className="text-[11px]">{searched ? `${results.length} file(s) found` : 'Ready'}</span>
        <button type="button" className="win98-btn px-4 py-1" onClick={() => closeDialog(dlg.id)}>
          Close
        </button>
      </div>
    </DialogShell>
  );
};

const FilePickerDialog: React.FC<{ dlg: DialogInstance }> = ({ dlg }) => {
  const closeDialog = useOSStore((s) => s.closeDialog);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const openDialog = useOSStore((s) => s.openDialog);
  const isSave = dlg.type === 'file-save';
  const [folderId, setFolderId] = useState<string>('dir-mydocs');
  const [fileName, setFileName] = useState<string>((dlg.data?.defaultName as string) || 'Untitled.txt');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const folders = vfs.getAllNodes().filter((n) => (n.type === 'drive' || n.type === 'folder') && !n.trashed);
  const items = vfs.getChildren(folderId);

  const createFolderHere = () => {
    openDialog({
      type: 'rename',
      title: 'New Folder',
      icon: 'folder',
      data: { initialName: 'New Folder' },
      onResolve: async (newName) => {
        if (typeof newName === 'string' && newName.trim()) {
          await vfs.createFolder(folderId, newName.trim());
          bumpVfsVersion();
          setTick((t) => t + 1);
        }
      },
    });
  };

  const confirm = () => {
    if (isSave) {
      if (!fileName.trim()) return;
      dlg.onResolve?.({ parentId: folderId, fileName: fileName.trim() });
      closeDialog(dlg.id);
    } else {
      if (!selectedId) return;
      const node = vfs.getNode(selectedId);
      if (node?.type === 'folder') {
        setFolderId(node.id);
        setSelectedId(null);
      } else if (node) {
        dlg.onResolve?.(node);
        closeDialog(dlg.id);
      }
    }
  };

  return (
    <DialogShell title={dlg.title} icon={isSave ? 'documents' : 'folder-open'} width={436} onClose={() => closeDialog(dlg.id)}>
      <div className="flex items-center gap-1.5 mb-2">
        <label className="w-[50px]">{isSave ? 'Save in:' : 'Look in:'}</label>
        <select
          value={folderId}
          onChange={(e) => {
            setFolderId(e.target.value);
            setSelectedId(null);
          }}
          className="win98-sunken flex-1 px-1 py-0.5 bg-white"
        >
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {vfs.getPath(f.id)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="win98-btn px-2 py-0.5"
          title="Up one level"
          onClick={() => {
            const cur = vfs.getNode(folderId);
            if (cur?.parentId) setFolderId(cur.parentId);
          }}
        >
          ↑
        </button>
        <button
          type="button"
          className="win98-btn px-1.5 py-0.5 flex items-center"
          title="Create New Folder"
          onClick={createFolderHere}
        >
          <Win98Icon name="folder" size={14} />
        </button>
      </div>

      <div className="win98-sunken bg-white h-[170px] overflow-auto p-1 mb-2.5">
        {items.length === 0 ? (
          <div className="p-2 text-[#808080]">This folder is empty.</div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                if (item.type === 'file') setFileName(item.name);
              }}
              onDoubleClick={() => {
                if (item.type === 'folder') {
                  setFolderId(item.id);
                  setSelectedId(null);
                } else {
                  setSelectedId(item.id);
                  setFileName(item.name);
                  if (isSave) {
                    dlg.onResolve?.({ parentId: folderId, fileName: item.name });
                  } else {
                    dlg.onResolve?.(item);
                  }
                  closeDialog(dlg.id);
                }
              }}
              className={`w-full flex items-center gap-1.5 px-1.5 py-[2px] text-left ${
                selectedId === item.id ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
              }`}
            >
              <Win98Icon name={item.icon || (item.type === 'folder' ? 'folder' : 'file-text')} size={14} />
              <span className="truncate">{item.name}</span>
            </button>
          ))
        )}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <label className="w-[64px]">File name:</label>
        <input
          type="text"
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          className="win98-sunken flex-1 px-1.5 py-[2px] bg-white"
          onKeyDown={(e) => e.key === 'Enter' && confirm()}
        />
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" className="win98-btn win98-btn-default px-4 py-1 min-w-[70px]" onClick={confirm}>
          {isSave ? 'Save' : 'Open'}
        </button>
        <button type="button" className="win98-btn px-4 py-1 min-w-[70px]" onClick={() => closeDialog(dlg.id)}>
          Cancel
        </button>
      </div>
    </DialogShell>
  );
};

const RenameDialog: React.FC<{ dlg: DialogInstance }> = ({ dlg }) => {
  const closeDialog = useOSStore((s) => s.closeDialog);
  const [name, setName] = useState((dlg.data?.initialName as string) || '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    dlg.onResolve?.(name.trim());
    closeDialog(dlg.id);
  };

  return (
    <DialogShell title={dlg.title} icon={dlg.icon || 'folder'} width={340} onClose={() => closeDialog(dlg.id)}>
      <form onSubmit={submit}>
        <label className="block mb-2">Enter new name:</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="win98-sunken w-full px-1.5 py-1 bg-white mb-4"
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <button type="submit" className="win98-btn win98-btn-default px-4 py-1 min-w-[70px]">
            OK
          </button>
          <button type="button" className="win98-btn px-4 py-1 min-w-[70px]" onClick={() => closeDialog(dlg.id)}>
            Cancel
          </button>
        </div>
      </form>
    </DialogShell>
  );
};

export const SystemDialogs: React.FC = () => {
  const dialogs = useOSStore((s) => s.dialogs);
  const closeDialog = useOSStore((s) => s.closeDialog);

  if (dialogs.length === 0) return null;

  return (
    <>
      {dialogs.map((dlg) => {
        if (dlg.type === 'run') return <RunDialog key={dlg.id} dlg={dlg} />;
        if (dlg.type === 'shutdown') return <ShutdownDialog key={dlg.id} dlg={dlg} />;
        if (dlg.type === 'find') return <FindDialog key={dlg.id} dlg={dlg} />;
        if (dlg.type === 'file-open' || dlg.type === 'file-save') return <FilePickerDialog key={dlg.id} dlg={dlg} />;
        if (dlg.type === 'rename') return <RenameDialog key={dlg.id} dlg={dlg} />;

        if (dlg.type === 'logoff') {
          return (
            <DialogShell key={dlg.id} title="Log Off Windows" icon="logoff" width={320} onClose={() => closeDialog(dlg.id)}>
              <div className="flex gap-3 items-center mb-4">
                <Win98Icon name="logoff" size={32} />
                <p>Are you sure you want to log off?</p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="win98-btn win98-btn-default px-4 py-1 min-w-[66px]"
                  onClick={() => {
                    closeDialog(dlg.id);
                    useOSStore.getState().setBootPhase('logged_off');
                  }}
                >
                  Yes
                </button>
                <button type="button" className="win98-btn px-4 py-1 min-w-[66px]" onClick={() => closeDialog(dlg.id)}>
                  No
                </button>
              </div>
            </DialogShell>
          );
        }

        if (dlg.type === 'about') {
          return (
            <DialogShell key={dlg.id} title={dlg.title || 'About Windows'} icon="windows-flag" width={380} onClose={() => closeDialog(dlg.id)}>
              <div className="bg-white border-b-2 border-[#0055a5] -mx-3 -mt-3 px-4 py-3 mb-3 flex items-center justify-between gap-3">
                <img
                  src="/assets/aistudio/Windows_2000_logo_with_wordmark_31dcf322.png"
                  alt="Microsoft Windows 2000"
                  className="h-[58px] w-auto object-contain select-none"
                  draggable={false}
                />
                <div className="text-right text-[10px] text-[#404040]">
                  <div className="font-bold text-[#000080]">Web Edition</div>
                  <div>v5.00.2195</div>
                </div>
              </div>
              <div className="text-[11px] space-y-1 mb-4">
                <p>Interactive browser-based classic desktop environment.</p>
                <p>Virtual Drive C:\ persisted in IndexedDB.</p>
                <p>Preferences &amp; desktop layout saved in localStorage.</p>
              </div>
              <div className="flex justify-end">
                <button type="button" className="win98-btn win98-btn-default px-5 py-1" onClick={() => closeDialog(dlg.id)}>
                  OK
                </button>
              </div>
            </DialogShell>
          );
        }

        if (dlg.type === 'properties') {
          const data = dlg.data || {};
          return (
            <DialogShell key={dlg.id} title={dlg.title} icon={dlg.icon} width={340} onClose={() => closeDialog(dlg.id)}>
              <div className="flex items-center gap-3 mb-3">
                <Win98Icon name={(data.icon as IconName) || dlg.icon || 'file-text'} size={32} />
                <div className="font-bold text-[12px] break-all">{String(data.name || dlg.title)}</div>
              </div>
              <hr className="win98-hr my-2" />
              <div className="space-y-1.5 text-[11px] mb-4">
                {Object.entries(data)
                  .filter(([k]) => k !== 'icon' && k !== 'name')
                  .map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[84px_1fr] gap-2">
                      <span className="capitalize text-[#404040]">{k}:</span>
                      <span className="break-all">{String(v)}</span>
                    </div>
                  ))}
              </div>
              <div className="flex justify-end">
                <button type="button" className="win98-btn win98-btn-default px-5 py-1" onClick={() => closeDialog(dlg.id)}>
                  OK
                </button>
              </div>
            </DialogShell>
          );
        }

        if (dlg.type === 'delete-confirm') {
          return (
            <DialogShell key={dlg.id} title={dlg.title} icon="msg-question" width={360} onClose={() => closeDialog(dlg.id)}>
              <div className="flex gap-3 items-start mb-4">
                <Win98Icon name="msg-question" size={32} />
                <p className="leading-snug pt-1">{dlg.message}</p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="win98-btn win98-btn-default px-4 py-1 min-w-[66px]"
                  onClick={() => {
                    dlg.onResolve?.(true);
                    closeDialog(dlg.id);
                  }}
                >
                  Yes
                </button>
                <button
                  type="button"
                  className="win98-btn px-4 py-1 min-w-[66px]"
                  onClick={() => {
                    dlg.onResolve?.(false);
                    closeDialog(dlg.id);
                  }}
                >
                  No
                </button>
              </div>
            </DialogShell>
          );
        }

        // Standard Message Box
        return (
          <DialogShell key={dlg.id} title={dlg.title} icon={dlg.icon} width={360} onClose={() => closeDialog(dlg.id)}>
            <div className="flex gap-3 items-start mb-4">
              <Win98Icon name={dlg.icon || 'msg-info'} size={32} />
              <p className="leading-snug whitespace-pre-wrap pt-1">{dlg.message}</p>
            </div>
            <div className="flex justify-center gap-2">
              {(dlg.buttons || [{ label: 'OK', primary: true, value: 'ok' }]).map((btn) => (
                <button
                  key={btn.value}
                  type="button"
                  className={`win98-btn px-4 py-1 min-w-[70px] ${btn.primary ? 'win98-btn-default' : ''}`}
                  onClick={() => {
                    dlg.onResolve?.(btn.value);
                    closeDialog(dlg.id);
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </DialogShell>
        );
      })}
    </>
  );
};
