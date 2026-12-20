import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { getProfileStorageKey } from '../../utils/userProfiles';

type NoteColor = 'yellow' | 'pink' | 'mint' | 'sky';

interface StickyNote {
  id: string;
  text: string;
  color: NoteColor;
  rtl: boolean;
  updatedAt: number;
}

const NOTES_KEY = 'win98_sticky_notes_v1';

const COLOR_STYLES: Record<NoteColor, { bg: string; bar: string; border: string }> = {
  yellow: { bg: '#fef9c3', bar: '#fde047', border: '#ca8a04' },
  pink: { bg: '#fce7f3', bar: '#f9a8d4', border: '#db2777' },
  mint: { bg: '#dcfce7', bar: '#86efac', border: '#16a34a' },
  sky: { bg: '#e0f2fe', bar: '#7dd3fc', border: '#0284c7' },
};

function loadNotes(): StickyNote[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(NOTES_KEY));
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as StickyNote[];
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'note-welcome',
      text: 'Welcome to Sticky Notes!\n\nWrite quick reminders, to-do lists, or Persian/English notes — everything saves automatically.',
      color: 'yellow',
      rtl: false,
      updatedAt: Date.now(),
    },
  ];
}

function saveNotes(notes: StickyNote[]): void {
  try {
    localStorage.setItem(getProfileStorageKey(NOTES_KEY), JSON.stringify(notes));
  } catch {
    // ignore
  }
}

export const StickyNotesApp: React.FC<{ win: WindowInstance }> = () => {
  const [notes, setNotes] = useState<StickyNote[]>(() => loadNotes());
  const [activeId, setActiveId] = useState<string>(() => notes[0]?.id || '');

  const activeNote = notes.find((n) => n.id === activeId) || notes[0];

  const persist = (next: StickyNote[]) => {
    setNotes(next);
    saveNotes(next);
  };

  const addNote = (color: NoteColor = 'yellow') => {
    const nextNote: StickyNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text: '',
      color,
      rtl: activeNote?.rtl ?? false,
      updatedAt: Date.now(),
    };
    const next = [nextNote, ...notes];
    persist(next);
    setActiveId(nextNote.id);
  };

  const updateActive = (patch: Partial<StickyNote>) => {
    if (!activeNote) return;
    persist(
      notes.map((n) => (n.id === activeNote.id ? { ...n, ...patch, updatedAt: Date.now() } : n))
    );
  };

  const deleteNote = (id: string) => {
    const remaining = notes.filter((n) => n.id !== id);
    if (remaining.length === 0) {
      const fresh: StickyNote = {
        id: `note-${Date.now()}`,
        text: '',
        color: 'yellow',
        rtl: false,
        updatedAt: Date.now(),
      };
      persist([fresh]);
      setActiveId(fresh.id);
    } else {
      persist(remaining);
      if (activeId === id) setActiveId(remaining[0].id);
    }
  };

  const theme = activeNote ? COLOR_STYLES[activeNote.color] : COLOR_STYLES.yellow;

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 px-2 py-1 border-b border-[var(--win-shadow)] shrink-0 flex-wrap">
        <button type="button" className="win98-btn px-2 py-0.5 text-[11px] font-bold" onClick={() => addNote(activeNote?.color || 'yellow')}>
          + New Note
        </button>
        <div className="flex items-center gap-1 ml-1">
          {(Object.keys(COLOR_STYLES) as NoteColor[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => updateActive({ color: c })}
              title={`Color: ${c}`}
              className={`w-4 h-4 border ${activeNote?.color === c ? 'border-black scale-110' : 'border-black/40'}`}
              style={{ backgroundColor: COLOR_STYLES[c].bar }}
            />
          ))}
        </div>
        <button
          type="button"
          className="win98-btn px-2 py-0.5 text-[10.5px] ml-auto"
          onClick={() => updateActive({ rtl: !activeNote?.rtl })}
          title="Toggle Right-to-Left for Persian/Arabic"
        >
          {activeNote?.rtl ? 'RTL' : 'LTR'}
        </button>
        {activeNote && (
          <button
            type="button"
            className="win98-btn px-2 py-0.5 text-[10.5px] text-[#991b1b]"
            onClick={() => deleteNote(activeNote.id)}
          >
            Delete
          </button>
        )}
      </div>

      {/* Main Split View */}
      <div className="flex-1 flex min-h-0 p-1.5 gap-1.5">
        <div className="w-[120px] sm:w-[138px] shrink-0 win98-sunken bg-white overflow-auto p-1 space-y-1">
          {notes.map((n) => {
            const st = COLOR_STYLES[n.color];
            const firstLine = n.text.trim().split('\n')[0] || '(Empty note)';
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setActiveId(n.id)}
                className={`w-full text-left p-1.5 border text-[10.5px] truncate block ${
                  n.id === activeNote?.id ? 'ring-1 ring-[#000080] font-bold' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: st.bg, borderColor: st.border }}
                dir={n.rtl ? 'rtl' : 'ltr'}
              >
                {firstLine}
              </button>
            );
          })}
        </div>

        {activeNote && (
          <div
            className="flex-1 flex flex-col border-2 min-h-0 shadow-inner"
            style={{ backgroundColor: theme.bg, borderColor: theme.border }}
          >
            <div
              className="px-2 py-1 text-[10px] font-bold flex items-center justify-between text-[#1f2937]"
              style={{ backgroundColor: theme.bar }}
            >
              <span>Sticky Note</span>
              <span>{new Date(activeNote.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <textarea
              value={activeNote.text}
              onChange={(e) => updateActive({ text: e.target.value })}
              dir={activeNote.rtl ? 'rtl' : 'ltr'}
              placeholder={activeNote.rtl ? 'یادداشت خود را اینجا بنویسید...' : 'Type your note here...'}
              className="flex-1 w-full bg-transparent p-2.5 text-[12.5px] leading-relaxed resize-none outline-none text-[#111827]"
            />
          </div>
        )}
      </div>

      <div className="px-2 py-0.5 text-[10px] border-t border-[var(--win-shadow)] flex justify-between shrink-0">
        <span>{notes.length} note(s)</span>
        <span>Auto-saved locally</span>
      </div>
    </div>
  );
};

export default StickyNotesApp;
