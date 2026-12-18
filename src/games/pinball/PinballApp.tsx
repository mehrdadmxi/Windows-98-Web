import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';
import { useOSStore } from '../../state/useOSStore';

interface Bumper {
  x: number;
  y: number;
  r: number;
  pts: number;
  color: string;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kick?: number;
  pts?: number;
  id?: string;
}

interface DropTarget {
  x: number;
  y1: number;
  y2: number;
  color: string;
  down: boolean;
  flash: number;
}

interface RolloverLane {
  x: number;
  y: number;
  label: string;
  lit: boolean;
  cooldown: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const W = 360;
const H = 500;
const R = 8.5;
const LANE_WALL_X = 322;

const BUMPERS: Bumper[] = [
  { x: 122, y: 158, r: 22, pts: 150, color: '#ff3366' },
  { x: 218, y: 158, r: 22, pts: 150, color: '#00ccff' },
  { x: 170, y: 222, r: 20, pts: 200, color: '#ffd700' },
  { x: 274, y: 238, r: 15, pts: 100, color: '#66ff66' },
];

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97 + 19) % 310 + 10,
  y: (i * 53 + 27) % 470 + 10,
  s: i % 3 === 0 ? 1.8 : 1.1,
  a: 0.2 + (i % 5) * 0.1,
}));

export const PinballApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem(getProfileStorageKey('win98_pinball_hi')) || 0));
  const [ballsLeft, setBallsLeft] = useState(3);
  const [multiplier, setMultiplier] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [chargePct, setChargePct] = useState(0);

  const gameRef = useRef({
    bx: 340,
    by: 426,
    vx: 0,
    vy: 0,
    inLane: true,
    leftFlip: false,
    rightFlip: false,
    leftAngle: 0.42,
    rightAngle: Math.PI - 0.42,
    score: 0,
    balls: 3,
    multiplier: 1,
    gameOver: false,
    plungerCharging: false,
    plungerCharge: 0,
    bumpFlash: [0, 0, 0, 0],
    slingFlash: { left: 0, right: 0 },
    targets: [
      { x: 24, y1: 145, y2: 170, color: '#ff5555', down: false, flash: 0 },
      { x: 24, y1: 178, y2: 203, color: '#ffaa33', down: false, flash: 0 },
      { x: 24, y1: 211, y2: 236, color: '#ffee55', down: false, flash: 0 },
      { x: 24, y1: 244, y2: 269, color: '#55ff99', down: false, flash: 0 },
    ] as DropTarget[],
    rollovers: [
      { x: 112, y: 74, label: 'A', lit: false, cooldown: 0 },
      { x: 168, y: 66, label: 'B', lit: false, cooldown: 0 },
      { x: 224, y: 74, label: 'C', lit: false, cooldown: 0 },
    ] as RolloverLane[],
    trail: [] as { x: number; y: number }[],
    popups: [] as FloatingText[],
  });

  const addScore = useCallback((basePts: number, x?: number, y?: number, color = '#ffffff', label?: string) => {
    const g = gameRef.current;
    const pts = basePts * g.multiplier;
    g.score += pts;
    setScore(g.score);
    if (x !== undefined && y !== undefined) {
      g.popups.push({
        x,
        y,
        text: label ?? `+${pts}`,
        color,
        life: 36,
      });
    }
  }, []);

  const resetGame = useCallback(() => {
    const g = gameRef.current;
    g.bx = 340;
    g.by = 426;
    g.vx = 0;
    g.vy = 0;
    g.inLane = true;
    g.score = 0;
    g.balls = 3;
    g.multiplier = 1;
    g.gameOver = false;
    g.plungerCharging = false;
    g.plungerCharge = 0;
    g.bumpFlash = [0, 0, 0, 0];
    g.slingFlash = { left: 0, right: 0 };
    g.targets.forEach((t) => { t.down = false; t.flash = 0; });
    g.rollovers.forEach((r) => { r.lit = false; r.cooldown = 0; });
    g.trail = [];
    g.popups = [];
    setScore(0);
    setBallsLeft(3);
    setMultiplier(1);
    setGameOver(false);
    setChargePct(0);
  }, []);

  const beginCharge = useCallback(() => {
    const g = gameRef.current;
    if (g.gameOver) return;
    if (g.inLane && g.by > 380) {
      g.plungerCharging = true;
    }
  }, []);

  const releasePlunger = useCallback(() => {
    const g = gameRef.current;
    if (g.gameOver) {
      resetGame();
      return;
    }
    if (!g.plungerCharging) return;
    g.plungerCharging = false;
    if (g.inLane && g.by > 380) {
      const power = Math.max(0.48, g.plungerCharge);
      g.vy = -(11.6 + power * 4.8 + Math.random() * 0.7);
      g.vx = -0.2;
      soundEngine.play('pinball-launch');
    }
    g.plungerCharge = 0;
    setChargePct(0);
  }, [resetGame]);

  useEffect(() => {
    const isEditable = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (isEditable(e.target)) return;
      if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowLeft') {
        if (!gameRef.current.leftFlip) soundEngine.play('pinball-flip');
        gameRef.current.leftFlip = true;
      }
      if (e.key === '/' || e.key === 'ArrowRight') {
        if (!gameRef.current.rightFlip) soundEngine.play('pinball-flip');
        gameRef.current.rightFlip = true;
      }
      if (e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) {
          if (gameRef.current.gameOver) {
            resetGame();
          } else {
            beginCharge();
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowLeft') gameRef.current.leftFlip = false;
      if (e.key === '/' || e.key === 'ArrowRight') gameRef.current.rightFlip = false;
      if (e.key === ' ' || e.key === 'ArrowDown') {
        releasePlunger();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [win.id, beginCharge, releasePlunger, resetGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Guide rails and slingshots
    const leftSling: Segment = { x1: 52, y1: 316, x2: 88, y2: 374, kick: 9.2, pts: 50, id: 'slingL' };
    const rightSling: Segment = { x1: 274, y1: 316, x2: 238, y2: 374, kick: 9.2, pts: 50, id: 'slingR' };
    const staticSegments: Segment[] = [
      // Left & right inlane guide rails feeding flippers
      { x1: 12, y1: 382, x2: 92, y2: 434 },
      { x1: 318, y1: 382, x2: 234, y2: 434 },
      // Slingshot back walls
      { x1: 52, y1: 316, x2: 44, y2: 368 },
      { x1: 44, y1: 368, x2: 88, y2: 374 },
      { x1: 274, y1: 316, x2: 282, y2: 368 },
      { x1: 282, y1: 368, x2: 238, y2: 374 },
      // Top rollover lane dividers
      { x1: 88, y1: 56, x2: 88, y2: 94 },
      { x1: 140, y1: 50, x2: 140, y2: 88 },
      { x1: 196, y1: 50, x2: 196, y2: 88 },
      { x1: 250, y1: 56, x2: 250, y2: 94 },
      // Active slingshot kicker faces
      leftSling,
      rightSling,
    ];

    const collideSegment = (g: typeof gameRef.current, s: Segment, radius: number) => {
      const sx = s.x2 - s.x1;
      const sy = s.y2 - s.y1;
      const lenSq = sx * sx + sy * sy;
      if (lenSq < 0.001) return false;
      const t = Math.max(0, Math.min(1, ((g.bx - s.x1) * sx + (g.by - s.y1) * sy) / lenSq));
      const cx = s.x1 + sx * t;
      const cy = s.y1 + sy * t;
      const dx = g.bx - cx;
      const dy = g.by - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        g.bx = cx + nx * (radius + 0.4);
        g.by = cy + ny * (radius + 0.4);
        const vn = g.vx * nx + g.vy * ny;
        if (s.kick) {
          g.vx = nx * s.kick;
          g.vy = ny * s.kick - 1.2;
          if (s.pts) addScore(s.pts, cx, cy - 8, '#00ffff');
          if (s.id === 'slingL') g.slingFlash.left = 10;
          if (s.id === 'slingR') g.slingFlash.right = 10;
          soundEngine.play('pinball-bumper');
        } else if (vn < 0) {
          g.vx -= 1.65 * vn * nx;
          g.vy -= 1.65 * vn * ny;
        }
        return true;
      }
      return false;
    };

    let raf = 0;
    let frame = 0;
    const tick = () => {
      frame++;
      const g = gameRef.current;

      // Plunger charging
      if (g.plungerCharging && g.inLane && g.by > 380) {
        g.plungerCharge = Math.min(1, g.plungerCharge + 0.025);
        if (frame % 3 === 0) setChargePct(Math.round(g.plungerCharge * 100));
      } else if (!g.plungerCharging && g.plungerCharge > 0) {
        g.plungerCharge = Math.max(0, g.plungerCharge - 0.12);
      }

      // Smooth flippers
      const targetL = g.leftFlip ? -0.46 : 0.42;
      const targetR = g.rightFlip ? Math.PI + 0.46 : Math.PI - 0.42;
      g.leftAngle += (targetL - g.leftAngle) * 0.45;
      g.rightAngle += (targetR - g.rightAngle) * 0.45;

      // Decay flashes
      if (g.slingFlash.left > 0) g.slingFlash.left--;
      if (g.slingFlash.right > 0) g.slingFlash.right--;
      for (let i = 0; i < g.bumpFlash.length; i++) {
        if (g.bumpFlash[i] > 0) g.bumpFlash[i]--;
      }
      g.targets.forEach((t) => { if (t.flash > 0) t.flash--; });
      g.rollovers.forEach((r) => { if (r.cooldown > 0) r.cooldown--; });

      if (!g.gameOver) {
        // Sub-stepping keeps fast balls from tunneling through flippers/targets
        const subSteps = 2;
        for (let step = 0; step < subSteps; step++) {
          g.vy += 0.21 / subSteps;
          g.bx += g.vx / subSteps;
          g.by += g.vy / subSteps;

          // Clamp max velocity
          const speed = Math.hypot(g.vx, g.vy);
          if (speed > 16.2) {
            g.vx = (g.vx / speed) * 16.2;
            g.vy = (g.vy / speed) * 16.2;
          }

          // Outer playfield walls
          if (g.bx < R + 8) {
            g.bx = R + 8;
            g.vx = Math.abs(g.vx) * 0.85;
          }
          if (g.bx > W - R - 6) {
            g.bx = W - R - 6;
            g.vx = -Math.abs(g.vx) * 0.85;
          }

          // Curved top arch deflector (keeps launched ball sweeping over rollovers)
          if (g.by < 115 && g.bx > 260) {
            const acx = 260;
            const acy = 115;
            const ar = 94 - R;
            const adx = g.bx - acx;
            const ady = g.by - acy;
            const adist = Math.hypot(adx, ady);
            if (adist > ar && ady < 0) {
              const nx = adx / adist;
              const ny = ady / adist;
              g.bx = acx + nx * ar;
              g.by = acy + ny * ar;
              const vn = g.vx * nx + g.vy * ny;
              if (vn > 0) {
                g.vx -= 1.55 * vn * nx;
                g.vy -= 1.55 * vn * ny;
              }
              if (g.inLane && g.bx < LANE_WALL_X) {
                g.inLane = false;
              }
            }
          }

          if (g.by < R + 8) {
            g.by = R + 8;
            g.vy = Math.abs(g.vy) * 0.78;
            if (g.inLane) {
              g.inLane = false;
              g.vx -= 3.0;
            }
          }

          // Shooter lane divider
          if (!g.inLane && g.bx > LANE_WALL_X - R && g.by > 112) {
            g.bx = LANE_WALL_X - R;
            g.vx = -Math.abs(g.vx) * 0.84;
          }
          if (g.inLane && g.bx < LANE_WALL_X + 6 + R && g.by > 112) {
            g.bx = LANE_WALL_X + 6 + R;
            g.vx = Math.abs(g.vx) * 0.78;
          }
          if (g.inLane && g.by < 104 && g.bx < LANE_WALL_X + 4) {
            g.inLane = false;
          }

          // Rest ball on plunger top when in lane
          const plungerTop = 435 + g.plungerCharge * 26;
          if (g.inLane && g.by > plungerTop - R && g.vy >= 0) {
            g.by = plungerTop - R;
            g.vy = 0;
            g.vx *= 0.8;
          }

          // Static segments & slingshots
          staticSegments.forEach((seg) => {
            collideSegment(g, seg, R + 3);
          });

          // Drop target bank
          g.targets.forEach((t) => {
            if (t.down) return;
            if (
              g.bx - R < t.x + 6 &&
              g.bx + R > t.x - 4 &&
              g.by > t.y1 - R &&
              g.by < t.y2 + R
            ) {
              t.down = true;
              t.flash = 16;
              g.vx = Math.max(4.8, Math.abs(g.vx) * 1.1);
              addScore(120, t.x + 28, (t.y1 + t.y2) / 2, t.color);
              soundEngine.play('pinball-bumper');

              if (g.targets.every((item) => item.down)) {
                addScore(500, 165, 118, '#ffee55', `BANK +${500 * g.multiplier}!`);
                window.setTimeout(() => {
                  gameRef.current.targets.forEach((item) => {
                    item.down = false;
                    item.flash = 12;
                  });
                }, 700);
              }
            }
          });

          // Top rollover lanes
          g.rollovers.forEach((lane) => {
            if (lane.cooldown === 0 && Math.hypot(g.bx - lane.x, g.by - lane.y) < 16) {
              lane.cooldown = 28;
              if (!lane.lit) {
                lane.lit = true;
                addScore(75, lane.x, lane.y - 12, '#66ffff');
                soundEngine.play('pinball-bumper');
                if (g.rollovers.every((item) => item.lit)) {
                  g.multiplier = Math.min(4, g.multiplier + 1);
                  setMultiplier(g.multiplier);
                  addScore(250, 168, 48, '#ffd700', `${g.multiplier}x MULTI!`);
                  g.rollovers.forEach((item) => { item.lit = false; });
                }
              } else {
                addScore(25, lane.x, lane.y - 10, '#88ccff');
              }
            }
          });

          // Pop bumpers
          BUMPERS.forEach((b, idx) => {
            const dx = g.bx - b.x;
            const dy = g.by - b.y;
            const dist = Math.hypot(dx, dy);
            if (dist < R + b.r && dist > 0.01) {
              const nx = dx / dist;
              const ny = dy / dist;
              g.bx = b.x + nx * (R + b.r + 1);
              g.by = b.y + ny * (R + b.r + 1);
              const push = Math.max(7.6, Math.hypot(g.vx, g.vy) * 1.15);
              g.vx = nx * push;
              g.vy = ny * push;
              g.bumpFlash[idx] = 10;
              addScore(b.pts, b.x, b.y - b.r - 4, b.color);
              soundEngine.play('pinball-bumper');
            }
          });

          // Flippers
          const checkFlipper = (px: number, py: number, angle: number, len: number, isActive: boolean) => {
            const ex = px + Math.cos(angle) * len;
            const ey = py + Math.sin(angle) * len;
            const segX = ex - px;
            const segY = ey - py;
            const segLenSq = segX * segX + segY * segY;
            const t = Math.max(0, Math.min(1, ((g.bx - px) * segX + (g.by - py) * segY) / segLenSq));
            const cx = px + segX * t;
            const cy = py + segY * t;
            const dx = g.bx - cx;
            const dy = g.by - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < R + 6 && dist > 0.01) {
              const nx = dx / dist;
              const ny = dy / dist;
              g.bx = cx + nx * (R + 6.4);
              g.by = cy + ny * (R + 6.4);
              const lever = 0.75 + t * 0.55;
              const kick = isActive ? 10.6 * lever : 5.2;
              g.vx = nx * kick + (isActive ? (t - 0.3) * (px < 150 ? 2.4 : -2.4) : 0);
              g.vy = -Math.abs(ny * kick) - (isActive ? 4.2 : 0.4);
              soundEngine.play('pinball-flip');
            }
          };

          checkFlipper(92, 434, g.leftAngle, 62, g.leftFlip);
          checkFlipper(234, 434, g.rightAngle, 62, g.rightFlip);
        }

        // Motion trail
        g.trail.push({ x: g.bx, y: g.by });
        if (g.trail.length > 9) g.trail.shift();

        // Drain check
        if (g.by > H + 12) {
          soundEngine.play('pinball-drain');
          g.balls--;
          setBallsLeft(g.balls);
          g.trail = [];
          if (g.balls <= 0) {
            g.gameOver = true;
            setGameOver(true);
            setHighScore((prev) => {
              const best = Math.max(prev, g.score);
              localStorage.setItem(getProfileStorageKey('win98_pinball_hi'), String(best));
              return best;
            });
          } else {
            g.bx = 340;
            g.by = 426;
            g.vx = 0;
            g.vy = 0;
            g.inLane = true;
            g.multiplier = 1;
            setMultiplier(1);
          }
        }
      }

      // Update floating popups
      g.popups = g.popups.filter((p) => {
        p.y -= 0.7;
        p.life--;
        return p.life > 0;
      });

      // --- Render ---
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070b24');
      bg.addColorStop(0.5, '#0e1740');
      bg.addColorStop(1, '#090e26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Stars
      STARS.forEach((s) => {
        ctx.fillStyle = `rgba(180,210,255,${s.a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Center Cadet emblem decal
      ctx.save();
      ctx.translate(168, 304);
      ctx.strokeStyle = 'rgba(0, 204, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 204, 255, 0.14)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SPACE CADET', 0, -4);
      ctx.fillStyle = g.multiplier > 1 ? '#ffd700' : 'rgba(255, 215, 0, 0.35)';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`${g.multiplier}X`, 0, 16);
      ctx.restore();

      // Playfield metallic border
      ctx.strokeStyle = '#5c7ec2';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, W - 12, H - 12);

      // Top arch graphic
      ctx.strokeStyle = '#6f96e8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(260, 115, 94, -Math.PI * 0.5, 0);
      ctx.stroke();

      // Lane divider wall
      ctx.fillStyle = '#5b7ac2';
      ctx.fillRect(LANE_WALL_X, 112, 6, H - 118);

      // Shooter lane coiled spring plunger
      const plungerTop = 435 + g.plungerCharge * 26;
      ctx.strokeStyle = '#d4d9e8';
      ctx.lineWidth = 2;
      const coils = 7;
      const springBottom = 492;
      ctx.beginPath();
      for (let i = 0; i <= coils; i++) {
        const y = plungerTop + 8 + ((springBottom - (plungerTop + 8)) * i) / coils;
        const x = i % 2 === 0 ? 334 : 347;
        if (i === 0) ctx.moveTo(340, plungerTop + 8);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = g.plungerCharge > 0.7 ? '#ff6644' : '#ffd700';
      ctx.fillRect(331, plungerTop, 19, 8);

      // Top rollover lanes
      g.rollovers.forEach((lane) => {
        ctx.beginPath();
        ctx.arc(lane.x, lane.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = lane.lit ? '#00ffff' : '#182450';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = lane.lit ? '#ffffff' : '#4a68b0';
        ctx.stroke();
        ctx.fillStyle = lane.lit ? '#001533' : '#7ea2e8';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lane.label, lane.x, lane.y + 4);
      });
      // Rollover divider posts
      ctx.strokeStyle = '#8cb4ff';
      ctx.lineWidth = 4;
      [
        [88, 56, 88, 94],
        [140, 50, 140, 88],
        [196, 50, 196, 88],
        [250, 56, 250, 94],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      // Drop targets bank
      g.targets.forEach((t) => {
        ctx.fillStyle = t.down ? '#1d284f' : t.flash > 0 ? '#ffffff' : t.color;
        ctx.fillRect(t.x - 4, t.y1, t.down ? 3 : 8, t.y2 - t.y1);
        ctx.strokeStyle = t.down ? '#3b4f82' : '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(t.x - 4, t.y1, t.down ? 3 : 8, t.y2 - t.y1);
      });

      // Slingshots
      const drawSling = (pts: [number, number][], flash: number) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = flash > 0 ? '#ffffff' : '#1b357a';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = flash > 0 ? '#00ffff' : '#66b3ff';
        ctx.stroke();
      };
      drawSling([[52, 316], [44, 368], [88, 374]], g.slingFlash.left);
      drawSling([[274, 316], [282, 368], [238, 374]], g.slingFlash.right);

      // Guide rails
      ctx.strokeStyle = '#5c94f0';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, 382);
      ctx.lineTo(92, 434);
      ctx.moveTo(318, 382);
      ctx.lineTo(234, 434);
      ctx.stroke();

      // Pop bumpers
      BUMPERS.forEach((b, idx) => {
        const flash = g.bumpFlash[idx] > 0;
        const glow = ctx.createRadialGradient(b.x, b.y, b.r * 0.4, b.x, b.y, b.r + (flash ? 9 : 4));
        glow.addColorStop(0, flash ? 'rgba(255,255,255,0.9)' : `${b.color}66`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#ffffff' : b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#e8f0ff';
        ctx.stroke();
        ctx.fillStyle = '#081028';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(b.pts), b.x, b.y + 4);
      });

      // Flippers
      const drawFlip = (px: number, py: number, angle: number, len: number) => {
        ctx.save();
        ctx.strokeStyle = '#3c5488';
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
        ctx.stroke();

        ctx.strokeStyle = '#e8efff';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
        ctx.stroke();

        ctx.fillStyle = '#ff4466';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawFlip(92, 434, g.leftAngle, 62);
      drawFlip(234, 434, g.rightAngle, 62);

      // Ball trail
      g.trail.forEach((pt, idx) => {
        const alpha = (idx + 1) / (g.trail.length * 3.2);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, R * (0.45 + (idx / g.trail.length) * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170,220,255,${alpha})`;
        ctx.fill();
      });

      // Metallic chrome pinball
      const grad = ctx.createRadialGradient(g.bx - 3, g.by - 3, 1.5, g.bx, g.by, R);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#c2d0e0');
      grad.addColorStop(1, '#4c5c72');
      ctx.beginPath();
      ctx.arc(g.bx, g.by, R, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Floating score popups
      g.popups.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.fillStyle = p.color;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      });
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [addScore]);

  return (
    <div className="flex-1 flex bg-[#05081a] text-white min-h-0 select-none overflow-hidden">
      <div className="flex-1 flex flex-col items-center justify-center p-2">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="max-h-full max-w-full border-2 border-[#4f6aa8] bg-[#090f2b]"
        />
        {/* Mouse / Touch Controls */}
        <div className="flex gap-2 mt-2 w-full max-w-[360px]">
          <button
            type="button"
            className="win98-btn flex-1 py-1.5 font-bold"
            onPointerDown={() => {
              gameRef.current.leftFlip = true;
              soundEngine.play('pinball-flip');
            }}
            onPointerUp={() => { gameRef.current.leftFlip = false; }}
            onPointerLeave={() => { gameRef.current.leftFlip = false; }}
          >
            ◀ Left (Z)
          </button>
          <button
            type="button"
            className="win98-btn px-3 py-1.5 font-bold"
            onPointerDown={beginCharge}
            onPointerUp={releasePlunger}
            onPointerLeave={() => {
              if (gameRef.current.plungerCharging) releasePlunger();
            }}
          >
            {gameOver ? 'Restart' : 'Hold Launch'}
          </button>
          <button
            type="button"
            className="win98-btn flex-1 py-1.5 font-bold"
            onPointerDown={() => {
              gameRef.current.rightFlip = true;
              soundEngine.play('pinball-flip');
            }}
            onPointerUp={() => { gameRef.current.rightFlip = false; }}
            onPointerLeave={() => { gameRef.current.rightFlip = false; }}
          >
            Right (/) ▶
          </button>
        </div>
      </div>

      <div className="w-[132px] shrink-0 bg-[#10183a] border-l border-[#3c5080] p-2.5 flex flex-col gap-2.5 text-[11px]">
        <div>
          <div className="text-[#88a8e8] text-[10px]">SCORE</div>
          <div className="text-[#00ff88] font-mono text-[18px] font-bold tabular-nums leading-tight">{score}</div>
        </div>
        <div>
          <div className="text-[#88a8e8] text-[10px]">HIGH SCORE</div>
          <div className="text-[#ffd700] font-mono text-[14px] tabular-nums">{highScore}</div>
        </div>
        <div className="flex justify-between">
          <div>
            <div className="text-[#88a8e8] text-[10px]">BALLS</div>
            <div className="font-mono text-[14px]">{ballsLeft}</div>
          </div>
          <div className="text-right">
            <div className="text-[#88a8e8] text-[10px]">MULTI</div>
            <div className="text-[#00ffff] font-mono text-[14px] font-bold">{multiplier}x</div>
          </div>
        </div>
        <div>
          <div className="text-[#88a8e8] text-[10px] mb-1">PLUNGER</div>
          <div className="h-2.5 w-full bg-[#060a1c] border border-[#3c5080]">
            <div
              className="h-full"
              style={{
                width: `${chargePct}%`,
                background: chargePct > 70 ? '#ff5544' : '#ffd700',
              }}
            />
          </div>
        </div>
        <div className="text-[9px] text-[#9eb4e8] leading-snug border-t border-[#263664] pt-2">
          <div>Space / Down: Hold &amp; release spring</div>
          <div>A-B-C lanes: Raise multiplier</div>
          <div>Left bank: +500 bonus</div>
        </div>
        {gameOver && <div className="text-[#ff5555] font-bold">GAME OVER</div>}
        <button type="button" className="win98-btn py-1 mt-auto" onClick={resetGame}>
          New Game
        </button>
      </div>
    </div>
  );
};

export default PinballApp;
