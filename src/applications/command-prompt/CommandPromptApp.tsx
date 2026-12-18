import React, { useEffect, useRef, useState } from 'react';
import { AppId, WindowInstance } from '../../types/os';
import { vfs } from '../../filesystem/vfs';
import { useOSStore } from '../../state/useOSStore';

const COLOR_MAP: Record<string, string> = {
  '0': '#000000',
  '1': '#000080',
  '2': '#008000',
  '3': '#008080',
  '4': '#800000',
  '5': '#800080',
  '6': '#808000',
  '7': '#c0c0c0',
  '8': '#808080',
  '9': '#0000ff',
  a: '#00ff00',
  b: '#00ffff',
  c: '#ff0000',
  d: '#ff00ff',
  e: '#ffff00',
  f: '#ffffff',
};

export const CommandPromptApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const openApp = useOSStore((s) => s.openApp);
  const computerName = useOSStore((s) => s.preferences.computerName);
  const userName = useOSStore((s) => s.preferences.userName);

  const [cwdId, setCwdId] = useState('drive-c');
  const [lines, setLines] = useState<string[]>([
    'Microsoft(R) Windows 98',
    '   (C) Web Edition DOS Simulator 1998.',
    '   Type HELP for available commands. Press TAB to autocomplete filenames.',
    '',
  ]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histCursor, setHistCursor] = useState(-1);
  const [bg, setBg] = useState('#000000');
  const [fg, setFg] = useState('#c0c0c0');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [lines]);

  const cwdPath = vfs.getPath(cwdId);

  const push = (...more: string[]) => setLines((prev) => [...prev, ...more]);

  const resolveRel = (arg: string) => {
    const cleaned = arg.replace(/\//g, '\\');
    if (cleaned === '\\') return vfs.getNode('drive-c');
    if (cleaned.startsWith('C:') || cleaned.startsWith('c:')) return vfs.resolvePath(cleaned);
    if (cleaned === '..') {
      const cur = vfs.getNode(cwdId);
      return cur?.parentId ? vfs.getNode(cur.parentId) : vfs.getNode('drive-c');
    }
    const base = cwdPath.endsWith('\\') ? cwdPath : `${cwdPath}\\`;
    return vfs.resolvePath(`${base}${cleaned}`);
  };

  const handleTabComplete = () => {
    const parts = input.split(' ');
    const last = parts[parts.length - 1] || '';
    const children = vfs.getChildren(cwdId);
    const match = children.find((n) => n.name.toLowerCase().startsWith(last.toLowerCase()));
    if (!match) return;
    parts[parts.length - 1] = match.name.includes(' ') ? `"${match.name}"` : match.name;
    setInput(parts.join(' '));
  };

  const execCommand = async (rawLine: string) => {
    const line = rawLine.trim();
    push(`${cwdPath}>${rawLine}`);
    if (!line) return;

    setCmdHistory((h) => [line, ...h.slice(0, 40)]);
    setHistCursor(-1);

    // Real file redirection: ECHO hello world > notes.txt (or >> append)
    const redirMatch = line.match(/^echo\s+(.+?)\s*(>>|>)\s*(.+)$/i);
    if (redirMatch) {
      const content = redirMatch[1].replace(/^"|"$/g, '');
      const op = redirMatch[2];
      const fileArg = redirMatch[3].trim().replace(/^"|"$/g, '');
      const existing = resolveRel(fileArg);
      if (existing && existing.type === 'file') {
        const nextContent = op === '>>' ? `${existing.content || ''}\n${content}` : content;
        await vfs.writeFileContent(existing.id, nextContent);
      } else {
        await vfs.createFile(cwdId, fileArg, content, 'text/plain', 'notepad', 'file-text');
      }
      bumpVfsVersion();
      push('');
      return;
    }

    const parts = line.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    const cmd = (parts[0] || '').toLowerCase();
    const args = parts.slice(1).map((a) => a.replace(/^"|"$/g, ''));

    switch (cmd) {
      case 'help':
        push(
          'Supported commands:',
          '  HELP                  Show this help list',
          '  DIR [path]            List files and folders with byte totals',
          '  CD [path]             Change directory (supports .. and \\)',
          '  CLS / CLEAR           Clear the screen',
          '  ECHO [text]           Display text (supports > and >> file redirection)',
          '  TYPE [file]           Display contents of a text file',
          '  FIND [text] [file]    Search for text inside a file',
          '  MKDIR / MD [name]     Create a folder',
          '  RMDIR / RD [name]     Move a folder to Recycle Bin',
          '  COPY [src] [dst]      Copy a file',
          '  DEL [file]            Move a file to Recycle Bin',
          '  RENAME / REN [a] [b]  Rename a file or folder',
          '  TREE                  Display directory tree',
          '  START [app|file]      Open an app or file (e.g. START notepad)',
          '  DATE / TIME           Show current date or time',
          '  VER / VOL             Show OS version or volume info',
          '  WHOAMI / SYSTEMINFO   Show user or virtual machine info',
          '  COLOR [bg][fg]        Change console colors (hex 0-F, e.g. COLOR 0A)',
          '  PING [host]           Test local offline loopback',
          '  EXIT                  Close Command Prompt',
          ''
        );
        break;
      case 'cls':
      case 'clear':
        setLines([]);
        break;
      case 'echo':
        push(args.join(' '), '');
        break;
      case 'date':
        push(`Current date is ${new Date().toLocaleDateString()}`, '');
        break;
      case 'time':
        push(`Current time is ${new Date().toLocaleTimeString()}`, '');
        break;
      case 'whoami':
        push(`${computerName}\\${userName}`, '');
        break;
      case 'systeminfo': {
        const used = vfs.getTotalUsedBytes();
        push(
          `Host Name:       ${computerName}`,
          `OS Name:         Windows 98 Web Edition`,
          `OS Version:      4.10.1998`,
          `Storage Engine:  Browser IndexedDB (VFS)`,
          `Used Space:      ${vfs.formatSize(used)}`,
          `Files Indexed:   ${vfs.getAllNodes().length}`,
          ''
        );
        break;
      }
      case 'ver':
        push('', 'Windows 98 Web Edition [Version 4.10.1998]', '');
        break;
      case 'vol':
        push(' Volume in drive C is WIN98_WEB', ' Volume Serial Number is 1998-0625', '');
        break;
      case 'ping': {
        const host = args[0] || 'localhost';
        if (host === 'localhost' || host === '127.0.0.1') {
          push(
            `Pinging ${host} [127.0.0.1] with 32 bytes of data:`,
            'Reply from 127.0.0.1: bytes=32 time<1ms TTL=128',
            'Reply from 127.0.0.1: bytes=32 time<1ms TTL=128',
            '',
            'Packets: Sent = 2, Received = 2, Lost = 0 (0% loss)',
            ''
          );
        } else {
          push(`Offline mode: cannot reach external host '${host}' from MS-DOS Prompt.`, '');
        }
        break;
      }
      case 'color': {
        const code = (args[0] || '07').toLowerCase();
        if (code.length === 2 && COLOR_MAP[code[0]] && COLOR_MAP[code[1]]) {
          setBg(COLOR_MAP[code[0]]);
          setFg(COLOR_MAP[code[1]]);
        } else {
          setBg('#000000');
          setFg('#c0c0c0');
        }
        break;
      }
      case 'dir': {
        const targetId = args[0] ? resolveRel(args[0])?.id : cwdId;
        if (!targetId) {
          push('File Not Found', '');
          break;
        }
        const children = vfs.getChildren(targetId);
        let fileCount = 0;
        let dirCount = 0;
        let totalBytes = 0;
        push(` Directory of ${vfs.getPath(targetId)}`, '');
        children.forEach((n) => {
          const dt = new Date(n.updatedAt).toLocaleDateString().padEnd(12);
          if (n.type === 'folder') {
            dirCount++;
            push(`${dt} <DIR>       ${n.name}`);
          } else {
            fileCount++;
            totalBytes += n.size;
            push(`${dt} ${String(n.size).padStart(10)}  ${n.name}`);
          }
        });
        push(`        ${fileCount} file(s)    ${totalBytes.toLocaleString()} bytes`);
        push(`        ${dirCount} dir(s)     ${(2 * 1024 * 1024 * 1024 - vfs.getTotalUsedBytes()).toLocaleString()} bytes free`, '');
        break;
      }
      case 'cd':
      case 'chdir': {
        if (!args[0]) {
          push(cwdPath, '');
          break;
        }
        const target = resolveRel(args[0]);
        if (!target || target.type === 'file') {
          push('The system cannot find the path specified.', '');
        } else {
          setCwdId(target.id);
        }
        break;
      }
      case 'type': {
        const node = args[0] ? resolveRel(args[0]) : undefined;
        if (!node || node.type !== 'file') {
          push('The system cannot find the file specified.', '');
        } else {
          push(...(node.content || '').split('\n'), '');
        }
        break;
      }
      case 'find': {
        if (args.length < 2) {
          push('Usage: FIND "text" filename', '');
          break;
        }
        const needle = args[0].toLowerCase();
        const node = resolveRel(args[1]);
        if (!node || node.type !== 'file') {
          push('File not found - ' + args[1], '');
          break;
        }
        push(`---------- ${node.name.toUpperCase()}`);
        const matches = (node.content || '').split('\n').filter((l) => l.toLowerCase().includes(needle));
        if (matches.length === 0) push('(no matches)');
        else push(...matches);
        push('');
        break;
      }
      case 'mkdir':
      case 'md':
        if (!args[0]) push('The syntax of the command is incorrect.', '');
        else {
          await vfs.createFolder(cwdId, args[0]);
          bumpVfsVersion();
          push('');
        }
        break;
      case 'rmdir':
      case 'rd': {
        const target = args[0] ? resolveRel(args[0]) : undefined;
        if (!target || target.type !== 'folder') push('Directory not found.', '');
        else {
          await vfs.moveToTrash(target.id);
          bumpVfsVersion();
          push('');
        }
        break;
      }
      case 'del':
      case 'erase': {
        const target = args[0] ? resolveRel(args[0]) : undefined;
        if (!target || target.type !== 'file') push('Could Not Find File.', '');
        else {
          await vfs.moveToTrash(target.id);
          bumpVfsVersion();
          push('');
        }
        break;
      }
      case 'rename':
      case 'ren': {
        if (!args[0] || !args[1]) {
          push('The syntax of the command is incorrect.', '');
          break;
        }
        const target = resolveRel(args[0]);
        if (!target || target.type === 'drive') push('File not found.', '');
        else {
          await vfs.rename(target.id, args[1]);
          bumpVfsVersion();
          push('');
        }
        break;
      }
      case 'copy': {
        if (!args[0] || !args[1]) {
          push('Usage: COPY [source] [destination]', '');
          break;
        }
        const src = resolveRel(args[0]);
        if (!src || src.type !== 'file') {
          push('The system cannot find the file specified.', '');
          break;
        }
        const dstNode = resolveRel(args[1]);
        if (dstNode && dstNode.type !== 'file') {
          await vfs.copyNode(src.id, dstNode.id);
        } else {
          await vfs.createFile(cwdId, args[1], src.content || '', src.mimeType, src.appId, src.icon);
        }
        bumpVfsVersion();
        push('        1 file(s) copied.', '');
        break;
      }
      case 'tree':
        push(...vfs.formatTree(cwdId), '');
        break;
      case 'start': {
        const target = (args[0] || '').toLowerCase();
        const appAliases: Record<string, AppId> = {
          notepad: 'notepad',
          calc: 'calculator',
          calculator: 'calculator',
          paint: 'paint',
          mspaint: 'paint',
          wordpad: 'wordpad',
          explorer: 'explorer',
          ie: 'ie',
          outlook: 'outlook',
          control: 'control-panel',
          minesweeper: 'minesweeper',
          solitaire: 'solitaire',
          freecell: 'freecell',
          hearts: 'hearts',
          pinball: 'pinball',
        };
        if (target in appAliases) {
          openApp(appAliases[target]);
        } else if (args[0]) {
          const node = resolveRel(args[0]);
          if (node?.type === 'file') openApp(node.appId || 'notepad', { fileId: node.id, title: node.name });
          else if (node) openApp('explorer', { path: vfs.getPath(node.id) });
          else push(`Cannot find '${args[0]}'.`, '');
        } else {
          openApp('explorer', { path: cwdPath });
        }
        break;
      }
      case 'notepad':
        openApp('notepad');
        break;
      case 'calc':
        openApp('calculator');
        break;
      case 'paint':
      case 'mspaint':
        openApp('paint');
        break;
      case 'explorer':
        openApp('explorer', { path: cwdPath });
        break;
      case 'exit':
        closeWindow(win.id);
        break;
      default:
        push(`Bad command or file name: '${cmd}'`, '');
    }
  };

  return (
    <div
      className="flex-1 flex flex-col p-2 font-mono text-[13px] overflow-auto cursor-text min-h-0"
      style={{ backgroundColor: bg, color: fg }}
      onClick={() => inputRef.current?.focus()}
    >
      <div className="whitespace-pre-wrap break-words leading-snug">
        {lines.map((l, i) => (
          <div key={i}>{l || '\u00A0'}</div>
        ))}
      </div>
      <form
        className="flex items-center mt-0.5"
        onSubmit={(e) => {
          e.preventDefault();
          const val = input;
          setInput('');
          execCommand(val);
        }}
      >
        <span className="shrink-0 mr-1">{cwdPath}&gt;</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              handleTabComplete();
            } else if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
              e.preventDefault();
              const next = Math.min(cmdHistory.length - 1, histCursor + 1);
              setHistCursor(next);
              setInput(cmdHistory[next]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              const next = Math.max(-1, histCursor - 1);
              setHistCursor(next);
              setInput(next === -1 ? '' : cmdHistory[next]);
            }
          }}
          className="flex-1 bg-transparent border-0 outline-none font-mono text-[13px]"
          style={{ color: fg, caretColor: fg }}
          autoFocus
        />
      </form>
      <div ref={bottomRef} />
    </div>
  );
};

export default CommandPromptApp;
