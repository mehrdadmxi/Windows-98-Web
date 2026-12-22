import React, { useMemo, useState } from 'react';
import { findWinningLine, GAME_META, GameType } from './gameLogic';

interface BoardViewProps {
  gameType: GameType;
  board: number[];
  lastMoveIndex: number;
  interactive: boolean;
  onSelect: (target: number) => void;
  winnerMark: 1 | 2 | null;
}

export const BoardView: React.FC<BoardViewProps> = ({
  gameType,
  board,
  lastMoveIndex,
  interactive,
  onSelect,
  winnerMark,
}) => {
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const meta = GAME_META[gameType];

  const winningSet = useMemo(() => {
    if (!winnerMark) return new Set<number>();
    const line = findWinningLine(board, gameType, winnerMark);
    return new Set<number>(line ?? []);
  }, [board, gameType, winnerMark]);

  if (gameType === 'tictactoe') {
    return (
      <div className="win98-sunken bg-[#bdbdbd] p-2 inline-grid grid-cols-3 gap-1.5 select-none">
        {board.map((val, idx) => {
          const isWin = winningSet.has(idx);
          const isLast = idx === lastMoveIndex;
          const canPlay = interactive && val === 0;
          return (
            <button
              key={idx}
              type="button"
              disabled={!canPlay}
              onClick={() => onSelect(idx)}
              aria-label={`Cell ${idx + 1}`}
              className={`w-[78px] h-[78px] sm:w-[92px] sm:h-[92px] flex items-center justify-center text-[44px] font-bold leading-none transition-colors ${
                isWin
                  ? 'bg-[#dcfce7] border-2 border-[#15803d]'
                  : isLast
                    ? 'bg-[#fef9c3] win98-sunken'
                    : canPlay
                      ? 'bg-[#f4f4f4] hover:bg-[#e6f0ff] win98-raised cursor-pointer'
                      : 'bg-[#e5e5e5] win98-sunken cursor-default'
              }`}
            >
              {val === 1 && <span className="text-[#0000aa] drop-shadow-[1px_1px_0_#fff]">X</span>}
              {val === 2 && <span className="text-[#cc0000] drop-shadow-[1px_1px_0_#fff]">O</span>}
            </button>
          );
        })}
      </div>
    );
  }

  if (gameType === 'connect4') {
    const { cols, rows } = meta;
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        {/* Column Drop Buttons */}
        <div className="grid grid-cols-7 gap-1.5 px-2">
          {Array.from({ length: cols }).map((_, col) => {
            const colFull = board[col] !== 0;
            const enabled = interactive && !colFull;
            return (
              <button
                key={col}
                type="button"
                disabled={!enabled}
                onMouseEnter={() => setHoverCol(col)}
                onMouseLeave={() => setHoverCol(null)}
                onClick={() => onSelect(col)}
                className={`w-[34px] sm:w-[42px] h-[20px] flex items-center justify-center text-[11px] font-bold ${
                  enabled
                    ? 'win98-btn cursor-pointer text-[#000080]'
                    : 'opacity-40 cursor-default text-[#666]'
                }`}
                aria-label={`Drop in column ${col + 1}`}
              >
                {hoverCol === col && enabled ? '▼' : col + 1}
              </button>
            );
          })}
        </div>

        {/* Classic Blue Grid */}
        <div className="win98-raised bg-[#1d4ed8] border-2 border-[#1e3a8a] p-2 grid grid-cols-7 gap-1.5">
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const idx = r * cols + c;
              const val = board[idx] ?? 0;
              const isWin = winningSet.has(idx);
              const isLast = idx === lastMoveIndex;
              const colFull = board[c] !== 0;
              const canDrop = interactive && !colFull;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canDrop}
                  onMouseEnter={() => setHoverCol(c)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => onSelect(c)}
                  aria-label={`Row ${r + 1}, Column ${c + 1}`}
                  className={`w-[34px] h-[34px] sm:w-[42px] sm:h-[42px] rounded-full flex items-center justify-center transition-transform ${
                    canDrop ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isWin
                      ? 'ring-[3px] ring-[#4ade80]'
                      : isLast
                        ? 'ring-2 ring-white'
                        : hoverCol === c && canDrop && val === 0
                          ? 'ring-1 ring-[#93c5fd]'
                          : ''
                  }`}
                  style={{
                    backgroundColor:
                      val === 1 ? '#dc2626' : val === 2 ? '#facc15' : '#0f172a',
                    boxShadow:
                      val === 0
                        ? 'inset 2px 2px 4px rgba(0,0,0,0.65)'
                        : 'inset -2px -2px 4px rgba(0,0,0,0.35), inset 2px 2px 3px rgba(255,255,255,0.45)',
                  }}
                />
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Gomoku 9x9
  const { cols } = meta;
  return (
    <div
      className="win98-raised p-2 select-none"
      style={{ backgroundColor: '#d9b372', border: '2px solid #785020' }}
    >
      <div className="grid grid-cols-9 border-t border-l border-[#6b461b]">
        {board.map((val, idx) => {
          const isWin = winningSet.has(idx);
          const isLast = idx === lastMoveIndex;
          const canPlay = interactive && val === 0;
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          return (
            <button
              key={idx}
              type="button"
              disabled={!canPlay}
              onClick={() => onSelect(idx)}
              aria-label={`Row ${row + 1}, Column ${col + 1}`}
              className={`w-[28px] h-[28px] sm:w-[34px] sm:h-[34px] border-r border-b border-[#6b461b] flex items-center justify-center relative ${
                isWin
                  ? 'bg-[#86efac]/70'
                  : canPlay
                    ? 'hover:bg-[#fde68a]/60 cursor-pointer'
                    : 'cursor-default'
              }`}
            >
              {val === 1 && (
                <span
                  className={`w-[20px] h-[20px] sm:w-[24px] sm:h-[24px] rounded-full bg-[#111827] border border-black shadow-sm ${
                    isLast ? 'ring-2 ring-[#facc15]' : ''
                  }`}
                />
              )}
              {val === 2 && (
                <span
                  className={`w-[20px] h-[20px] sm:w-[24px] sm:h-[24px] rounded-full bg-[#f8fafc] border border-[#334155] shadow-sm ${
                    isLast ? 'ring-2 ring-[#2563eb]' : ''
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
