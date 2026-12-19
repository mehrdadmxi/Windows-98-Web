import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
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

interface HighScoreEntry {
  name: string;
  score: number;
}

interface MissionDef {
  title: string;
  goal: number;
  kind: 'bumper' | 'target' | 'rollover' | 'wormhole';
  bonus: number;
}

const MISSIONS: MissionDef[] = [
  { title: 'Target Practice', goal: 6, kind: 'bumper', bonus: 2500 },
  { title: 'Launch Training', goal: 3, kind: 'rollover', bonus: 3500 },
  { title: 'Fueling', goal: 4, kind: 'target', bonus: 4500 },
  { title: 'Space Warp', goal: 1, kind: 'wormhole', bonus: 6000 },
];

const RANKS = ['CADET', 'ENSIGN', 'LIEUTENANT', 'CAPTAIN', 'LT. CMDR', 'COMMANDER', 'ADMIRAL'];
const MULTI_STEPS = [1, 2, 3, 4, 6, 8];

const W = 360;
const H = 500;
const R = 8.5;
const LANE_WALL_X = 322;
const WORMHOLE = { x: 64, y: 112, r: 16 };
const HIGH_SCORES_KEY = 'win98_pinball_scores_v2';

const BUMPERS: Bumper[] = [
  { x: 122, y: 158, r: 22, pts: 150, color: '#ff3366' },
  { x: 218, y: 158, r: 22, pts: 150, color: '#00ccff' },
  { x: 170, y: 222, r: 20, pts: 200, color: '#ffd700' },
  { x: 274, y: 238, r: 15, pts: 100, color: '#66ff66' },
];

const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 97 + 19) % 310 + 10,
  y: (i * 53 + 27) % 470 + 10,
  s: i % 3 === 0 ? 1.8 : 1.0,
  a: 0.2 + (i % 5) * 0.11,
}));

function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(HIGH_SCORES_KEY));
    if (raw) {
      const parsed = JSON.parse(raw) as HighScoreEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5);
    }
  } catch {}
  const legacyHi = Number(localStorage.getItem(getProfileStorageKey('win98_pinball_hi')) || 0);
  const defaults: HighScoreEntry[] = [
    { name: 'Space Cadet', score: Math.max(legacyHi, 25000) },
    { name: 'Ensign', score: 15000 },
    { name: 'Pilot', score: 8000 },
    { name: 'Rookie', score: 4000 },
    { name: 'Trainee', score: 1500 },
  ];
  return defaults.sort((a, b) => b.score - a.score).slice(0, 5);
}

function saveHighScores(list: HighScoreEntry[]) {
  const sorted = [...list].sort((a, b) => b.score - a.score).slice(0, 5);
  try {
    localStorage.setItem(getProfileStorageKey(HIGH_SCORES_KEY), JSON.stringify(sorted));
    localStorage.setItem(getProfileStorageKey('win98_pinball_hi'), String(sorted[0]?.score ?? 0));
  } catch {}
  return sorted;
}

export const PinballApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [score, setScore] = useState(0);
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(loadHighScores);
  const [ballsLeft, setBallsLeft] = useState(3);
  const [multiIdx, setMultiIdx] = useState(0);
  const [rankIdx, setRankIdx] = useState(0);
  const [missionIdx, setMissionIdx] = useState(0);
  const [missionProg, setMissionProg] = useState(0);
  const [statusLine, setStatusLine] = useState('HOLD SPACE TO LAUNCH');
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tilted, setTilted] = useState(false);
  const [chargePct, setChargePct] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [newRecordName, setNewRecordName] = useState<string | null>(null);

  const soundOnRef = useRef(true);
  soundOnRef.current = soundOn;
  const pausedRef = useRef(false);
  pausedRef.current = paused;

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
    leftOmega: 0,
    rightOmega: 0,
    score: 0,
    balls: 3,
    multiIdx: 0,
    rankIdx: 0,
    missionIdx: 0,
    missionProg: 0,
    gameOver: false,
    tilted: false,
    tiltMeter: 0,
    shakeTimer: 0,
    shakeX: 0,
    shakeY: 0,
    plungerCharging: false,
    plungerCharge: 0,
    ballSaveFrames: 0,
    kickbackLit: true,
    wormholeHold: 0,
    wormholeCooldown: 0,
    targetResetFrames: 0,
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

  const playSound = useCallback((ev: Parameters<typeof soundEngine.play>[0]) => {
    if (soundOnRef.current) soundEngine.play(ev);
  }, []);

  const addScore = useCallback((basePts: number, x?: number, y?: number, color = '#ffffff', label?: string) => {
    const g = gameRef.current;
    const mult = MULTI_STEPS[g.multiIdx] ?? 1;
    const pts = basePts * mult;
    g.score += pts;
    setScore(g.score);
    if (x !== undefined && y !== undefined) {
      g.popups.push({ x, y, text: label ?? `+${pts}`, color, life: 42 });
    }
  }, []);

  const advanceMission = useCallback((kind: MissionDef['kind']) => {
    const g = gameRef.current;
    const m = MISSIONS[g.missionIdx];
    if (m.kind !== kind) return;
    g.missionProg += 1;
    setMissionProg(g.missionProg);
    if (g.missionProg >= m.goal) {
      addScore(m.bonus, 168, 128, '#ffd700', `MISSION +${m.bonus * MULTI_STEPS[g.multiIdx]}!`);
      g.rankIdx = Math.min(RANKS.length - 1, g.rankIdx + 1);
      g.missionIdx = (g.missionIdx + 1) % MISSIONS.length;
      g.missionProg = 0;
      setRankIdx(g.rankIdx);
      setMissionIdx(g.missionIdx);
      setMissionProg(0);
      setStatusLine(`RANK: ${RANKS[g.rankIdx]}!`);
      playSound('card-win');
    }
  }, [addScore, playSound]);

  const resetGame = useCallback(() => {
    const g = gameRef.current;
    g.bx = 340;
    g.by = 426;
    g.vx = 0;
    g.vy = 0;
    g.inLane = true;
    g.score = 0;
    g.balls = 3;
    g.multiIdx = 0;
    g.rankIdx = 0;
    g.missionIdx = 0;
    g.missionProg = 0;
    g.gameOver = false;
    g.tilted = false;
    g.tiltMeter = 0;
    g.shakeTimer = 0;
    g.plungerCharging = false;
    g.plungerCharge = 0;
    g.ballSaveFrames = 0;
    g.kickbackLit = true;
    g.wormholeHold = 0;
    g.wormholeCooldown = 0;
    g.targetResetFrames = 0;
    g.bumpFlash = [0, 0, 0, 0];
    g.slingFlash = { left: 0, right: 0 };
    g.targets.forEach((t) => { t.down = false; t.flash = 0; });
    g.rollovers.forEach((r) => { r.lit = false; r.cooldown = 0; });
    g.trail = [];
    g.popups = [];
    setScore(0);
    setBallsLeft(3);
    setMultiIdx(0);
    setRankIdx(0);
    setMissionIdx(0);
    setMissionProg(0);
    setStatusLine('HOLD SPACE TO LAUNCH');
    setGameOver(false);
    setPaused(false);
    setTilted(false);
    setChargePct(0);
    setNewRecordName(null);
  }, []);

  const beginCharge = useCallback(() => {
    const g = gameRef.current;
    if (g.gameOver || pausedRef.current) return;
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
    if (!g.plungerCharging || pausedRef.current) return;
    g.plungerCharging = false;
    if (g.inLane && g.by > 380) {
      const power = Math.max(0.52, g.plungerCharge);
      g.vy = -(12.2 + power * 4.4 + Math.random() * 0.6);
      g.vx = -0.18;
      g.ballSaveFrames = 540; // ~9 seconds of Re-Launch protection!
      setStatusLine(`MISSION: ${MISSIONS[g.missionIdx].title}`);
      playSound('pinball-launch');
    }
    g.plungerCharge = 0;
    setChargePct(0);
  }, [resetGame, playSound]);

  const nudgeTable = useCallback((dir: 'left' | 'right' | 'up') => {
    const g = gameRef.current;
    if (g.gameOver || pausedRef.current || g.tilted || g.inLane) return;
    g.tiltMeter += 38;
    g.shakeTimer = 10;
    if (dir === 'left') {
      g.vx -= 2.2;
      g.shakeX = -4;
      g.shakeY = 1;
    } else if (dir === 'right') {
      g.vx += 2.2;
      g.shakeX = 4;
      g.shakeY = 1;
    } else {
      g.vy -= 2.4;
      g.shakeX = 0;
      g.shakeY = -4;
    }
    if (g.tiltMeter >= 100) {
      g.tilted = true;
      g.leftFlip = false;
      g.rightFlip = false;
      setTilted(true);
      setStatusLine('TILT!!');
      g.popups.push({ x: 168, y: 260, text: 'TILT!!', color: '#ff3333', life: 90 });
      playSound('error');
    } else if (g.tiltMeter >= 62) {
      setStatusLine('DANGER! TILT WARNING');
      g.popups.push({ x: 168, y: 280, text: 'DANGER', color: '#ffaa33', life: 45 });
      playSound('warning');
    } else {
      playSound('click');
    }
  }, [playSound]);

  useEffect(() => {
    const isEditable = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (isEditable(e.target)) return;

      if (e.key === 'F2') {
        e.preventDefault();
        resetGame();
        return;
      }
      if (e.key === 'F3') {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (e.key === 'F4') {
        e.preventDefault();
        setScoresOpen((v) => !v);
        return;
      }

      if (pausedRef.current || gameRef.current.tilted) return;

      if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowLeft' || e.code === 'ShiftLeft') {
        if (!gameRef.current.leftFlip) playSound('pinball-flip');
        gameRef.current.leftFlip = true;
      }
      if (e.key === '/' || e.key === 'ArrowRight' || e.code === 'ShiftRight') {
        if (!gameRef.current.rightFlip) playSound('pinball-flip');
        gameRef.current.rightFlip = true;
      }
      if (e.key === 'x' || e.key === 'X') {
        if (!e.repeat) nudgeTable('left');
      }
      if (e.key === '.') {
        if (!e.repeat) nudgeTable('right');
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) nudgeTable('up');
      }
      if (e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) {
          if (gameRef.current.gameOver) resetGame();
          else beginCharge();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowLeft' || e.code === 'ShiftLeft') {
        gameRef.current.leftFlip = false;
      }
      if (e.key === '/' || e.key === 'ArrowRight' || e.code === 'ShiftRight') {
        gameRef.current.rightFlip = false;
      }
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
  }, [win.id, beginCharge, releasePlunger, resetGame, nudgeTable, playSound]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const leftSling: Segment = { x1: 52, y1: 316, x2: 88, y2: 374, kick: 9.2, pts: 50, id: 'slingL' };
    const rightSling: Segment = { x1: 274, y1: 316, x2: 238, y2: 374, kick: 9.2, pts: 50, id: 'slingR' };
    const staticSegments: Segment[] = [
      { x1: 12, y1: 382, x2: 92, y2: 434 },
      { x1: 318, y1: 382, x2: 234, y2: 434 },
      { x1: 52, y1: 316, x2: 44, y2: 368 },
      { x1: 44, y1: 368, x2: 88, y2: 374 },
      { x1: 274, y1: 316, x2: 282, y2: 368 },
      { x1: 282, y1: 368, x2: 238, y2: 374 },
      { x1: 88, y1: 56, x2: 88, y2: 94 },
      { x1: 140, y1: 50, x2: 140, y2: 88 },
      { x1: 196, y1: 50, x2: 196, y2: 88 },
      { x1: 250, y1: 56, x2: 250, y2: 94 },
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
        g.bx = cx + nx * (radius + 0.35);
        g.by = cy + ny * (radius + 0.35);
        const vn = g.vx * nx + g.vy * ny;
        if (s.kick && !g.tilted) {
          g.vx = nx * s.kick;
          g.vy = ny * s.kick - 1.2;
          if (s.pts) addScore(s.pts, cx, cy - 8, '#00ffff');
          if (s.id === 'slingL') g.slingFlash.left = 10;
          if (s.id === 'slingR') g.slingFlash.right = 10;
          playSound('pinball-bumper');
        } else if (vn < 0) {
          g.vx -= 1.55 * vn * nx;
          g.vy -= 1.55 * vn * ny;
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

      if (!pausedRef.current) {
        if (g.tiltMeter > 0) g.tiltMeter = Math.max(0, g.tiltMeter - 0.12);
        if (g.shakeTimer > 0) g.shakeTimer--;
        if (g.ballSaveFrames > 0 && !g.inLane) g.ballSaveFrames--;
        if (g.wormholeCooldown > 0) g.wormholeCooldown--;
        if (g.targetResetFrames > 0) {
          g.targetResetFrames--;
          if (g.targetResetFrames === 0) {
            g.targets.forEach((item) => { item.down = false; item.flash = 14; });
          }
        }

        if (g.plungerCharging && g.inLane && g.by > 380) {
          g.plungerCharge = Math.min(1, g.plungerCharge + 0.025);
          if (frame % 3 === 0) setChargePct(Math.round(g.plungerCharge * 100));
        } else if (!g.plungerCharging && g.plungerCharge > 0) {
          g.plungerCharge = Math.max(0, g.plungerCharge - 0.14);
        }

        // Smooth flippers with tracked angular velocity (omega)
        const prevL = g.leftAngle;
        const prevR = g.rightAngle;
        const targetL = g.leftFlip && !g.tilted ? -0.48 : 0.42;
        const targetR = g.rightFlip && !g.tilted ? Math.PI + 0.48 : Math.PI - 0.42;
        g.leftAngle += (targetL - g.leftAngle) * 0.48;
        g.rightAngle += (targetR - g.rightAngle) * 0.48;
        g.leftOmega = g.leftAngle - prevL;
        g.rightOmega = g.rightAngle - prevR;

        if (g.slingFlash.left > 0) g.slingFlash.left--;
        if (g.slingFlash.right > 0) g.slingFlash.right--;
        for (let i = 0; i < g.bumpFlash.length; i++) if (g.bumpFlash[i] > 0) g.bumpFlash[i]--;
        g.targets.forEach((t) => { if (t.flash > 0) t.flash--; });
        g.rollovers.forEach((r) => { if (r.cooldown > 0) r.cooldown--; });

        if (!g.gameOver) {
          if (g.wormholeHold > 0) {
            g.wormholeHold--;
            g.bx = WORMHOLE.x;
            g.by = WORMHOLE.y;
            if (g.wormholeHold === 0) {
              g.vx = 5.5 + Math.random() * 2.5;
              g.vy = 2.0 + Math.random() * 2.0;
              g.wormholeCooldown = 90;
              playSound('pinball-launch');
            }
          } else {
            const subSteps = 4;
            for (let step = 0; step < subSteps; step++) {
              g.vy += 0.21 / subSteps;
              g.bx += g.vx / subSteps;
              g.by += g.vy / subSteps;

              const speed = Math.hypot(g.vx, g.vy);
              if (speed > 16.5) {
                g.vx = (g.vx / speed) * 16.5;
                g.vy = (g.vy / speed) * 16.5;
              }

              // Outer walls
              if (g.bx < R + 8) {
                g.bx = R + 8;
                g.vx = Math.abs(g.vx) * 0.84;
              }
              if (g.bx > W - R - 6) {
                g.bx = W - R - 6;
                g.vx = -Math.abs(g.vx) * 0.84;
              }

              // Curved top arch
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
                  if (g.inLane && g.bx < LANE_WALL_X) g.inLane = false;
                }
              }

              if (g.by < R + 8) {
                g.by = R + 8;
                g.vy = Math.abs(g.vy) * 0.78;
                if (g.inLane) {
                  g.inLane = false;
                  g.vx -= 3.2;
                }
              }

              // Lane divider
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

              // Plunger rest
              const plungerTop = 435 + g.plungerCharge * 26;
              if (g.inLane && g.by > plungerTop - R && g.vy >= 0) {
                g.by = plungerTop - R;
                g.vy = 0;
                g.vx *= 0.8;
              }

              // Left Kickback saver
              if (g.kickbackLit && !g.inLane && g.bx < 36 && g.by > 350 && g.by < 378 && g.vy > 0) {
                g.kickbackLit = false;
                g.vy = -12.5;
                g.vx = 1.6;
                addScore(250, 44, 340, '#00ffff', 'KICKBACK!');
                playSound('pinball-launch');
              }

              staticSegments.forEach((seg) => collideSegment(g, seg, R + 3));

              // Wormhole vortex
              if (!g.inLane && g.wormholeCooldown === 0 && Math.hypot(g.bx - WORMHOLE.x, g.by - WORMHOLE.y) < WORMHOLE.r) {
                g.wormholeHold = 42;
                g.vx = 0;
                g.vy = 0;
                addScore(500, WORMHOLE.x + 12, WORMHOLE.y - 16, '#cc88ff', 'WORMHOLE!');
                advanceMission('wormhole');
                playSound('pinball-launch');
                break;
              }

              // Drop target bank
              if (!g.tilted) {
                g.targets.forEach((t) => {
                  if (t.down) return;
                  if (g.bx - R < t.x + 6 && g.bx + R > t.x - 4 && g.by > t.y1 - R && g.by < t.y2 + R) {
                    t.down = true;
                    t.flash = 16;
                    g.vx = Math.max(4.8, Math.abs(g.vx) * 1.1);
                    addScore(120, t.x + 28, (t.y1 + t.y2) / 2, t.color);
                    advanceMission('target');
                    playSound('pinball-bumper');

                    if (g.targets.every((item) => item.down)) {
                      g.kickbackLit = true;
                      addScore(500, 165, 118, '#ffee55', `BANK +${500 * MULTI_STEPS[g.multiIdx]}!`);
                      g.targetResetFrames = 48;
                    }
                  }
                });
              }

              // Top rollover lanes (raise multiplier!)
              g.rollovers.forEach((lane) => {
                if (lane.cooldown === 0 && Math.hypot(g.bx - lane.x, g.by - lane.y) < 16) {
                  lane.cooldown = 28;
                  if (!lane.lit && !g.tilted) {
                    lane.lit = true;
                    addScore(75, lane.x, lane.y - 12, '#66ffff');
                    advanceMission('rollover');
                    playSound('pinball-bumper');
                    if (g.rollovers.every((item) => item.lit)) {
                      g.multiIdx = Math.min(MULTI_STEPS.length - 1, g.multiIdx + 1);
                      setMultiIdx(g.multiIdx);
                      addScore(250, 168, 48, '#ffd700', `${MULTI_STEPS[g.multiIdx]}X MULTI!`);
                      g.rollovers.forEach((item) => { item.lit = false; });
                    }
                  } else if (!g.tilted) {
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
                  if (g.tilted) {
                    const vn = g.vx * nx + g.vy * ny;
                    if (vn < 0) {
                      g.vx -= 1.4 * vn * nx;
                      g.vy -= 1.4 * vn * ny;
                    }
                  } else {
                    const push = Math.max(7.6, Math.hypot(g.vx, g.vy) * 1.15);
                    g.vx = nx * push;
                    g.vy = ny * push;
                    g.bumpFlash[idx] = 10;
                    addScore(b.pts, b.x, b.y - b.r - 4, b.color);
                    advanceMission('bumper');
                    playSound('pinball-bumper');
                  }
                }
              });

              // Accurate angular-velocity flipper collision (supports aiming + ball cradling!)
              const checkFlipper = (px: number, py: number, angle: number, omega: number, len: number) => {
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
                if (dist < R + 6 && dist > 0.001) {
                  const nx = dx / dist;
                  const ny = dy / dist;
                  g.bx = cx + nx * (R + 6.2);
                  g.by = cy + ny * (R + 6.2);

                  // Velocity of flipper surface at contact point
                  const rx = cx - px;
                  const ry = cy - py;
                  const fvx = -omega * ry * 1.35;
                  const fvy = omega * rx * 1.35;
                  const relVx = g.vx - fvx;
                  const relVy = g.vy - fvy;
                  const relVn = relVx * nx + relVy * ny;

                  if (relVn < 0) {
                    const isSwingingUp = (px < 150 && omega < -0.02) || (px >= 150 && omega > 0.02);
                    const restitution = isSwingingUp ? 0.65 : 0.25;
                    g.vx -= (1 + restitution) * relVn * nx;
                    g.vy -= (1 + restitution) * relVn * ny;
                    if (isSwingingUp) {
                      const boost = 2.6 + t * 5.2;
                      g.vx += nx * boost * 0.65;
                      g.vy += ny * boost - 2.4;
                    }
                  }
                }
              };

              checkFlipper(92, 434, g.leftAngle, g.leftOmega, 62);
              checkFlipper(234, 434, g.rightAngle, g.rightOmega, 62);
            }
          }

          g.trail.push({ x: g.bx, y: g.by });
          if (g.trail.length > 9) g.trail.shift();

          // Drain check
          if (g.by > H + 12) {
            if (g.ballSaveFrames > 0 && !g.tilted) {
              // Auto re-launch!
              g.bx = 340;
              g.by = 426;
              g.vx = 0;
              g.vy = -14.5;
              g.inLane = true;
              g.ballSaveFrames = 0;
              g.trail = [];
              g.popups.push({ x: 168, y: 310, text: 'RE-LAUNCH!', color: '#00ff88', life: 60 });
              setStatusLine('BALL SAVED — RE-LAUNCH!');
              playSound('pinball-launch');
            } else {
              playSound('pinball-drain');
              g.balls--;
              setBallsLeft(g.balls);
              g.tilted = false;
              g.tiltMeter = 0;
              setTilted(false);
              g.trail = [];
              if (g.balls <= 0) {
                g.gameOver = true;
                setGameOver(true);
                setStatusLine('GAME OVER');
                const currentTop = loadHighScores();
                if (g.score > (currentTop[currentTop.length - 1]?.score ?? 0)) {
                  setNewRecordName('Space Cadet');
                }
              } else {
                g.bx = 340;
                g.by = 426;
                g.vx = 0;
                g.vy = 0;
                g.inLane = true;
                g.multiIdx = 0;
                setMultiIdx(0);
                setStatusLine(`BALL ${4 - g.balls} — HOLD SPACE`);
              }
            }
          }
        }

        g.popups = g.popups.filter((p) => {
          p.y -= 0.7;
          p.life--;
          return p.life > 0;
        });
      }

      // --- Render ---
      ctx.save();
      if (g.shakeTimer > 0) {
        const mag = g.shakeTimer / 10;
        ctx.translate(g.shakeX * mag, g.shakeY * mag);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070b24');
      bg.addColorStop(0.5, '#0e1740');
      bg.addColorStop(1, '#090e26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      STARS.forEach((s) => {
        ctx.fillStyle = `rgba(180,210,255,${s.a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Center emblem
      ctx.save();
      ctx.translate(168, 304);
      ctx.strokeStyle = 'rgba(0, 204, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 204, 255, 0.2)';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(RANKS[g.rankIdx], 0, -5);
      ctx.fillStyle = g.multiIdx > 0 ? '#ffd700' : 'rgba(255, 215, 0, 0.45)';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`${MULTI_STEPS[g.multiIdx]}X`, 0, 15);
      ctx.restore();

      // Re-Launch indicator lamp between flippers
      if (g.ballSaveFrames > 0) {
        const blink = Math.floor(frame / 8) % 2 === 0;
        ctx.fillStyle = blink ? '#00ff88' : '#0b4428';
        ctx.beginPath();
        ctx.arc(163, 396, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00ff88';
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('RE-LAUNCH', 163, 413);
      }

      // Wormhole vortex graphic
      ctx.save();
      ctx.translate(WORMHOLE.x, WORMHOLE.y);
      const wg = ctx.createRadialGradient(0, 0, 2, 0, 0, WORMHOLE.r + 5);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(0.4, g.wormholeHold > 0 ? '#ff66ff' : '#8844ff');
      wg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(0, 0, WORMHOLE.r + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cc88ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, WORMHOLE.r - 2, (frame * 0.08) % (Math.PI * 2), (frame * 0.08) % (Math.PI * 2) + 4);
      ctx.stroke();
      ctx.restore();

      // Left Kickback lamp
      if (g.kickbackLit) {
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(14, 366, 16, 6);
      }

      // Metallic border + top arch + lane divider
      ctx.strokeStyle = '#5c7ec2';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, W - 12, H - 12);

      ctx.strokeStyle = '#6f96e8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(260, 115, 94, -Math.PI * 0.5, 0);
      ctx.stroke();

      ctx.fillStyle = '#5b7ac2';
      ctx.fillRect(LANE_WALL_X, 112, 6, H - 118);

      // Spring plunger
      const plungerTop = 435 + g.plungerCharge * 26;
      ctx.strokeStyle = '#d4d9e8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const y = plungerTop + 8 + ((492 - (plungerTop + 8)) * i) / 7;
        const x = i % 2 === 0 ? 334 : 347;
        if (i === 0) ctx.moveTo(340, plungerTop + 8);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = g.plungerCharge > 0.7 ? '#ff6644' : '#ffd700';
      ctx.fillRect(331, plungerTop, 19, 8);

      // Rollovers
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
      ctx.strokeStyle = '#8cb4ff';
      ctx.lineWidth = 4;
      [[88, 56, 88, 94], [140, 50, 140, 88], [196, 50, 196, 88], [250, 56, 250, 94]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      // Drop targets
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
        ctx.strokeStyle = '#3c5488';
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
        ctx.stroke();

        ctx.strokeStyle = g.tilted ? '#888' : '#e8efff';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
        ctx.stroke();

        ctx.fillStyle = '#ff4466';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      };
      drawFlip(92, 434, g.leftAngle, 62);
      drawFlip(234, 434, g.rightAngle, 62);

      // Trail + Chrome pinball
      g.trail.forEach((pt, idx) => {
        const alpha = (idx + 1) / (g.trail.length * 3.2);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, R * (0.45 + (idx / g.trail.length) * 0.45), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170,220,255,${alpha})`;
        ctx.fill();
      });

      const grad = ctx.createRadialGradient(g.bx - 3, g.by - 3, 1.5, g.bx, g.by, R);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#c2d0e0');
      grad.addColorStop(1, '#4c5c72');
      ctx.beginPath();
      ctx.arc(g.bx, g.by, R, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Popups
      g.popups.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.fillStyle = p.color;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      });
      ctx.globalAlpha = 1;

      if (pausedRef.current) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', W / 2, H / 2);
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [addScore, advanceMission, playSound]);

  const currentMission = MISSIONS[missionIdx];
  const topHighScore = highScores[0]?.score ?? 0;

  return (
    <div className="flex-1 flex flex-col bg-[#05081a] text-white min-h-0 select-none overflow-hidden relative">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Game', shortcut: 'F2', onClick: resetGame },
              { label: paused ? 'Resume Game' : 'Pause Game', shortcut: 'F3', onClick: () => setPaused((p) => !p) },
              { separator: true },
              { label: 'High Scores...', shortcut: 'F4', onClick: () => setScoresOpen(true) },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
          {
            label: 'Options',
            items: [
              { label: 'Sounds', checked: soundOn, onClick: () => setSoundOn((v) => !v) },
              { label: 'Player Controls...', onClick: () => setControlsOpen(true) },
            ],
          },
        ]}
      />

      <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
        {/* Table + Touch Flippers */}
        <div className="flex-1 flex flex-col items-center justify-center p-1.5 min-h-0">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="max-h-[calc(100%-40px)] max-w-full border-2 border-[#4f6aa8] bg-[#090f2b]"
          />
          <div className="flex gap-1.5 mt-1.5 w-full max-w-[360px] shrink-0">
            <button
              type="button"
              className="win98-btn flex-1 py-1 font-bold text-black text-[11px]"
              onPointerDown={() => {
                if (!gameRef.current.tilted && !pausedRef.current) {
                  gameRef.current.leftFlip = true;
                  playSound('pinball-flip');
                }
              }}
              onPointerUp={() => { gameRef.current.leftFlip = false; }}
              onPointerLeave={() => { gameRef.current.leftFlip = false; }}
            >
              ◀ Left (Z)
            </button>
            <button
              type="button"
              className="win98-btn px-2 py-1 text-black text-[10px]"
              onClick={() => nudgeTable('up')}
              title="Nudge table upward"
            >
              Nudge
            </button>
            <button
              type="button"
              className="win98-btn px-2.5 py-1 font-bold text-black text-[11px]"
              onPointerDown={beginCharge}
              onPointerUp={releasePlunger}
              onPointerLeave={() => {
                if (gameRef.current.plungerCharging) releasePlunger();
              }}
            >
              {gameOver ? 'Restart' : 'Launch'}
            </button>
            <button
              type="button"
              className="win98-btn flex-1 py-1 font-bold text-black text-[11px]"
              onPointerDown={() => {
                if (!gameRef.current.tilted && !pausedRef.current) {
                  gameRef.current.rightFlip = true;
                  playSound('pinball-flip');
                }
              }}
              onPointerUp={() => { gameRef.current.rightFlip = false; }}
              onPointerLeave={() => { gameRef.current.rightFlip = false; }}
            >
              Right (/) ▶
            </button>
          </div>
        </div>

        {/* Classic Space Cadet Right-Side Dot-Matrix LCD Panel */}
        <div className="sm:w-[144px] shrink-0 bg-[#10183a] border-t sm:border-t-0 sm:border-l border-[#3c5080] p-2 flex sm:flex-col justify-between sm:justify-start gap-2 text-[11px] overflow-auto">
          <div className="bg-[#050814] border border-[#384b7a] p-1.5 text-center hidden sm:block">
            <div className="text-[9px] text-[#7ea2e8] tracking-wider">SPACE CADET</div>
            <div className="text-[#ffd700] font-mono text-[10px] font-bold">{RANKS[rankIdx]}</div>
          </div>

          <div>
            <div className="text-[#88a8e8] text-[9px]">PLAYER 1</div>
            <div className="bg-black border border-[#3c5080] px-1.5 py-0.5 text-[#ffcc33] font-mono text-[16px] font-bold tabular-nums text-right">
              {score}
            </div>
          </div>

          <div className="hidden sm:block">
            <div className="text-[#88a8e8] text-[9px]">HIGH SCORE</div>
            <div className="text-[#00ff88] font-mono text-[12px] tabular-nums">{topHighScore}</div>
          </div>

          <div className="flex gap-2 sm:justify-between">
            <div>
              <div className="text-[#88a8e8] text-[9px]">BALL</div>
              <div className="font-mono text-[13px]">{ballsLeft}</div>
            </div>
            <div className="text-right">
              <div className="text-[#88a8e8] text-[9px]">MULTI</div>
              <div className="text-[#00ffff] font-mono text-[13px] font-bold">{MULTI_STEPS[multiIdx]}X</div>
            </div>
          </div>

          <div className="hidden sm:block bg-[#050814] border border-[#2a3f72] p-1.5 font-mono text-[10px]">
            <div className="text-[#00ff88] leading-tight truncate">{currentMission.title}</div>
            <div className="text-[#99bbee] text-[9px] mt-0.5">
              {missionProg}/{currentMission.goal} · {tilted ? 'TILT!' : statusLine.slice(0, 18)}
            </div>
          </div>

          <div className="hidden sm:block">
            <div className="text-[#88a8e8] text-[9px] mb-1">PLUNGER</div>
            <div className="h-2.5 w-full bg-[#060a1c] border border-[#3c5080]">
              <div
                className="h-full"
                style={{ width: `${chargePct}%`, background: chargePct > 70 ? '#ff5544' : '#ffd700' }}
              />
            </div>
          </div>

          <button type="button" className="win98-btn py-1 px-2 text-black font-bold sm:mt-auto" onClick={resetGame}>
            New Game
          </button>
        </div>
      </div>

      {/* High Scores Dialog */}
      {scoresOpen && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 bg-[var(--win-face)] text-black text-[11px] w-[260px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">High Scores</div>
            <div className="win98-sunken bg-white p-1.5 mb-2 space-y-1 tabular-nums">
              {highScores.map((e, i) => (
                <div key={i} className="flex justify-between gap-2">
                  <span className="truncate">{i + 1}. {e.name}</span>
                  <span className="font-bold font-mono">{e.score}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                className="win98-btn px-2 py-0.5"
                onClick={() => {
                  localStorage.removeItem(getProfileStorageKey(HIGH_SCORES_KEY));
                  localStorage.removeItem(getProfileStorageKey('win98_pinball_hi'));
                  setHighScores(loadHighScores());
                }}
              >
                Clear
              </button>
              <button type="button" className="win98-btn px-4 py-0.5 font-bold" onClick={() => setScoresOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}

      {/* New High Score Prompt */}
      {newRecordName !== null && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-2 z-30">
          <form
            className="win98-window p-2 bg-[var(--win-face)] text-black text-[11px] w-[240px]"
            onSubmit={(e) => {
              e.preventDefault();
              const updated = saveHighScores([
                ...highScores,
                { name: newRecordName.trim() || 'Space Cadet', score },
              ]);
              setHighScores(updated);
              setNewRecordName(null);
              setScoresOpen(true);
            }}
          >
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">New High Score!</div>
            <p className="mb-1.5">You scored <span className="font-bold">{score}</span>! Enter your name:</p>
            <input
              type="text"
              maxLength={20}
              value={newRecordName}
              onChange={(e) => setNewRecordName(e.target.value)}
              className="win98-sunken bg-white w-full px-1 py-0.5 mb-2"
              autoFocus
            />
            <div className="flex justify-end">
              <button type="submit" className="win98-btn px-4 py-0.5 font-bold">OK</button>
            </div>
          </form>
        </div>
      )}

      {/* Controls Dialog */}
      {controlsOpen && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 bg-[var(--win-face)] text-black text-[11px] w-[270px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Player Controls</div>
            <div className="space-y-1 mb-3">
              <div className="flex justify-between"><span>Left Flipper:</span><span className="font-bold">Z / Left / L-Shift</span></div>
              <div className="flex justify-between"><span>Right Flipper:</span><span className="font-bold">/ / Right / R-Shift</span></div>
              <div className="flex justify-between"><span>Launch Ball:</span><span className="font-bold">Space / Down (Hold)</span></div>
              <div className="flex justify-between"><span>Table Nudge:</span><span className="font-bold">X / Up / .</span></div>
              <div className="flex justify-between"><span>New / Pause / Scores:</span><span className="font-bold">F2 / F3 / F4</span></div>
            </div>
            <div className="flex justify-end">
              <button type="button" className="win98-btn px-4 py-0.5 font-bold" onClick={() => setControlsOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PinballApp;
