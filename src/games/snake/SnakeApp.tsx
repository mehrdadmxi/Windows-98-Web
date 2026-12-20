import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';

const GRID_W = 20;
const GRID_H = 16;
const CELL = 18;
const BEST_KEY = 'win98_snake_best_v1';

interface Point {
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

function randomFood(snake: Point[]): Point {
  for (let i = 0; i < 200; i++) {
    const p = {
      x: Math.floor(Math.random() * GRID_W),
      y: Math.floor(Math.random() * GRID_H),
    };
    if (!snake.some((s) => s.x === p.x && s.y === p.y)) return p;
  }
  return { x: 2, y: 2 };
}

export const SnakeApp: React.FC<{ win: WindowInstance }> = () => {
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => loadBest());
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);
  const [wrapWalls, setWrapWalls] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snakeRef = useRef<Point[]>([
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 8 },
  ]);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 14, y: 8 });
  const scoreRef = useRef(0);
  const wrapRef = useRef(wrapWalls);
  wrapRef.current = wrapWalls;

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0c1f14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle retro grid
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_W; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, GRID_H * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= GRID_H; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(GRID_W * CELL, y * CELL);
      ctx.stroke();
    }

    // Food apple
    const f = foodRef.current;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(f.x * CELL + CELL / 2 - 1, f.y * CELL + 2, 3, 4);

    // Snake body
    snakeRef.current.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#86efac' : idx % 2 === 0 ? '#22c55e' : '#16a34a';
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
      if (idx === 0) {
        ctx.fillStyle = '#052e16';
        ctx.fillRect(seg.x * CELL + 5, seg.y * CELL + 5, 3, 3);
        ctx.fillRect(seg.x * CELL + 10, seg.y * CELL + 5, 3, 3);
      }
    });
  };

  const resetGame = () => {
    snakeRef.current = [
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 8, y: 8 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = randomFood(snakeRef.current);
    scoreRef.current = 0;
    setScore(0);
    setGameOver(false);
    setPaused(false);
    setStarted(true);
    draw();
  };

  const changeDir = (nx: number, ny: number) => {
    if (!started && !gameOver) setStarted(true);
    const cur = dirRef.current;
    if (cur.x === -nx && cur.y === -ny) return;
    nextDirRef.current = { x: nx, y: ny };
  };

  useEffect(() => {
    draw();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        changeDir(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        changeDir(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        changeDir(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        changeDir(1, 0);
      } else if (e.key === 'p' || e.key === 'P') {
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, gameOver]);

  useEffect(() => {
    if (!started || paused || gameOver) return;
    const speed = Math.max(70, 145 - Math.floor(score / 50) * 10);
    const timer = window.setInterval(() => {
      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0];
      let nx = head.x + dirRef.current.x;
      let ny = head.y + dirRef.current.y;

      if (wrapRef.current) {
        nx = (nx + GRID_W) % GRID_W;
        ny = (ny + GRID_H) % GRID_H;
      } else if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) {
        soundEngine.play('error');
        saveBest(scoreRef.current);
        setBest(loadBest());
        setGameOver(true);
        return;
      }

      if (snakeRef.current.some((s) => s.x === nx && s.y === ny)) {
        soundEngine.play('error');
        saveBest(scoreRef.current);
        setBest(loadBest());
        setGameOver(true);
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...snakeRef.current];
      if (nx === foodRef.current.x && ny === foodRef.current.y) {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        foodRef.current = randomFood(nextSnake);
        soundEngine.play('click');
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      draw();
    }, speed);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, paused, gameOver, score]);

  return (
    <div className="flex-1 flex flex-col items-center bg-[var(--win-face)] p-2.5 gap-2 select-none overflow-auto">
      <div className="w-full flex items-center justify-between text-[11px] bg-black text-[#4ade80] font-mono px-2.5 py-1 border-2 border-t-[#555] border-l-[#555] border-r-white border-b-white">
        <span>SCORE: {score}</span>
        <span>BEST: {best}</span>
        <span>LVL: {Math.floor(score / 50) + 1}</span>
      </div>

      <div className="relative border-2 border-t-[#404040] border-l-[#404040] border-r-white border-b-white">
        <canvas ref={canvasRef} width={GRID_W * CELL} height={GRID_H * CELL} className="block" />
        {(!started || gameOver || paused) && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-2 text-white">
            <div className="text-[18px] font-bold text-[#4ade80]">
              {gameOver ? 'GAME OVER' : paused ? 'PAUSED' : 'RETRO SNAKE 98'}
            </div>
            {gameOver && <div className="text-[12px]">Score: {score}</div>}
            <button
              type="button"
              className="win98-btn px-4 py-1 text-black font-bold text-[11.5px]"
              onClick={() => (paused && !gameOver ? setPaused(false) : resetGame())}
            >
              {paused && !gameOver ? 'Resume' : gameOver ? 'Play Again' : 'Start Game'}
            </button>
          </div>
        )}
      </div>

      <div className="w-full flex items-center justify-between gap-2 text-[11px]">
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={wrapWalls} onChange={(e) => setWrapWalls(e.target.checked)} />
          <span>Wrap Walls</span>
        </label>
        <div className="flex gap-1.5">
          <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setPaused((p) => !p)} disabled={!started || gameOver}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="win98-btn px-2 py-0.5" onClick={resetGame}>
            Restart
          </button>
        </div>
      </div>

      {/* Touch / Mouse D-Pad */}
      <div className="grid grid-cols-3 gap-1 w-[126px]">
        <div />
        <button type="button" className="win98-btn py-1 font-bold" onClick={() => changeDir(0, -1)}>▲</button>
        <div />
        <button type="button" className="win98-btn py-1 font-bold" onClick={() => changeDir(-1, 0)}>◀</button>
        <button type="button" className="win98-btn py-1 font-bold" onClick={() => changeDir(0, 1)}>▼</button>
        <button type="button" className="win98-btn py-1 font-bold" onClick={() => changeDir(1, 0)}>▶</button>
      </div>
    </div>
  );
};

export default SnakeApp;
