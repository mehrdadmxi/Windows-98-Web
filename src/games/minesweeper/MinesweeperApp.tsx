import React, { useEffect, useState } from 'react';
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
}

type Diff = 'beginner' | 'intermediate' | 'expert';

const CONFIGS: Record<Diff, { rows: number; cols: number; mines: number; w: number; h: number }> = {
  beginner: { rows: 9, cols: 9, mines: 10, w: 236, h: 312 },
  intermediate: { rows: 16, cols: 16, mines: 40, w: 380, h: 454 },
  expert: { rows: 16, cols: 30, mines: 99, w: 660, h: 454 },
};

const NUM_COLORS = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000000', '#808080'];

function createEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ mine: false, revealed: false, mark: 'none' as Mark, adj: 0 }))
  );
}

function populateMines(board: Cell[][], mines: number, safeR: number, safeC: number): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = board.map((row) => row.map((c) => ({ ...c })));
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (next[r][c].mine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    next[r][c].mine = true;
    placed++;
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

export const MinesweeperApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const updateWindowBounds = useOSStore((s) => s.updateWindowBounds);
  const showMessage = useOSStore((s) => s.showMessage);

  const [diff, setDiff] = useState<Diff>('beginner');
  const [cfg, setCfg] = useState({ rows: 9, cols: 9, mines: 10 });
  const [board, setBoard] = useState<Cell[][]>(() => createEmptyBoard(9, 9));
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [time, setTime] = useState(0);
  const [useMarks, setUseMarks] = useState(true);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState({ rows: 12, cols: 12, mines: 20 });

  useEffect(() => {
    if (!started || status !== 'playing') return;
    const t = setInterval(() => setTime((s) => Math.min(999, s + 1)), 1000);
    return () => clearInterval(t);
  }, [started, status]);

  const reset = (rows = cfg.rows, cols = cfg.cols, mines = cfg.mines) => {
    setCfg({ rows, cols, mines });
    setBoard(createEmptyBoard(rows, cols));
    setStarted(false);
    setStatus('playing');
    setTime(0);
  };

  const selectDiff = (d: Diff) => {
    const c = CONFIGS[d];
    setDiff(d);
    reset(c.rows, c.cols, c.mines);
    updateWindowBounds(win.id, { width: c.w, height: c.h });
  };

  const showBestTimes = () => {
    const b = localStorage.getItem(getProfileStorageKey('win98_mine_best_beginner')) || '999';
    const i = localStorage.getItem(getProfileStorageKey('win98_mine_best_intermediate')) || '999';
    const e = localStorage.getItem(getProfileStorageKey('win98_mine_best_expert')) || '999';
    showMessage({
      title: 'Fastest Mine Sweepers',
      severity: 'info',
      message: `Beginner:       ${b} seconds\nIntermediate:   ${i} seconds\nExpert:         ${e} seconds`,
      buttons: [
        { label: 'Reset Scores', value: 'reset' },
        { label: 'OK', primary: true, value: 'ok' },
      ],
      onResolve: (val) => {
        if (val === 'reset') {
          localStorage.removeItem(getProfileStorageKey('win98_mine_best_beginner'));
          localStorage.removeItem(getProfileStorageKey('win98_mine_best_intermediate'));
          localStorage.removeItem(getProfileStorageKey('win98_mine_best_expert'));
        }
      },
    });
  };

  const flagsCount = board.flat().filter((c) => c.mark === 'flag').length;

  const revealTargets = (cur: Cell[][], starts: Array<[number, number]>) => {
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
      next.forEach((row) => row.forEach((cell) => { if (cell.mine) cell.revealed = true; }));
      setBoard(next);
      setStatus('lost');
      soundEngine.play('mine-boom');
      return;
    }

    soundEngine.play('mine-click');
    const unrevealedSafe = next.flat().filter((cell) => !cell.mine && !cell.revealed).length;
    setBoard(next);
    if (unrevealedSafe === 0) {
      setStatus('won');
      soundEngine.play('mine-win');
      const key = getProfileStorageKey(`win98_mine_best_${diff}`);
      const prevBest = Number(localStorage.getItem(key) || 999);
      if (time < prevBest) localStorage.setItem(key, String(time));
    }
  };

  const reveal = (r: number, c: number) => {
    if (status !== 'playing') return;
    let cur = board;
    if (!started) {
      cur = populateMines(board, cfg.mines, r, c);
      setStarted(true);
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
        revealTargets(cur, neighbors);
      }
      return;
    }

    if (target.revealed) return;
    revealTargets(cur, [[r, c]]);
  };

  const cycleMark = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (status !== 'playing' || board[r][c].revealed) return;
    soundEngine.play('mine-flag');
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

  const fmt = (n: number) => String(Math.max(-99, Math.min(999, n))).padStart(3, '0');

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] select-none min-h-0">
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
              { label: 'Custom...', onClick: () => setCustomOpen(!customOpen) },
              { separator: true },
              { label: 'Marks (?)', checked: useMarks, onClick: () => setUseMarks(!useMarks) },
              { label: 'Best Times...', onClick: showBestTimes },
            ],
          },
        ]}
      />

      {customOpen && (
        <div className="flex items-center gap-1.5 px-2 py-1 border-b border-[var(--win-shadow)] text-[10px] flex-wrap">
          <label>H:<input type="number" min={5} max={24} value={customDraft.rows} onChange={(e) => setCustomDraft({ ...customDraft, rows: Number(e.target.value) })} className="win98-sunken bg-white w-10 px-0.5 ml-0.5" /></label>
          <label>W:<input type="number" min={5} max={30} value={customDraft.cols} onChange={(e) => setCustomDraft({ ...customDraft, cols: Number(e.target.value) })} className="win98-sunken bg-white w-10 px-0.5 ml-0.5" /></label>
          <label>M:<input type="number" min={1} max={customDraft.rows * customDraft.cols - 9} value={customDraft.mines} onChange={(e) => setCustomDraft({ ...customDraft, mines: Number(e.target.value) })} className="win98-sunken bg-white w-10 px-0.5 ml-0.5" /></label>
          <button
            type="button"
            className="win98-btn px-2 py-0.5"
            onClick={() => {
              const rows = Math.max(5, Math.min(24, customDraft.rows));
              const cols = Math.max(5, Math.min(30, customDraft.cols));
              const mines = Math.max(1, Math.min(rows * cols - 9, customDraft.mines));
              reset(rows, cols, mines);
              updateWindowBounds(win.id, { width: cols * 20 + 40, height: rows * 20 + 130 });
              setCustomOpen(false);
            }}
          >
            OK
          </button>
        </div>
      )}

      <div className="flex-1 p-2 flex flex-col items-center justify-center overflow-auto">
        <div className="win98-raised p-1.5">
          <div className="win98-sunken bg-[var(--win-face)] px-1.5 py-1 flex items-center justify-between mb-1.5">
            <div className="win98-lcd px-1 text-[18px] leading-none py-0.5">{fmt(cfg.mines - flagsCount)}</div>
            <button type="button" onClick={() => reset()} className="win98-btn w-[26px] h-[26px] flex items-center justify-center text-[15px]" title="New Game">
              {status === 'lost' ? '😵' : status === 'won' ? '😎' : '🙂'}
            </button>
            <div className="win98-lcd px-1 text-[18px] leading-none py-0.5">{fmt(time)}</div>
          </div>

          <div className="win98-sunken p-[1px] bg-[#808080]">
            {board.map((row, r) => (
              <div key={r} className="flex">
                {row.map((cell, c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => reveal(r, c)}
                    onContextMenu={(e) => cycleMark(e, r, c)}
                    className={`w-[20px] h-[20px] flex items-center justify-center text-[12px] font-bold leading-none p-0 ${
                      cell.revealed ? 'border border-[#808080]/40 bg-[#c0c0c0]' : 'win98-btn'
                    }`}
                    style={{
                      backgroundColor: cell.exploded ? '#ff0000' : undefined,
                      color: cell.revealed && cell.adj > 0 ? NUM_COLORS[cell.adj] : '#000',
                    }}
                  >
                    {!cell.revealed && cell.mark === 'flag'
                      ? '🚩'
                      : !cell.revealed && cell.mark === 'question'
                        ? '?'
                        : cell.revealed && cell.mine
                          ? '💣'
                          : cell.revealed && cell.adj > 0
                            ? cell.adj
                            : ''}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MinesweeperApp;
