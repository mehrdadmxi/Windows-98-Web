import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';

const COLS = 10;
const ROWS = 20;
const CELL = 22;
const BEST_KEY = 'win98_tetris_best_v1';

const SHAPES: Array<{ color: string; matrix: number[][] }> = [
  { color: '#06b6d4', matrix: [[1, 1, 1, 1]] }, // I
  { color: '#facc15', matrix: [[1, 1], [1, 1]] }, // O
  { color: '#a855f7', matrix: [[0, 1, 0], [1, 1, 1]] }, // T
  { color: '#22c55e', matrix: [[0, 1, 1], [1, 1, 0]] }, // S
  { color: '#ef4444', matrix: [[1, 1, 0], [0, 1, 1]] }, // Z
  { color: '#3b82f6', matrix: [[1, 0, 0], [1, 1, 1]] }, // J
  { color: '#f97316', matrix: [[0, 0, 1], [1, 1, 1]] }, // L
];

interface Piece {
  matrix: number[][];
  color: string;
  x: number;
  y: number;
}

function loadBest(): number {
  try {
    const v = Number(localStorage.getItem(getProfileStorageKey(BEST_KEY)));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number): void {
  try {
    if (score > loadBest()) {
      localStorage.setItem(getProfileStorageKey(BEST_KEY), String(score));
    }
  } catch {
    // ignore
  }
}

function randomPiece(): Piece {
  const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const matrix = s.matrix.map((r) => [...r]);
  return {
    matrix,
    color: s.color,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

function rotateMatrix(m: number[][]): number[][] {
  return m[0].map((_, col) => m.map((row) => row[col]).reverse());
}

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

export const TetrisApp: React.FC<{ win: WindowInstance }> = () => {
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [best, setBest] = useState<number>(() => loadBest());
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardRef = useRef<(string | null)[][]>(emptyBoard());
  const curRef = useRef<Piece>(randomPiece());
  const nextRef = useRef<Piece>(randomPiece());
  const scoreRef = useRef(0);
  const linesRef = useRef(0);

  const level = Math.floor(lines / 10) + 1;

  const collides = (piece: Piece, board = boardRef.current): boolean => {
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (!piece.matrix[r][c]) continue;
        const bx = piece.x + c;
        const by = piece.y + r;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  };

  const drawNext = () => {
    const cv = nextCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const p = nextRef.current;
    const sz = 14;
    const ox = Math.floor((cv.width - p.matrix[0].length * sz) / 2);
    const oy = Math.floor((cv.height - p.matrix.length * sz) / 2);
    p.matrix.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!v) return;
        ctx.fillStyle = p.color;
        ctx.fillRect(ox + c * sz + 1, oy + r * sz + 1, sz - 2, sz - 2);
      })
    );
  };

  const draw = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * CELL, 0);
      ctx.lineTo(c * CELL, ROWS * CELL);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * CELL);
      ctx.lineTo(COLS * CELL, r * CELL);
      ctx.stroke();
    }

    // Locked blocks
    boardRef.current.forEach((row, r) =>
      row.forEach((col, c) => {
        if (!col) return;
        ctx.fillStyle = col;
        ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, 3);
      })
    );

    // Ghost piece
    const p = curRef.current;
    let ghostY = p.y;
    while (!collides({ ...p, y: ghostY + 1 })) ghostY += 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    p.matrix.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!v) return;
        ctx.strokeRect((p.x + c) * CELL + 2, (ghostY + r) * CELL + 2, CELL - 4, CELL - 4);
      })
    );

    // Active piece
    p.matrix.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!v) return;
        ctx.fillStyle = p.color;
        ctx.fillRect((p.x + c) * CELL + 1, (p.y + r) * CELL + 1, CELL - 2, CELL - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect((p.x + c) * CELL + 1, (p.y + r) * CELL + 1, CELL - 2, 3);
      })
    );

    drawNext();
  };

  const lockPiece = () => {
    const board = boardRef.current.map((r) => [...r]);
    const p = curRef.current;
    p.matrix.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!v) return;
        const by = p.y + r;
        const bx = p.x + c;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
          board[by][bx] = p.color;
        }
      })
    );

    // Clear completed rows
    let cleared = 0;
    const remaining = board.filter((row) => {
      const full = row.every(Boolean);
      if (full) cleared += 1;
      return !full;
    });
    while (remaining.length < ROWS) {
      remaining.unshift(Array<string | null>(COLS).fill(null));
    }

    boardRef.current = remaining;
    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] || 1000;
      scoreRef.current += pts * (Math.floor(linesRef.current / 10) + 1);
      linesRef.current += cleared;
      setScore(scoreRef.current);
      setLines(linesRef.current);
      soundEngine.play('mine-win');
    } else {
      soundEngine.play('click');
    }

    curRef.current = nextRef.current;
    nextRef.current = randomPiece();

    if (collides(curRef.current)) {
      soundEngine.play('error');
      saveBest(scoreRef.current);
      setBest(loadBest());
      setGameOver(true);
    }
    draw();
  };

  const move = (dx: number, dy: number): boolean => {
    const candidate = { ...curRef.current, x: curRef.current.x + dx, y: curRef.current.y + dy };
    if (!collides(candidate)) {
      curRef.current = candidate;
      draw();
      return true;
    }
    if (dy > 0) lockPiece();
    return false;
  };

  const rotate = () => {
    const rot = rotateMatrix(curRef.current.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
      const candidate = { ...curRef.current, matrix: rot, x: curRef.current.x + k };
      if (!collides(candidate)) {
        curRef.current = candidate;
        soundEngine.play('click');
        draw();
        return;
      }
    }
  };

  const hardDrop = () => {
    let dropped = 0;
    while (!collides({ ...curRef.current, y: curRef.current.y + 1 })) {
      curRef.current.y += 1;
      dropped += 1;
    }
    scoreRef.current += dropped * 2;
    setScore(scoreRef.current);
    lockPiece();
  };

  const startGame = () => {
    boardRef.current = emptyBoard();
    curRef.current = randomPiece();
    nextRef.current = randomPiece();
    scoreRef.current = 0;
    linesRef.current = 0;
    setScore(0);
    setLines(0);
    setPaused(false);
    setGameOver(false);
    setStarted(true);
    draw();
  };

  useEffect(() => {
    draw();
    const onKey = (e: KeyboardEvent) => {
      if (!started || paused || gameOver) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        move(-1, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        move(1, 0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        move(0, 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        rotate();
      } else if (e.key === ' ') {
        e.preventDefault();
        hardDrop();
      } else if (e.key === 'p' || e.key === 'P') {
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, paused, gameOver]);

  useEffect(() => {
    if (!started || paused || gameOver) return;
    const ms = Math.max(120, 620 - (level - 1) * 55);
    const t = window.setInterval(() => move(0, 1), ms);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, paused, gameOver, level]);

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] p-2.5 gap-2 select-none overflow-auto">
      <div className="flex gap-3 justify-center items-start">
        <div className="relative border-2 border-t-[#404040] border-l-[#404040] border-r-white border-b-white">
          <canvas ref={canvasRef} width={COLS * CELL} height={ROWS * CELL} className="block" />
          {(!started || paused || gameOver) && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2 text-white">
              <div className="text-[18px] font-bold text-[#facc15]">
                {gameOver ? 'GAME OVER' : paused ? 'PAUSED' : 'TETRIS 98'}
              </div>
              {gameOver && <div className="text-[12px]">Score: {score}</div>}
              <button
                type="button"
                className="win98-btn px-4 py-1 text-black font-bold text-[11.5px]"
                onClick={() => (paused && !gameOver ? setPaused(false) : startGame())}
              >
                {paused && !gameOver ? 'Resume' : gameOver ? 'Play Again' : 'Start Game'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 w-[116px] text-[11px]">
          <div className="win98-sunken bg-black text-white p-2 font-mono space-y-1">
            <div className="text-[9.5px] text-[#94a3b8]">NEXT</div>
            <canvas ref={nextCanvasRef} width={96} height={54} className="block mx-auto" />
          </div>
          <div className="win98-sunken bg-black text-[#4ade80] p-2 font-mono space-y-1.5">
            <div><span className="text-[#94a3b8] block text-[9px]">SCORE</span><strong>{score}</strong></div>
            <div><span className="text-[#94a3b8] block text-[9px]">BEST</span><strong className="text-[#facc15]">{best}</strong></div>
            <div><span className="text-[#94a3b8] block text-[9px]">LINES</span><strong>{lines}</strong></div>
            <div><span className="text-[#94a3b8] block text-[9px]">LEVEL</span><strong>{level}</strong></div>
          </div>
          <button type="button" className="win98-btn py-1" onClick={() => setPaused((p) => !p)} disabled={!started || gameOver}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="win98-btn py-1" onClick={startGame}>
            New Game
          </button>
        </div>
      </div>

      {/* On-screen mobile controls */}
      <div className="flex items-center justify-center gap-1.5 pt-0.5">
        <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => move(-1, 0)}>◀</button>
        <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => rotate()}>⟳</button>
        <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => move(0, 1)}>▼</button>
        <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => move(1, 0)}>▶</button>
        <button type="button" className="win98-btn px-3 py-1 font-bold" onClick={() => hardDrop()}>Drop</button>
      </div>
    </div>
  );
};

export default TetrisApp;
