import React, { useEffect, useRef, useState } from 'react';
import { VfsNode, WindowInstance } from '../../types/os';
import { vfs } from '../../filesystem/vfs';
import { useOSStore } from '../../state/useOSStore';
import { AppMenuBar } from '../../components/windows/AppMenuBar';

export const WordPadApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const openDialog = useOSStore((s) => s.openDialog);
  const updateWindowTitle = useOSStore((s) => s.updateWindowTitle);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const showMessage = useOSStore((s) => s.showMessage);
  const closeWindow = useOSStore((s) => s.closeWindow);

  const editorRef = useRef<HTMLDivElement>(null);
  const [fileId, setFileId] = useState<string | null>(win.params?.fileId || null);
  const [fileName, setFileName] = useState('Document');
  const [dirty, setDirty] = useState(false);
  const [fontName, setFontName] = useState('Times New Roman');
  const [fontSize, setFontSize] = useState('3');
  const [textColor, setTextColor] = useState('#000000');
  const [statusMsg, setStatusMsg] = useState('For Help, press F1');

  const syncTitle = (name: string, isDirty: boolean) => {
    updateWindowTitle(win.id, `${isDirty ? '*' : ''}${name} - WordPad`, 'wordpad');
  };

  const loadNodeIntoEditor = (node: VfsNode) => {
    if (!editorRef.current) return;
    setFileId(node.id);
    setFileName(node.name);
    const content = node.content || '';
    // Safely render plain-text files as text so raw HTML is never executed unexpectedly
    if (node.mimeType === 'text/plain' || node.name.toLowerCase().endsWith('.txt')) {
      editorRef.current.textContent = content;
    } else {
      editorRef.current.innerHTML = content;
    }
    setDirty(false);
    setStatusMsg(`Opened ${node.name}`);
    updateWindowTitle(win.id, `${node.name} - WordPad`, 'wordpad');
  };

  useEffect(() => {
    if (win.params?.fileId) {
      const node = vfs.getNode(win.params.fileId);
      if (node) loadNodeIntoEditor(node);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.params?.fileId, win.id]);

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (!dirty) {
      setDirty(true);
      syncTitle(fileName, true);
    }
  };

  const handleSave = async () => {
    const html = editorRef.current?.innerHTML || '';
    if (fileId) {
      await vfs.writeFileContent(fileId, html);
      setDirty(false);
      syncTitle(fileName, false);
      setStatusMsg(`Saved ${fileName}`);
      bumpVfsVersion();
      return;
    }
    openDialog({
      type: 'file-save',
      title: 'Save As',
      data: { defaultName: fileName.includes('.') ? fileName : `${fileName}.rtf` },
      onResolve: async (res) => {
        const { parentId, fileName: fn } = res as { parentId: string; fileName: string };
        const created = await vfs.createFile(parentId, fn, html, 'text/html', 'wordpad', 'file-doc');
        setFileId(created.id);
        setFileName(created.name);
        setDirty(false);
        syncTitle(created.name, false);
        setStatusMsg(`Saved ${created.name}`);
        bumpVfsVersion();
      },
    });
  };

  const handleOpen = () => {
    openDialog({
      type: 'file-open',
      title: 'Open',
      onResolve: (node) => {
        const f = node as VfsNode;
        if (f) loadNodeIntoEditor(f);
      },
    });
  };

  const handleDownload = () => {
    const safeTitle = fileName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title></head><body>${editorRef.current?.innerHTML || ''}</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.html') ? fileName : `${fileName}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      showMessage({ title: 'Print', message: 'Printing is not available in this browser.', severity: 'warning' });
    }
  };

  return (
    <div
      className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSave();
        }
      }}
    >
      <div className="border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0">
        <AppMenuBar
          sections={[
            {
              label: 'File',
              items: [
                {
                  label: 'New',
                  shortcut: 'Ctrl+N',
                  onClick: () => {
                    setFileId(null);
                    setFileName('Document');
                    setDirty(false);
                    if (editorRef.current) editorRef.current.innerHTML = '';
                    setStatusMsg('New document created');
                    updateWindowTitle(win.id, 'Document - WordPad', 'wordpad');
                  },
                },
                { label: 'Open...', shortcut: 'Ctrl+O', onClick: handleOpen },
                { label: 'Save', shortcut: 'Ctrl+S', onClick: handleSave },
                { label: 'Download HTML...', onClick: handleDownload },
                { separator: true },
                { label: 'Print...', shortcut: 'Ctrl+P', onClick: handlePrint },
                { separator: true },
                { label: 'Exit', shortcut: 'Alt+F4', onClick: () => closeWindow(win.id) },
              ],
            },
            {
              label: 'Edit',
              items: [
                { label: 'Undo', shortcut: 'Ctrl+Z', onClick: () => exec('undo') },
                { label: 'Redo', shortcut: 'Ctrl+Y', onClick: () => exec('redo') },
                { separator: true },
                { label: 'Cut', shortcut: 'Ctrl+X', onClick: () => exec('cut') },
                { label: 'Copy', shortcut: 'Ctrl+C', onClick: () => exec('copy') },
                { label: 'Select All', shortcut: 'Ctrl+A', onClick: () => exec('selectAll') },
              ],
            },
            {
              label: 'Insert',
              items: [
                { label: 'Date and Time', onClick: () => exec('insertText', new Date().toLocaleString()) },
                { label: 'Horizontal Rule', onClick: () => exec('insertHorizontalRule') },
              ],
            },
            {
              label: 'Format',
              items: [
                { label: 'Bold', shortcut: 'Ctrl+B', onClick: () => exec('bold') },
                { label: 'Italic', shortcut: 'Ctrl+I', onClick: () => exec('italic') },
                { label: 'Underline', shortcut: 'Ctrl+U', onClick: () => exec('underline') },
                { label: 'Bullet List', onClick: () => exec('insertUnorderedList') },
              ],
            },
          ]}
        />
      </div>

      {/* Format Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-1.5 py-1 border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0">
        <button type="button" className="win98-btn px-2 py-0.5" onClick={handleOpen}>Open</button>
        <button type="button" className="win98-btn px-2 py-0.5" onClick={handleSave}>Save</button>
        <button type="button" className="win98-btn px-2 py-0.5" onClick={handlePrint}>Print</button>
        <div className="win98-vr h-5 mx-0.5" />
        <select
          value={fontName}
          onChange={(e) => {
            setFontName(e.target.value);
            exec('fontName', e.target.value);
          }}
          className="win98-sunken bg-white px-1 py-0.5"
        >
          <option value="Times New Roman">Times New Roman</option>
          <option value="Arial">Arial</option>
          <option value="Courier New">Courier New</option>
          <option value="Tahoma">Tahoma</option>
          <option value="Georgia">Georgia</option>
        </select>
        <select
          value={fontSize}
          onChange={(e) => {
            setFontSize(e.target.value);
            exec('fontSize', e.target.value);
          }}
          className="win98-sunken bg-white px-1 py-0.5"
        >
          <option value="2">10</option>
          <option value="3">12</option>
          <option value="4">14</option>
          <option value="5">18</option>
          <option value="6">24</option>
          <option value="7">36</option>
        </select>
        <div className="win98-vr h-5 mx-0.5" />
        <button type="button" className="win98-btn w-[22px] h-[22px] font-bold" onClick={() => exec('bold')} title="Bold">B</button>
        <button type="button" className="win98-btn w-[22px] h-[22px] italic font-serif" onClick={() => exec('italic')} title="Italic">I</button>
        <button type="button" className="win98-btn w-[22px] h-[22px] underline" onClick={() => exec('underline')} title="Underline">U</button>
        <input
          type="color"
          value={textColor}
          onChange={(e) => {
            setTextColor(e.target.value);
            exec('foreColor', e.target.value);
          }}
          className="w-[22px] h-[22px] win98-btn p-0 cursor-pointer"
          title="Text Color"
        />
        <div className="win98-vr h-5 mx-0.5" />
        <button type="button" className="win98-btn px-1.5 h-[22px]" onClick={() => exec('justifyLeft')} title="Align Left">L</button>
        <button type="button" className="win98-btn px-1.5 h-[22px]" onClick={() => exec('justifyCenter')} title="Center">C</button>
        <button type="button" className="win98-btn px-1.5 h-[22px]" onClick={() => exec('justifyRight')} title="Align Right">R</button>
        <button type="button" className="win98-btn px-1.5 h-[22px]" onClick={() => exec('insertUnorderedList')} title="Bullets">•≡</button>
      </div>

      {/* Ruler */}
      <div className="h-[14px] bg-white border-b border-[var(--win-shadow)] px-4 flex items-center justify-between text-[9px] text-[#404040] select-none shrink-0 font-mono">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i}>{i}</span>
        ))}
      </div>

      {/* Document Surface */}
      <div className="win98-sunken flex-1 bg-white overflow-auto p-4">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => {
            if (!dirty) {
              setDirty(true);
              syncTitle(fileName, true);
            }
          }}
          className="min-h-full outline-none text-[14px] text-black leading-relaxed whitespace-pre-wrap"
          style={{ fontFamily: fontName }}
        />
      </div>

      <div className="win98-sunken-thin px-2 py-[2px] text-[11px] shrink-0 pr-[18px]">
        {statusMsg} · {fileName}{dirty ? ' (modified)' : ''}
      </div>
    </div>
  );
};

export default WordPadApp;
