import React, { useEffect, useRef, useState } from 'react';
import { VfsNode, WindowInstance } from '../../types/os';
import { vfs } from '../../filesystem/vfs';
import { useOSStore } from '../../state/useOSStore';
import { AppMenuBar } from '../../components/windows/AppMenuBar';

export const NotepadApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const updateWindowTitle = useOSStore((s) => s.updateWindowTitle);
  const openDialog = useOSStore((s) => s.openDialog);
  const showMessage = useOSStore((s) => s.showMessage);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const closeWindow = useOSStore((s) => s.closeWindow);

  const [fileId, setFileId] = useState<string | null>(win.params?.fileId || null);
  const [fileName, setFileName] = useState<string>('Untitled');
  const [text, setText] = useState<string>(win.params?.content || '');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);
  const [showStatusBar, setShowStatusBar] = useState(true);
  const [findOpen, setFindOpen] = useState(false);
  const [gotoOpen, setGotoOpen] = useState(false);
  const [gotoLine, setGotoLine] = useState('1');
  const [printPreview, setPrintPreview] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (win.params?.fileId) {
      const node = vfs.getNode(win.params.fileId);
      if (node) {
        setFileId(node.id);
        setFileName(node.name);
        setText(node.content || '');
        setUndoStack([]);
        setRedoStack([]);
        setDirty(false);
        updateWindowTitle(win.id, `${node.name} - Notepad`, 'notepad');
      }
    }
  }, [win.params?.fileId, win.id, updateWindowTitle]);

  const syncTitle = (name: string, isDirty: boolean) => {
    updateWindowTitle(win.id, `${isDirty ? '*' : ''}${name} - Notepad`, 'notepad');
  };

  const applyText = (next: string) => {
    setUndoStack((s) => [...s.slice(-49), text]);
    setRedoStack([]);
    setText(next);
    if (!dirty) {
      setDirty(true);
      syncTitle(fileName, true);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, text]);
    setText(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, text]);
    setText(next);
  };

  const handleNew = () => {
    setFileId(null);
    setFileName('Untitled');
    setText('');
    setUndoStack([]);
    setRedoStack([]);
    setDirty(false);
    syncTitle('Untitled', false);
  };

  const handleOpen = () => {
    openDialog({
      type: 'file-open',
      title: 'Open',
      onResolve: (node) => {
        const f = node as VfsNode;
        if (!f) return;
        setFileId(f.id);
        setFileName(f.name);
        setText(f.content || '');
        setUndoStack([]);
        setRedoStack([]);
        setDirty(false);
        syncTitle(f.name, false);
      },
    });
  };

  const handleSaveAs = () => {
    openDialog({
      type: 'file-save',
      title: 'Save As',
      data: { defaultName: fileName.endsWith('.txt') ? fileName : `${fileName}.txt` },
      onResolve: async (res) => {
        const { parentId, fileName: targetName } = res as { parentId: string; fileName: string };
        const created = await vfs.createFile(parentId, targetName, text, 'text/plain', 'notepad', 'file-text');
        setFileId(created.id);
        setFileName(created.name);
        setDirty(false);
        syncTitle(created.name, false);
        bumpVfsVersion();
      },
    });
  };

  const handleSave = async () => {
    if (!fileId) {
      handleSaveAs();
      return;
    }
    await vfs.writeFileContent(fileId, text);
    setDirty(false);
    syncTitle(fileName, false);
    bumpVfsVersion();
  };

  const updateCursor = () => {
    const el = textareaRef.current;
    if (!el) return;
    const before = el.value.slice(0, el.selectionStart);
    const lines = before.split('\n');
    setCursorPos({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  const goToLineNumber = () => {
    const num = Math.max(1, parseInt(gotoLine, 10) || 1);
    const lines = text.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(num - 1, lines.length - 1); i++) {
      offset += lines[i].length + 1;
    }
    textareaRef.current?.focus();
    textareaRef.current?.setSelectionRange(offset, offset);
    setGotoOpen(false);
    updateCursor();
  };

  const findNext = () => {
    if (!findText || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionEnd;
    let idx = text.toLowerCase().indexOf(findText.toLowerCase(), start);
    if (idx === -1) idx = text.toLowerCase().indexOf(findText.toLowerCase(), 0);
    if (idx === -1) {
      showMessage({ title: 'Notepad', message: `Cannot find "${findText}".`, severity: 'info' });
    } else {
      el.focus();
      el.setSelectionRange(idx, idx + findText.length);
      updateCursor();
    }
  };

  const replaceAll = () => {
    if (!findText) return;
    const next = text.split(findText).join(replaceText);
    if (next !== text) applyText(next);
  };

  return (
    <div
      className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0 relative"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSave();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          setFindOpen(true);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
          e.preventDefault();
          setGotoOpen(true);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
        }
      }}
    >
      <AppMenuBar
        sections={[
          {
            label: 'File',
            items: [
              { label: 'New', shortcut: 'Ctrl+N', onClick: handleNew },
              { label: 'Open...', shortcut: 'Ctrl+O', onClick: handleOpen },
              { label: 'Save', shortcut: 'Ctrl+S', onClick: handleSave },
              { label: 'Save As...', onClick: handleSaveAs },
              { separator: true },
              { label: 'Print Preview...', onClick: () => setPrintPreview(true) },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
          {
            label: 'Edit',
            items: [
              { label: 'Undo', shortcut: 'Ctrl+Z', disabled: undoStack.length === 0, onClick: handleUndo },
              { label: 'Redo', shortcut: 'Ctrl+Y', disabled: redoStack.length === 0, onClick: handleRedo },
              { separator: true },
              { label: 'Find...', shortcut: 'Ctrl+F', onClick: () => setFindOpen(true) },
              { label: 'Go To...', shortcut: 'Ctrl+G', onClick: () => { setGotoLine(String(cursorPos.line)); setGotoOpen(true); } },
              { label: 'Select All', shortcut: 'Ctrl+A', onClick: () => textareaRef.current?.select() },
              {
                label: 'Time/Date',
                shortcut: 'F5',
                onClick: () => applyText(text + new Date().toLocaleString()),
              },
            ],
          },
          {
            label: 'Format',
            items: [
              { label: 'Word Wrap', checked: wordWrap, onClick: () => setWordWrap(!wordWrap) },
            ],
          },
          {
            label: 'View',
            items: [
              { label: 'Status Bar', checked: showStatusBar, onClick: () => setShowStatusBar(!showStatusBar) },
            ],
          },
        ]}
      />

      {findOpen && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 border-b border-[var(--win-shadow)] bg-[var(--win-face)] shrink-0">
          <label>Find:</label>
          <input
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            className="win98-sunken bg-white px-1 py-0.5 w-[120px]"
            onKeyDown={(e) => e.key === 'Enter' && findNext()}
          />
          <label>Replace:</label>
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            className="win98-sunken bg-white px-1 py-0.5 w-[120px]"
          />
          <button type="button" className="win98-btn px-2 py-0.5" onClick={findNext}>Find Next</button>
          <button type="button" className="win98-btn px-2 py-0.5" onClick={replaceAll}>Replace All</button>
          <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setFindOpen(false)}>×</button>
        </div>
      )}

      {gotoOpen && (
        <div className="flex items-center gap-2 px-2 py-1 border-b border-[var(--win-shadow)] bg-[var(--win-face)] shrink-0">
          <label>Line number:</label>
          <input
            type="number"
            min={1}
            value={gotoLine}
            onChange={(e) => setGotoLine(e.target.value)}
            className="win98-sunken bg-white px-1 py-0.5 w-[80px]"
            onKeyDown={(e) => e.key === 'Enter' && goToLineNumber()}
            autoFocus
          />
          <button type="button" className="win98-btn px-2.5 py-0.5" onClick={goToLineNumber}>Go To</button>
          <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setGotoOpen(false)}>Cancel</button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => {
          applyText(e.target.value);
          updateCursor();
        }}
        onClick={updateCursor}
        onKeyUp={updateCursor}
        spellCheck={false}
        className={`win98-sunken flex-1 w-full bg-white text-black p-1.5 resize-none outline-none font-mono text-[13px] leading-snug ${
          wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
        }`}
      />

      {showStatusBar && (
        <div className="flex items-center justify-end gap-2 px-1 py-[2px] text-[11px] shrink-0">
          <div className="win98-sunken-thin px-2 py-[1px] flex-1 truncate">{dirty ? 'Modified' : 'Ready'}</div>
          <div className="win98-sunken-thin px-2 py-[1px] tabular-nums">
            Ln {cursorPos.line}, Col {cursorPos.col}
          </div>
          <div className="win98-sunken-thin px-2 py-[1px] tabular-nums">{text.length} chars</div>
        </div>
      )}

      {printPreview && (
        <div className="absolute inset-0 z-20 bg-[#808080] flex flex-col p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-white font-bold">Print Preview — {fileName}</span>
            <div className="flex gap-2">
              <button type="button" className="win98-btn px-3 py-0.5" onClick={() => window.print()}>Print...</button>
              <button type="button" className="win98-btn px-3 py-0.5" onClick={() => setPrintPreview(false)}>Close Preview</button>
            </div>
          </div>
          <div className="flex-1 overflow-auto flex justify-center">
            <div className="bg-white text-black w-full max-w-[520px] min-h-[420px] p-8 shadow-[3px_3px_0_#202020] font-mono text-[12px] whitespace-pre-wrap leading-relaxed">
              <div className="text-right text-[10px] text-[#666] mb-4 border-b border-[#ccc] pb-1">
                {fileName} · {new Date().toLocaleDateString()}
              </div>
              {text || '(Empty document)'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotepadApp;
