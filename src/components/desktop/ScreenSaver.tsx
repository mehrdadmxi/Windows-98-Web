import React, { useEffect, useRef } from 'react';
import { useOSStore } from '../../state/useOSStore';

export const ScreenSaver: React.FC = () => {
  const active = useOSStore((s) => s.screenSaverActive);
  const type = useOSStore((s) => s.preferences.screenSaver);
  const text = useOSStore((s) => s.preferences.screenSaverText);
  const setActive = useOSStore((s) => s.setScreenSaverActive);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active || type === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;

    if (type === 'starfield') {
      const stars = Array.from({ length: 200 }, () => ({
        x: (Math.random() - 0.5) * 1600,
        y: (Math.random() - 0.5) * 1000,
        z: Math.random() * 1200 + 50,
      }));
      const draw = () => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        for (const s of stars) {
          s.z -= 7;
          if (s.z <= 10) {
            s.x = (Math.random() - 0.5) * 1600;
            s.y = (Math.random() - 0.5) * 1000;
            s.z = 1200;
          }
          const k = 280 / s.z;
          const x = s.x * k + cx;
          const y = s.y * k + cy;
          const size = Math.max(1, (1 - s.z / 1200) * 3.2);
          ctx.fillStyle = s.z < 400 ? '#fff' : '#b8d0ff';
          ctx.fillRect(x, y, size, size);
        }
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } else if (type === 'mystify') {
      const poly = Array.from({ length: 4 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() > 0.5 ? 1 : -1) * (2.5 + Math.random() * 2.5),
        vy: (Math.random() > 0.5 ? 1 : -1) * (2.5 + Math.random() * 2.5),
      }));
      const trail: Array<Array<{ x: number; y: number }>> = [];
      let hue = 180;
      const draw = () => {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (const p of poly) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
          if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        }
        trail.push(poly.map((p) => ({ x: p.x, y: p.y })));
        if (trail.length > 10) trail.shift();
        hue = (hue + 0.8) % 360;
        trail.forEach((pts, i) => {
          ctx.strokeStyle = `hsla(${(hue + i * 6) % 360}, 95%, 60%, ${(i + 1) / trail.length})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.closePath();
          ctx.stroke();
        });
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } else if (type === 'marquee') {
      let x = canvas.width;
      const y = canvas.height / 2;
      const msg = text || 'Windows 98';
      const draw = () => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = 'bold 54px Tahoma, Arial, sans-serif';
        ctx.fillStyle = '#00ffff';
        ctx.fillText(msg, x, y);
        x -= 3;
        if (x < -ctx.measureText(msg).width - 40) x = canvas.width;
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } else if (type === 'flowerbox') {
      // Classic 3D rotating colorful morphing Flower Box cube (inspired by 98.js.org)
      const baseVerts = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      ];
      const faces = [
        [0, 1, 2, 3], [4, 5, 6, 7],
        [0, 1, 5, 4], [2, 3, 7, 6],
        [1, 2, 6, 5], [0, 3, 7, 4],
      ];
      const colors = ['#ff3b30', '#34c759', '#007aff', '#ffcc00', '#af52de', '#00e5ff'];
      let rx = 0;
      let ry = 0;
      let t = 0;
      let bx = canvas.width * 0.5;
      let by = canvas.height * 0.5;
      let vx = 2.1;
      let vy = 1.7;

      const draw = () => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        bx += vx;
        by += vy;
        const margin = Math.min(canvas.width, canvas.height) * 0.16;
        if (bx < margin || bx > canvas.width - margin) vx *= -1;
        if (by < margin || by > canvas.height - margin) vy *= -1;

        rx += 0.022;
        ry += 0.031;
        t += 0.04;
        const pulse = 1 + Math.sin(t) * 0.35;
        const scale = Math.min(canvas.width, canvas.height) * 0.12;

        const transformed = baseVerts.map(([vx0, vy0, vz0]) => {
          const factor = (vx0 * vx0 + vy0 * vy0 + vz0 * vz0 > 0) ? pulse : 1;
          let x = vx0 * factor;
          let y = vy0 * factor;
          let z = vz0 * factor;
          // Rotate X
          const y1 = y * Math.cos(rx) - z * Math.sin(rx);
          const z1 = y * Math.sin(rx) + z * Math.cos(rx);
          y = y1;
          z = z1;
          // Rotate Y
          const x2 = x * Math.cos(ry) + z * Math.sin(ry);
          const z2 = -x * Math.sin(ry) + z * Math.cos(ry);
          x = x2;
          z = z2;
          const persp = 4.2 / (4.2 + z);
          return { x: bx + x * scale * persp, y: by + y * scale * persp, z };
        });

        const sortedFaces = faces
          .map((idxList, fi) => ({
            pts: idxList.map((i) => transformed[i]),
            depth: idxList.reduce((acc, i) => acc + transformed[i].z, 0) / 4,
            color: colors[fi],
          }))
          .sort((a, b) => b.depth - a.depth);

        sortedFaces.forEach((f) => {
          ctx.beginPath();
          ctx.moveTo(f.pts[0].x, f.pts[0].y);
          f.pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.closePath();
          ctx.fillStyle = f.color;
          ctx.globalAlpha = 0.88;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } else {
      // Colorful 2D pipes grid
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const colors = ['#ff3333', '#33ff66', '#3399ff', '#ffd700', '#ff66ff', '#00ffff'];
      let x = Math.floor(canvas.width / 2 / 24) * 24;
      let y = Math.floor(canvas.height / 2 / 24) * 24;
      let color = colors[0];
      let dir = 0;
      const step = 24;
      const draw = () => {
        const dirs = [
          [step, 0],
          [-step, 0],
          [0, step],
          [0, -step],
        ];
        if (Math.random() < 0.28) dir = Math.floor(Math.random() * 4);
        const nx = x + dirs[dir][0];
        const ny = y + dirs[dir][1];
        if (nx < 0 || nx > canvas.width || ny < 0 || ny > canvas.height) {
          x = Math.floor((Math.random() * canvas.width) / step) * step;
          y = Math.floor((Math.random() * canvas.height) / step) * step;
          color = colors[Math.floor(Math.random() * colors.length)];
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
          x = nx;
          y = ny;
        }
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [active, type, text]);

  if (!active || type === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[10050] cursor-none bg-black"
      onMouseDown={() => setActive(false)}
      onKeyDown={() => setActive(false)}
      onTouchStart={() => setActive(false)}
      onMouseMove={() => setActive(false)}
    />
  );
};
