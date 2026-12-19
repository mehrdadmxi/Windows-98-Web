import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';
import { useOSStore } from '../../state/useOSStore';

type Mark = 'none' | 'flag' | 'question';

interface Cell {
  mine: boolean;
  revealed: boolean;
  mark: Mark;
  adj: number;
  exploded?: boolean;
  wrongFlag?: boolean;
}

type Diff = 'beginner' | 'intermediate' | 'expert' | 'custom';

interface BestRecord {
  time: number;
  name: string;
}

const CONFIGS: Record<'beginner' | 'intermediate' | 'expert', { rows: number; cols: number; mines: number; w: number; h: number }> = {
  beginner: { rows: 9, cols: 9, mines: 10, w: 204, h: 286 },
  intermediate: { rows: 16, cols: 16, mines: 40, w: 320, h: 402 },
  expert: { rows: 16, cols: 30, mines: 99, w: 548, h: 402 },
};

const NUM_COLORS = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000000', '#808080'];
const MONO_COLORS = ['', '#000000', '#000000', '#000000', '#000000', '#000000', '#000000', '#000000', '#000000'];

// Classic 7-segment display bitmask: [a, b, c, d, e, f, g]
const SEGMENTS: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
};

const LedDigit: React.FC<{ ch: string; colorMode: boolean }> = ({ ch, colorMode }) => {
  const seg = SEGMENTS[ch] || [0, 0, 0, 0, 0, 0, 0];
  const on = colorMode ? '#ff0000' : '#ffffff';
  const off = colorMode ? '#400000' : '#303030';
  return (
    <svg width="13" height="23" viewBox="0 0 13 23" className="block" aria-hidden="true">
      {/* a */}
      <polygon points="2,1 11,1 9,3.5 4,3.5" fill={seg[0] ? on : off} />
      {/* b */}
      <polygon points="11.5,1.5 11.5,11 9,9.5 9,4" fill={seg[1] ? on : off} />
      {/* c */}
      <polygon points="11.5,12 11.5,21.5 9,19 9,13.5" fill={seg[2] ? on : off} />
      {/* d */}
      <polygon points="2,22 11,22 9,19.5 4,19.5" fill={seg[3] ? on : off} />
      {/* e */}
      <polygon points="1.5,12 1.5,21.5 4,19 4,13.5" fill={seg[4] ? on : off} />
      {/* f */}
      <polygon points="1.5,1.5 1.5,11 4,9.5 4,4" fill={seg[5] ? on : off} />
      {/* g */}
      <polygon points="2.2,11.5 4,10.2 9,10.2 10.8,11.5 9,12.8 4,12.8" fill={seg[6] ? on : off} />
    </svg>
  );
};

const LedCounter: React.FC<{ value: number; colorMode: boolean }> = ({ value, colorMode }) => {
  const clamped = Math.max(-99, Math.min(999, Math.floor(value)));
  const str =
    clamped < 0
      ? `-${String(Math.abs(clamped)).padStart(2, '0')}`
      : String(clamped).padStart(3, '0');
  return (
    <div
      className="bg-black px-[2px] py-[1px] flex items-center gap-[1px]"
      style={{
        borderTop: '1px solid #808080',
        borderLeft: '1px solid #808080',
        borderRight: '1px solid #ffffff',
        borderBottom: '1px solid #ffffff',
      }}
    >
      {str.split('').map((ch, idx) => (
        <LedDigit key={idx} ch={ch} colorMode={colorMode} />
      ))}
    </div>
  );
};

const SmileyIcon: React.FC<{ mood: 'normal' | 'nervous' | 'won' | 'lost'; colorMode: boolean }> = ({ mood, colorMode }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" shapeRendering="crispEdges" aria-hidden="true">
    <circle cx="10" cy="10" r="8" fill={colorMode ? '#ffff00' : '#ffffff'} stroke="#000000" strokeWidth="1.2" />
    {mood === 'normal' && (
      <>
        <rect x="6.5" y="7" width="2" height="2" fill="#000" />
        <rect x="11.5" y="7" width="2" height="2" fill="#000" />
        <path d="M6.5 12 Q10 15.5 13.5 12" fill="none" stroke="#000" strokeWidth="1.2" />
      </>
    )}
    {mood === 'nervous' && (
      <>
        <rect x="6.5" y="6.8" width="2" height="2" fill="#000" />
        <rect x="11.5" y="6.8" width="2" height="2" fill="#000" />
        <circle cx="10" cy="13.2" r="2.1" fill="none" stroke="#000" strokeWidth="1.2" />
      </>
    )}
    {mood === 'won' && (
      <>
        <rect x="4" y="6.5" width="5" height="3.2" fill="#000" />
        <rect x="11" y="6.5" width="5" height="3.2" fill="#000" />
        <rect x="8.5" y="7.2" width="3" height="1.2" fill="#000" />
        <line x1="2" y1="9" x2="4.5" y2="7.5" stroke="#000" strokeWidth="1" />
        <line x1="18" y1="9" x2="15.5" y2="7.5" stroke="#000" strokeWidth="1" />
        <path d="M6.5 12.5 Q10 15.5 13.5 12.5" fill="none" stroke="#000" strokeWidth="1.2" />
      </>
    )}
    {mood === 'lost' && (
      <>
        <path d="M6 6.5 L8.5 9 M8.5 6.5 L6 9" stroke="#000" strokeWidth="1.2" />
        <path d="M11.5 6.5 L14 9 M14 6.5 L11.5 9" stroke="#000" strokeWidth="1.2" />
        <path d="M6.5 14 Q10 11 13.5 14" fill="none" stroke="#000" strokeWidth="1.2" />
      </>
    )}
  </svg>
);

const FlagIcon: React.FC<{ colorMode: boolean }> = ({ colorMode }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <rect x="8" y="3" width="1.5" height="9" fill="#000" />
    <polygon points="8.5,2 3,5 8.5,8" fill={colorMode ? '#ff0000' : '#000000'} />
    <rect x="5" y="11" width="7" height="1.8" fill="#000" />
    <rect x="3.5" y="12.5" width="10" height="2" fill="#000" />
  </svg>
);

const MineIcon: React.FC<{ wrong?: boolean; colorMode: boolean }> = ({ wrong, colorMode }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <line x1="8" y1="1.5" x2="8" y2="14.5" stroke="#000" strokeWidth="1.6" />
    <line x1="1.5" y1="8" x2="14.5" y2="8" stroke="#000" strokeWidth="1.6" />
    <line x1="3.5" y1="3.5" x2="12.5" y2="12.5" stroke="#000" strokeWidth="1.4" />
    <line x1="12.5" y1="3.5" x2="3.5" y2="12.5" stroke="#000" strokeWidth="1.4" />
    <circle cx="8" cy="8" r="4.2" fill="#000" />
    <rect x="5.8" y="5.8" width="1.8" height="1.8" fill="#fff" />
    {wrong && (
      <>
        <line x1="2" y1="2" x2="14" y2="14" stroke={colorMode ? '#ff0000' : '#000000'} strokeWidth="2.2" />
        <line x1="14" y1="2" x2="2" y2="14" stroke={colorMode ? '#ff0000' : '#000000'} strokeWidth="2.2" />
      </>
    )}
  </svg>
);

function createEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ mine: false, revealed: false, mark: 'none' as Mark, adj: 0 }))
  );
}

function populateMines(board: Cell[][], mines: number, safeR: number, safeC: number): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = board.map((row) => row.map((c) => ({ ...c })));
  const protect3x3 = rows * cols - mines >= 9;

  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === safeR && c === safeC) continue;
      if (protect3x3 && Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push([r, c]);
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (let i = 0; i < Math.min(mines, candidates.length); i++) {
    const [r, c] = candidates[i];
    next[r][c].mine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].mine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && next[nr][nc].mine) count++;
        }
      }
      next[r][c].adj = count;
    }
  }
  return next;
}

function loadBestRecord(d: 'beginner' | 'intermediate' | 'expert'): BestRecord {
  const timeKey = getProfileStorageKey(`win98_mine_best_${d}`);
  const nameKey = getProfileStorageKey(`win98_mine_name_${d}`);
  const time = Number(localStorage.getItem(timeKey) || 999);
  const name = localStorage.getItem(nameKey) || 'Anonymous';
  return { time: Number.isFinite(time) && time > 0 ? time : 999, name };
}

function saveBestRecord(d: 'beginner' | 'intermediate' | 'expert', rec: BestRecord) {
  localStorage.setItem(getProfileStorageKey(`win98_mine_best_${d}`), String(rec.time));
  localStorage.setItem(getProfileStorageKey(`win98_mine_name_${d}`), rec.name.trim() || 'Anonymous');
}

export const MinesweeperApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const updateWindowBounds = useOSStore((s) => s.updateWindowBounds);
  const closeWindow = useOSStore((s) => s.closeWindow);

  const [diff, setDiff] = useState<Diff>('beginner');
  const [cfg, setCfg] = useState({ rows: 9, cols: 9, mines: 10 });
  const [board, setBoard] = useState<Cell[][]>(() => createEmptyBoard(9, 9));
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [time, setTime] = useState(0);
  const [useMarks, setUseMarks] = useState(true);
  const [colorMode, setColorMode] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [touchFlagMode, setTouchFlagMode] = useState(false);

  const [pressedCells, setPressedCells] = useState<Set<string>>(new Set());
  const [isPressingBoard, setIsPressingBoard] = useState(false);
  const mouseButtonsRef = useRef(0);

  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState({ rows: 12, cols: 16, mines: 24 });
  const [bestOpen, setBestOpen] = useState(false);
  const [recordPrompt, setRecordPrompt] = useState<{ diff: 'beginner' | 'intermediate' | 'expert'; time: number; name: string } | null>(null);

  const timeRef = useRef(0);
  timeRef.current = time;

  const playSound = useCallback(
    (ev: Parameters<typeof soundEngine.play>[0]) => {
      if (soundOn) soundEngine.play(ev);
    },
    [soundOn]
  );

  useEffect(() => {
    if (!started || status !== 'playing') return;
    const t = setInterval(() => setTime((s) => Math.min(999, s + 1)), 1000);
    return () => clearInterval(t);
  }, [started, status]);

  const reset = useCallback((rows = cfg.rows, cols = cfg.cols, mines = cfg.mines) => {
    setCfg({ rows, cols, mines });
    setBoard(createEmptyBoard(rows, cols));
    setStarted(false);
    setStatus('playing');
    setTime(0);
    setPressedCells(new Set());
    setIsPressingBoard(false);
  }, [cfg.rows, cfg.cols, cfg.mines]);

  // F2 shortcut for New Game
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (e.key === 'F2') {
        e.preventDefault();
        reset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win.id, reset]);

  useEffect(() => {
    const onGlobalUp = () => {
      mouseButtonsRef.current = 0;
      setPressedCells(new Set());
      setIsPressingBoard(false);
    };
    window.addEventListener('pointerup', onGlobalUp);
    window.addEventListener('mouseup', onGlobalUp);
    return () => {
      window.removeEventListener('pointerup', onGlobalUp);
      window.removeEventListener('mouseup', onGlobalUp);
    };
  }, []);

  const selectDiff = (d: 'beginner' | 'intermediate' | 'expert') => {
    const c = CONFIGS[d];
    setDiff(d);
    reset(c.rows, c.cols, c.mines);
    setCustomOpen(false);
    if (window.innerWidth >= 560) {
      updateWindowBounds(win.id, { width: c.w, height: c.h });
    }
  };

  const flagsCount = board.flat().filter((c) => c.mark === 'flag').length;

  const revealTargets = (cur: Cell[][], starts: Array<[number, number]>, elapsedAtWin: number) => {
    const next = cur.map((row) => row.map((cell) => ({ ...cell })));
    let hitMine = false;
    const stack: Array<[number, number]> = [...starts];

    while (stack.length > 0) {
      const [cr, cc] = stack.pop()!;
      const cell = next[cr][cc];
      if (cell.revealed || cell.mark === 'flag') continue;
      if (cell.mine) {
        cell.exploded = true;
        hitMine = true;
        continue;
      }
      cell.revealed = true;
      cell.mark = 'none';
      if (cell.adj === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols && !next[nr][nc].revealed) {
              stack.push([nr, nc]);
            }
          }
        }
      }
    }

    if (hitMine) {
      next.forEach((row) =>
        row.forEach((cell) => {
          if (cell.mine && cell.mark !== 'flag') cell.revealed = true;
          if (!cell.mine && cell.mark === 'flag') {
            cell.revealed = true;
            cell.wrongFlag = true;
          }
        })
      );
      setBoard(next);
      setStatus('lost');
      playSound('mine-boom');
      return;
    }

    const unrevealedSafe = next.flat().filter((cell) => !cell.mine && !cell.revealed).length;
    if (unrevealedSafe === 0) {
      // Auto-flag all remaining mines on win like real Windows 98!
      next.forEach((row) =>
        row.forEach((cell) => {
          if (cell.mine) cell.mark = 'flag';
        })
      );
      setBoard(next);
      setStatus('won');
      playSound('mine-win');
      if (diff !== 'custom') {
        const finalTime = Math.max(1, elapsedAtWin);
        const rec = loadBestRecord(diff);
        if (finalTime < rec.time) {
          setRecordPrompt({ diff, time: finalTime, name: rec.name || 'Anonymous' });
        }
      }
      return;
    }

    playSound('mine-click');
    setBoard(next);
  };

  const reveal = (r: number, c: number) => {
    if (status !== 'playing') return;
    let cur = board;
    let nextTime = timeRef.current;
    if (!started) {
      cur = populateMines(board, cfg.mines, r, c);
      setStarted(true);
      setTime(1);
      nextTime = 1;
    }
    const target = cur[r][c];
    if (target.mark === 'flag') return;

    // Chord-click on already-revealed number when adjacent flags match adj count
    if (target.revealed && target.adj > 0) {
      let adjFlags = 0;
      const neighbors: Array<[number, number]> = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) {
            if (cur[nr][nc].mark === 'flag') adjFlags++;
            else if (!cur[nr][nc].revealed) neighbors.push([nr, nc]);
          }
        }
      }
      if (adjFlags === target.adj && neighbors.length > 0) {
        revealTargets(cur, neighbors, nextTime);
      }
      return;
    }

    if (target.revealed) return;
    revealTargets(cur, [[r, c]], nextTime);
  };

  const toggleMark = (r: number, c: number) => {
    if (status !== 'playing' || board[r][c].revealed) return;
    playSound('mine-flag');
    setBoard((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) => {
          if (ri !== r || ci !== c) return cell;
          const nextMark: Mark =
            cell.mark === 'none' ? 'flag' : cell.mark === 'flag' ? (useMarks ? 'question' : 'none') : 'none';
          return { ...cell, mark: nextMark };
        })
      )
    );
  };

  const updatePressPreview = (r: number, c: number, isChord: boolean) => {
    if (status !== 'playing') return;
    const nextSet = new Set<string>();
    if (isChord) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) {
            const cell = board[nr][nc];
            if (!cell.revealed && cell.mark !== 'flag') {
              nextSet.add(`${nr},${nc}`);
            }
          }
        }
      }
    } else if (!board[r][c].revealed && board[r][c].mark !== 'flag') {
      nextSet.add(`${r},${c}`);
    }
    setPressedCells(nextSet);
  };

  const onCellMouseDown = (e: React.MouseEvent, r: number, c: number) => {
    if (status !== 'playing') return;
    mouseButtonsRef.current = e.buttons;

    // Right-click alone toggles flag immediately (classic Win98!)
    if (e.button === 2 && (e.buttons & 1) === 0) {
      toggleMark(r, c);
      return;
    }

    const chord = (e.buttons & 3) === 3 || e.button === 1 || (e.button === 0 && board[r][c].revealed && board[r][c].adj > 0);
    if (e.button === 0 || chord) {
      setIsPressingBoard(true);
      updatePressPreview(r, c, chord);
    }
  };

  const onCellMouseEnter = (e: React.MouseEvent, r: number, c: number) => {
    if (status !== 'playing' || !isPressingBoard) return;
    const chord = (e.buttons & 3) === 3 || (e.buttons & 4) === 4 || (board[r][c].revealed && board[r][c].adj > 0);
    updatePressPreview(r, c, chord);
  };

  const onCellMouseUp = (e: React.MouseEvent, r: number, c: number) => {
    if (status !== 'playing') return;
    const wasChord = (mouseButtonsRef.current & 3) === 3 || e.button === 1;
    setPressedCells(new Set());
    setIsPressingBoard(false);

    if (e.button === 2 && !wasChord) return;
    if (touchFlagMode && e.button === 0 && !board[r][c].revealed) {
      toggleMark(r, c);
      return;
    }
    if (e.button === 0 || wasChord) {
      reveal(r, c);
    }
  };

  const cellSize = cfg.cols >= 24 ? 17 : 18;
  const palette = colorMode ? NUM_COLORS : MONO_COLORS;
  const mood: 'normal' | 'nervous' | 'won' | 'lost' =
    status === 'lost' ? 'lost' : status === 'won' ? 'won' : isPressingBoard ? 'nervous' : 'normal';

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] select-none min-h-0 relative">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New', shortcut: 'F2', onClick: () => reset() },
              { separator: true },
              { label: 'Beginner', checked: diff === 'beginner', onClick: () => selectDiff('beginner') },
              { label: 'Intermediate', checked: diff === 'intermediate', onClick: () => selectDiff('intermediate') },
              { label: 'Expert', checked: diff === 'expert', onClick: () => selectDiff('expert') },
              { label: 'Custom...', checked: diff === 'custom', onClick: () => setCustomOpen(true) },
              { separator: true },
              { label: 'Marks (?)', checked: useMarks, onClick: () => setUseMarks((v) => !v) },
              { label: 'Color', checked: colorMode, onClick: () => setColorMode((v) => !v) },
              { label: 'Sound', checked: soundOn, onClick: () => setSoundOn((v) => !v) },
              { separator: true },
              { label: 'Best Times...', onClick: () => setBestOpen(true) },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
        ]}
      />

      <div className="flex-1 p-1.5 flex flex-col items-center justify-center overflow-auto bg-[#c0c0c0]">
        {/* Authentic raised outer Win98 Minesweeper bezel */}
        <div
          className="p-[6px] bg-[#c0c0c0] inline-block"
          style={{
            borderTop: '3px solid #ffffff',
            borderLeft: '3px solid #ffffff',
            borderRight: '3px solid #808080',
            borderBottom: '3px solid #808080',
          }}
        >
          {/* Top LED HUD Bar */}
          <div
            className="px-[5px] py-[4px] flex items-center justify-between gap-2 mb-[6px] bg-[#c0c0c0]"
            style={{
              borderTop: '2px solid #808080',
              borderLeft: '2px solid #808080',
              borderRight: '2px solid #ffffff',
              borderBottom: '2px solid #ffffff',
            }}
          >
            <LedCounter value={cfg.mines - flagsCount} colorMode={colorMode} />

            <button
              type="button"
              onClick={() => reset()}
              className="win98-btn w-[26px] h-[26px] flex items-center justify-center p-0 shrink-0"
              title="New Game (F2)"
            >
              <SmileyIcon mood={mood} colorMode={colorMode} />
            </button>

            <LedCounter value={time} colorMode={colorMode} />
          </div>

          {/* Minefield Grid */}
          <div
            className="inline-block bg-[#c0c0c0]"
            style={{
              borderTop: '3px solid #808080',
              borderLeft: '3px solid #808080',
              borderRight: '3px solid #ffffff',
              borderBottom: '3px solid #ffffff',
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {board.map((row, r) => (
              <div key={r} className="flex">
                {row.map((cell, c) => {
                  const isPressed = pressedCells.has(`${r},${c}`);
                  const showFlat = cell.revealed || isPressed;
                  return (
                    <div
                      key={c}
                      role="button"
                      tabIndex={-1}
                      onMouseDown={(e) => onCellMouseDown(e, r, c)}
                      onMouseEnter={(e) => onCellMouseEnter(e, r, c)}
                      onMouseUp={(e) => onCellMouseUp(e, r, c)}
                      onContextMenu={(e) => e.preventDefault()}
                      className="flex items-center justify-center font-bold leading-none shrink-0"
                      style={{
                        width: cellSize,
                        height: cellSize,
                        fontSize: 12,
                        fontFamily: 'Arial, Tahoma, sans-serif',
                        backgroundColor: cell.exploded ? (colorMode ? '#ff0000' : '#404040') : '#c0c0c0',
                        color: cell.revealed && cell.adj > 0 ? palette[cell.adj] : '#000000',
                        borderTop: showFlat ? '1px solid #808080' : '2px solid #ffffff',
                        borderLeft: showFlat ? '1px solid #808080' : '2px solid #ffffff',
                        borderRight: showFlat ? '1px solid transparent' : '2px solid #808080',
                        borderBottom: showFlat ? '1px solid transparent' : '2px solid #808080',
                      }}
                    >
                      {!cell.revealed && cell.mark === 'flag' ? (
                        <FlagIcon colorMode={colorMode} />
                      ) : !cell.revealed && cell.mark === 'question' ? (
                        <span className="text-[11px] font-bold">?</span>
                      ) : cell.revealed && cell.wrongFlag ? (
                        <MineIcon wrong colorMode={colorMode} />
                      ) : cell.revealed && cell.mine ? (
                        <MineIcon colorMode={colorMode} />
                      ) : cell.revealed && cell.adj > 0 ? (
                        cell.adj
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Touch-friendly Flag Toggle for mobile / tablet players */}
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          <button
            type="button"
            className={`win98-btn px-2 py-0.5 flex items-center gap-1 ${!touchFlagMode ? 'font-bold bg-[#dfdfdf]' : ''}`}
            onClick={() => setTouchFlagMode(false)}
            title="Left-click / Tap opens tiles"
          >
            Dig
          </button>
          <button
            type="button"
            className={`win98-btn px-2 py-0.5 flex items-center gap-1 ${touchFlagMode ? 'font-bold win98-sunken' : ''}`}
            onClick={() => setTouchFlagMode(true)}
            title="Tap places/removes flags (useful on touchscreens)"
          >
            <FlagIcon colorMode={colorMode} />
            Flag
          </button>
        </div>
      </div>

      {/* Custom Field Modal */}
      {customOpen && (
        <div className="absolute inset-0 bg-black/25 flex items-center justify-center p-2 z-30">
          <form
            className="win98-window p-2 w-[210px] bg-[var(--win-face)] text-[11px]"
            onSubmit={(e) => {
              e.preventDefault();
              const rows = Math.max(9, Math.min(24, Math.floor(customDraft.rows) || 9));
              const cols = Math.max(9, Math.min(30, Math.floor(customDraft.cols) || 9));
              const maxMines = Math.max(10, (rows - 1) * (cols - 1));
              const mines = Math.max(10, Math.min(maxMines, Math.floor(customDraft.mines) || 10));
              setDiff('custom');
              reset(rows, cols, mines);
              setCustomOpen(false);
              if (window.innerWidth >= 560) {
                updateWindowBounds(win.id, {
                  width: Math.max(204, cols * (cols >= 24 ? 17 : 18) + 46),
                  height: rows * (cols >= 24 ? 17 : 18) + 148,
                });
              }
            }}
          >
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Custom Field</div>
            <div className="space-y-1.5 mb-3">
              <label className="flex items-center justify-between gap-2">
                <span>Height (9–24):</span>
                <input
                  type="number"
                  min={9}
                  max={24}
                  value={customDraft.rows}
                  onChange={(e) => setCustomDraft({ ...customDraft, rows: Number(e.target.value) })}
                  className="win98-sunken bg-white w-14 px-1 py-0.5"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Width (9–30):</span>
                <input
                  type="number"
                  min={9}
                  max={30}
                  value={customDraft.cols}
                  onChange={(e) => setCustomDraft({ ...customDraft, cols: Number(e.target.value) })}
                  className="win98-sunken bg-white w-14 px-1 py-0.5"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Mines:</span>
                <input
                  type="number"
                  min={10}
                  max={668}
                  value={customDraft.mines}
                  onChange={(e) => setCustomDraft({ ...customDraft, mines: Number(e.target.value) })}
                  className="win98-sunken bg-white w-14 px-1 py-0.5"
                />
              </label>
            </div>
            <div className="flex justify-end gap-1.5">
              <button type="submit" className="win98-btn px-3 py-0.5 font-bold">OK</button>
              <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setCustomOpen(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Best Times Dialog */}
      {bestOpen && (
        <div className="absolute inset-0 bg-black/25 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 w-[260px] bg-[var(--win-face)] text-[11px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Fastest Mine Sweepers</div>
            <div className="space-y-1 mb-3 tabular-nums">
              {(['beginner', 'intermediate', 'expert'] as const).map((d) => {
                const rec = loadBestRecord(d);
                return (
                  <div key={d} className="grid grid-cols-[86px_64px_1fr] gap-1">
                    <span className="capitalize">{d}:</span>
                    <span>{rec.time} seconds</span>
                    <span className="truncate font-bold">{rec.name}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between gap-1.5">
              <button
                type="button"
                className="win98-btn px-2 py-0.5"
                onClick={() => {
                  (['beginner', 'intermediate', 'expert'] as const).forEach((d) => {
                    localStorage.removeItem(getProfileStorageKey(`win98_mine_best_${d}`));
                    localStorage.removeItem(getProfileStorageKey(`win98_mine_name_${d}`));
                  });
                  setBestOpen(false);
                  setTimeout(() => setBestOpen(true), 0);
                }}
              >
                Reset Scores
              </button>
              <button type="button" className="win98-btn px-4 py-0.5 font-bold" onClick={() => setBestOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}

      {/* New Record Name Prompt */}
      {recordPrompt && (
        <div className="absolute inset-0 bg-black/25 flex items-center justify-center p-2 z-30">
          <form
            className="win98-window p-2 w-[230px] bg-[var(--win-face)] text-[11px]"
            onSubmit={(e) => {
              e.preventDefault();
              saveBestRecord(recordPrompt.diff, { time: recordPrompt.time, name: recordPrompt.name });
              setRecordPrompt(null);
              setBestOpen(true);
            }}
          >
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">New Fastest Time!</div>
            <p className="mb-2">
              You have the fastest time for <span className="capitalize font-bold">{recordPrompt.diff}</span> level ({recordPrompt.time} seconds). Please enter your name:
            </p>
            <input
              type="text"
              maxLength={24}
              value={recordPrompt.name}
              onChange={(e) => setRecordPrompt({ ...recordPrompt, name: e.target.value })}
              className="win98-sunken bg-white w-full px-1 py-0.5 mb-2"
              autoFocus
            />
            <div className="flex justify-end">
              <button type="submit" className="win98-btn px-4 py-0.5 font-bold">OK</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MinesweeperApp;
