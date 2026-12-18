import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { vfs } from '../../filesystem/vfs';
import { useOSStore } from '../../state/useOSStore';
import { AppMenuBar } from '../../components/windows/AppMenuBar';

type Tool =
  | 'free-select'
  | 'select'
  | 'eraser'
  | 'fill'
  | 'picker'
  | 'magnifier'
  | 'pencil'
  | 'brush'
  | 'airbrush'
  | 'text'
  | 'line'
  | 'curve'
  | 'rect'
  | 'polygon'
  | 'ellipse'
  | 'round-rect';

type ShapeStyle = 'outline' | 'both' | 'filled';

// Authentic 28-color Windows 98 Paint palette (2 rows x 14 columns)
const PALETTE = [
  '#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
  '#808040', '#004040', '#0080ff', '#004080', '#4000ff', '#804000',
  '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff',
  '#ffff80', '#00ff80', '#80ffff', '#8080ff', '#ff0080', '#ff8040',
];

const TOOL_ORDER: Array<{ id: Tool; title: string; hint: string }> = [
  { id: 'free-select', title: 'Free-Form Select', hint: 'Selects a free-form part of the picture.' },
  { id: 'select', title: 'Select', hint: 'Selects a rectangular part of the picture.' },
  { id: 'eraser', title: 'Eraser/Color Eraser', hint: 'Erases a portion of the picture with the background color.' },
  { id: 'fill', title: 'Fill With Color', hint: 'Fills an area with the current drawing color.' },
  { id: 'picker', title: 'Pick Color', hint: 'Picks up a color from the picture for drawing.' },
  { id: 'magnifier', title: 'Magnifier', hint: 'Changes the magnification.' },
  { id: 'pencil', title: 'Pencil', hint: 'Draws a free-form line one pixel wide.' },
  { id: 'brush', title: 'Brush', hint: 'Draws using a brush with the selected shape and size.' },
  { id: 'airbrush', title: 'Airbrush', hint: 'Draws using an airbrush of the selected size.' },
  { id: 'text', title: 'Text', hint: 'Inserts text into the picture.' },
  { id: 'line', title: 'Line', hint: 'Draws a straight line with the selected line width.' },
  { id: 'curve', title: 'Curve', hint: 'Draws a curved line with the selected line width.' },
  { id: 'rect', title: 'Rectangle', hint: 'Draws a rectangle with the selected fill style.' },
  { id: 'polygon', title: 'Polygon', hint: 'Draws a polygon shape.' },
  { id: 'ellipse', title: 'Ellipse', hint: 'Draws an ellipse with the selected fill style.' },
  { id: 'round-rect', title: 'Rounded Rectangle', hint: 'Draws a rounded rectangle with the selected fill style.' },
];

const PaintToolIcon: React.FC<{ id: Tool }> = ({ id }) => {
  const p = { width: 16, height: 16, viewBox: '0 0 16 16', shapeRendering: 'crispEdges' as const, 'aria-hidden': true };
  switch (id) {
    case 'free-select':
      return (
        <svg {...p}>
          <path d="M8 2 L11 4 L13 3 L12 7 L14 10 L10 11 L8 14 L6 11 L2 10 L4 7 L3 3 L6 4 Z" fill="none" stroke="#000" strokeDasharray="1.5 1.5" strokeWidth="1" />
        </svg>
      );
    case 'select':
      return (
        <svg {...p}>
          <rect x="2" y="3" width="12" height="10" fill="none" stroke="#000" strokeDasharray="2 1.5" strokeWidth="1" />
        </svg>
      );
    case 'eraser':
      return (
        <svg {...p}>
          <polygon points="3,10 8,4 13,4 13,8 8,13 3,13" fill="#ffaaaa" stroke="#000" strokeWidth="1" />
          <polygon points="3,10 8,10 13,4 8,4" fill="#ffe0e0" stroke="#000" strokeWidth="0.6" />
          <rect x="3" y="10" width="5" height="3" fill="#ffffaa" stroke="#000" strokeWidth="0.7" />
        </svg>
      );
    case 'fill':
      return (
        <svg {...p}>
          <path d="M4 8 L9 3 L13 7 L8 12 Z" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <path d="M3 8 L2 12 L4 12 Z" fill="#0000ff" />
          <path d="M6 5 C6 2 10 2 10 5" fill="none" stroke="#000" strokeWidth="1" />
        </svg>
      );
    case 'picker':
      return (
        <svg {...p}>
          <path d="M10 2 L14 6 L12 8 L8 4 Z" fill="#000080" stroke="#000" strokeWidth="0.8" />
          <path d="M8 5 L4 9 L3 13 L7 12 L11 8 Z" fill="#e8e8e8" stroke="#000" strokeWidth="0.9" />
          <line x1="4" y1="12" x2="2" y2="14" stroke="#008080" strokeWidth="1" />
        </svg>
      );
    case 'magnifier':
      return (
        <svg {...p}>
          <circle cx="6.5" cy="6.5" r="4" fill="#cceeff" stroke="#000" strokeWidth="1.2" />
          <line x1="9.5" y1="9.5" x2="14" y2="14" stroke="#000" strokeWidth="2" />
          <line x1="9.5" y1="9.5" x2="13.5" y2="13.5" stroke="#804000" strokeWidth="1" />
        </svg>
      );
    case 'pencil':
      return (
        <svg {...p}>
          <path d="M3 13 L4 10 L11 3 L13 5 L6 12 Z" fill="#ffd700" stroke="#000" strokeWidth="0.9" />
          <path d="M3 13 L4 10 L6 12 Z" fill="#ffddb3" stroke="#000" strokeWidth="0.7" />
          <rect x="2" y="13" width="2" height="1" fill="#000" />
        </svg>
      );
    case 'brush':
      return (
        <svg {...p}>
          <path d="M10 2 L13 5 L8 10 L5 7 Z" fill="#804000" stroke="#000" strokeWidth="0.8" />
          <path d="M5 7 C2 8 2 12 2 14 C5 14 7 13 8 10 Z" fill="#000080" stroke="#000" strokeWidth="0.8" />
        </svg>
      );
    case 'airbrush':
      return (
        <svg {...p}>
          <rect x="7" y="6" width="6" height="8" fill="#808080" stroke="#000" strokeWidth="0.9" />
          <rect x="8" y="4" width="4" height="2" fill="#c0c0c0" stroke="#000" strokeWidth="0.8" />
          <rect x="9" y="2" width="2" height="2" fill="#000" />
          <rect x="4" y="3" width="1" height="1" fill="#000" />
          <rect x="2" y="4" width="1" height="1" fill="#000" />
          <rect x="5" y="5" width="1" height="1" fill="#000" />
          <rect x="3" y="6" width="1" height="1" fill="#000" />
          <rect x="2" y="2" width="1" height="1" fill="#000" />
        </svg>
      );
    case 'text':
      return (
        <svg {...p}>
          <text x="4" y="13" fill="#000" fontSize="13" fontWeight="bold" fontFamily="Times New Roman, serif">A</text>
        </svg>
      );
    case 'line':
      return (
        <svg {...p}>
          <line x1="2" y1="13" x2="14" y2="3" stroke="#000" strokeWidth="1.5" />
        </svg>
      );
    case 'curve':
      return (
        <svg {...p}>
          <path d="M2 12 C5 2 11 14 14 4" fill="none" stroke="#000" strokeWidth="1.4" />
        </svg>
      );
    case 'rect':
      return (
        <svg {...p}>
          <rect x="2" y="4" width="12" height="8" fill="none" stroke="#000" strokeWidth="1.2" />
        </svg>
      );
    case 'polygon':
      return (
        <svg {...p}>
          <polygon points="3,4 12,4 14,9 9,13 3,12 5,8" fill="none" stroke="#000" strokeWidth="1.1" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg {...p}>
          <ellipse cx="8" cy="8" rx="6" ry="4.5" fill="none" stroke="#000" strokeWidth="1.2" />
        </svg>
      );
    case 'round-rect':
      return (
        <svg {...p}>
          <rect x="2" y="4" width="12" height="8" rx="2.5" ry="2.5" fill="none" stroke="#000" strokeWidth="1.2" />
        </svg>
      );
  }
};

export const PaintApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const openDialog = useOSStore((s) => s.openDialog);
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const showMessage = useOSStore((s) => s.showMessage);
  const closeWindow = useOSStore((s) => s.closeWindow);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snapshotRef = useRef<ImageData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const sprayIntervalRef = useRef<number | null>(null);
  const sprayPosRef = useRef({ x: 0, y: 0, color: '#000000' });

  const [tool, setTool] = useState<Tool>('pencil');
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [brushSize, setBrushSize] = useState(4);
  const [shapeStyle, setShapeStyle] = useState<ShapeStyle>('outline');
  const [zoom, setZoom] = useState(1);
  const [canvasSize, setCanvasSize] = useState({ w: 620, h: 380 });
  const [undoStack, setUndoStack] = useState<ImageData[]>([]);
  const [redoStack, setRedoStack] = useState<ImageData[]>([]);
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const [selRect, setSelRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [textBox, setTextBox] = useState<{ x: number; y: number; value: string } | null>(null);

  const drawingRef = useRef<{ active: boolean; startX: number; startY: number }>({
    active: false,
    startX: 0,
    startY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (win.params?.content && (win.params.content.startsWith('data:') || win.params.content.startsWith('/'))) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = win.params.content;
    }
    return () => {
      if (sprayIntervalRef.current) clearInterval(sprayIntervalRef.current);
    };
  }, [win.params?.content]);

  const getCtx = () => canvasRef.current?.getContext('2d', { willReadFrequently: true }) || null;

  const pushUndo = () => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    setUndoStack((prev) => [...prev.slice(-24), ctx.getImageData(0, 0, canvas.width, canvas.height)]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx || undoStack.length === 0) return;
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.putImageData(undoStack[undoStack.length - 1], 0, 0);
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, current]);
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx || redoStack.length === 0) return;
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.putImageData(redoStack[redoStack.length - 1], 0, 0);
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, current]);
  };

  // Fast scanline flood fill using typed pixel buffer
  const floodFill = (x0: number, y0: number, fillHex: string) => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    if (x0 < 0 || x0 >= w || y0 < 0 || y0 >= h) return;

    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const startIdx = (y0 * w + x0) * 4;
    const tr = data[startIdx];
    const tg = data[startIdx + 1];
    const tb = data[startIdx + 2];

    const clean = fillHex.replace('#', '');
    const fr = parseInt(clean.slice(0, 2), 16) || 0;
    const fg = parseInt(clean.slice(2, 4), 16) || 0;
    const fb = parseInt(clean.slice(4, 6), 16) || 0;
    if (tr === fr && tg === fg && tb === fb) return;

    const match = (idx: number) =>
      Math.abs(data[idx] - tr) <= 14 &&
      Math.abs(data[idx + 1] - tg) <= 14 &&
      Math.abs(data[idx + 2] - tb) <= 14;

    const visited = new Uint8Array(w * h);
    const stack: Array<[number, number]> = [[x0, y0]];
    while (stack.length > 0) {
      let [x, y] = stack.pop()!;
      while (x >= 0 && match((y * w + x) * 4) && !visited[y * w + x]) x--;
      x++;
      let spanAbove = false;
      let spanBelow = false;
      while (x < w && match((y * w + x) * 4) && !visited[y * w + x]) {
        const pi = y * w + x;
        visited[pi] = 1;
        const idx = pi * 4;
        data[idx] = fr;
        data[idx + 1] = fg;
        data[idx + 2] = fb;
        data[idx + 3] = 255;

        if (y > 0) {
          const up = match(((y - 1) * w + x) * 4) && !visited[(y - 1) * w + x];
          if (!spanAbove && up) {
            stack.push([x, y - 1]);
            spanAbove = true;
          } else if (spanAbove && !up) spanAbove = false;
        }
        if (y < h - 1) {
          const dn = match(((y + 1) * w + x) * 4) && !visited[(y + 1) * w + x];
          if (!spanBelow && dn) {
            stack.push([x, y + 1]);
            spanBelow = true;
          } else if (spanBelow && !dn) spanBelow = false;
        }
        x++;
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const commitTextBox = () => {
    if (!textBox) return;
    if (textBox.value.trim()) {
      const ctx = getCtx();
      if (ctx) {
        pushUndo();
        ctx.fillStyle = fgColor;
        ctx.font = `${Math.max(13, brushSize * 4)}px Tahoma, Arial, sans-serif`;
        ctx.textBaseline = 'top';
        textBox.value.split('\n').forEach((line, i) => {
          ctx.fillText(line, textBox.x, textBox.y + i * Math.max(16, brushSize * 4.6));
        });
      }
    }
    setTextBox(null);
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(e.currentTarget.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * e.currentTarget.width))),
      y: Math.max(0, Math.min(e.currentTarget.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * e.currentTarget.height))),
    };
  };

  const sprayOnce = () => {
    const ctx = getCtx();
    if (!ctx) return;
    const { x, y, color } = sprayPosRef.current;
    const radius = Math.max(8, brushSize * 3);
    ctx.fillStyle = color;
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius;
      ctx.fillRect(Math.round(x + Math.cos(ang) * dist), Math.round(y + Math.sin(ang) * dist), 1, 1);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (textBox) commitTextBox();
    const pos = getPos(e);
    const ctx = getCtx();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    const color = e.button === 2 ? bgColor : fgColor;

    if (tool === 'magnifier') {
      setZoom((z) => (e.button === 2 ? Math.max(1, z - 1) : z >= 4 ? 1 : z + 1));
      return;
    }

    if (tool === 'picker') {
      const px = ctx.getImageData(pos.x, pos.y, 1, 1).data;
      const hex = '#' + [px[0], px[1], px[2]].map((c) => c.toString(16).padStart(2, '0')).join('');
      if (e.button === 2) setBgColor(hex);
      else setFgColor(hex);
      return;
    }

    if (tool === 'fill') {
      pushUndo();
      floodFill(pos.x, pos.y, color);
      return;
    }

    if (tool === 'text') {
      setTextBox({ x: pos.x, y: pos.y, value: '' });
      return;
    }

    pushUndo();
    setSelRect(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = { active: true, startX: pos.x, startY: pos.y };
    snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);

    if (tool === 'airbrush') {
      sprayPosRef.current = { x: pos.x, y: pos.y, color };
      sprayOnce();
      sprayIntervalRef.current = window.setInterval(sprayOnce, 35);
      return;
    }

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = tool === 'eraser' ? bgColor : color;
      ctx.lineWidth = tool === 'pencil' ? 1 : tool === 'eraser' ? brushSize * 3 : brushSize;
      ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
      ctx.stroke();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getPos(e);
    setCoords(pos);
    if (!drawingRef.current.active) return;
    const ctx = getCtx();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    const { startX, startY } = drawingRef.current;

    if (tool === 'airbrush') {
      sprayPosRef.current.x = pos.x;
      sprayPosRef.current.y = pos.y;
      return;
    }

    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      return;
    }

    if (tool === 'select' || tool === 'free-select') {
      setSelRect({
        x: Math.min(startX, pos.x),
        y: Math.min(startY, pos.y),
        w: Math.abs(pos.x - startX),
        h: Math.abs(pos.y - startY),
      });
      return;
    }

    if (snapshotRef.current) ctx.putImageData(snapshotRef.current, 0, 0);
    ctx.strokeStyle = fgColor;
    ctx.fillStyle = shapeStyle === 'filled' ? fgColor : bgColor;
    ctx.lineWidth = Math.max(1, Math.floor(brushSize / 2));

    const rx = Math.min(startX, pos.x);
    const ry = Math.min(startY, pos.y);
    const rw = Math.abs(pos.x - startX);
    const rh = Math.abs(pos.y - startY);

    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (tool === 'curve') {
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo((startX + pos.x) / 2, startY - Math.abs(pos.y - startY) * 0.5, pos.x, pos.y);
      ctx.stroke();
    } else if (tool === 'rect' || tool === 'polygon') {
      if (shapeStyle === 'filled' || shapeStyle === 'both') ctx.fillRect(rx, ry, rw, rh);
      if (shapeStyle === 'outline' || shapeStyle === 'both') ctx.strokeRect(rx, ry, rw, rh);
    } else if (tool === 'round-rect') {
      const r = Math.min(12, rw / 4, rh / 4);
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, r);
      if (shapeStyle === 'filled' || shapeStyle === 'both') ctx.fill();
      if (shapeStyle === 'outline' || shapeStyle === 'both') ctx.stroke();
    } else if (tool === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(rx + rw / 2, ry + rh / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
      if (shapeStyle === 'filled' || shapeStyle === 'both') ctx.fill();
      if (shapeStyle === 'outline' || shapeStyle === 'both') ctx.stroke();
    }
  };

  const onPointerUp = () => {
    drawingRef.current.active = false;
    snapshotRef.current = null;
    if (sprayIntervalRef.current) {
      clearInterval(sprayIntervalRef.current);
      sprayIntervalRef.current = null;
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    pushUndo();
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setSelRect(null);
    setTextBox(null);
  };

  const savePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'untitled.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const saveToVfs = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    openDialog({
      type: 'file-save',
      title: 'Save As',
      data: { defaultName: 'untitled.png' },
      onResolve: async (res) => {
        const { parentId, fileName } = res as { parentId: string; fileName: string };
        await vfs.createFile(parentId, fileName, canvas.toDataURL('image/png'), 'image/png', 'paint', 'file-image');
        bumpVfsVersion();
        showMessage({ title: 'Paint', message: `Saved "${fileName}" to virtual drive.`, severity: 'info' });
      },
    });
  };

  const handleOpenUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ctx = getCtx();
        const canvas = canvasRef.current;
        if (!ctx || !canvas) return;
        pushUndo();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, Math.min(canvas.width, img.width), Math.min(canvas.height, img.height));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const resizeCanvas = (w: number, h: number) => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setCanvasSize({ w, h });
    setTimeout(() => {
      const c2 = canvasRef.current;
      const ctx2 = getCtx();
      if (!c2 || !ctx2) return;
      ctx2.fillStyle = '#ffffff';
      ctx2.fillRect(0, 0, c2.width, c2.height);
      ctx2.putImageData(snap, 0, 0);
    }, 0);
  };

  const isShapeTool = tool === 'rect' || tool === 'round-rect' || tool === 'ellipse' || tool === 'polygon';
  const activeHint = TOOL_ORDER.find((t) => t.id === tool)?.hint || 'For Help, click Help Topics on the Help Menu.';

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] min-h-0">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleOpenUpload} />
      <input ref={colorInputRef} type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="hidden" />

      <div className="border-b border-[var(--win-shadow)] shadow-[0_1px_0_var(--win-highlight)] shrink-0">
        <AppMenuBar
          sections={[
            {
              label: 'File',
              items: [
                { label: 'New', shortcut: 'Ctrl+N', onClick: clearCanvas },
                { label: 'Open...', shortcut: 'Ctrl+O', onClick: () => fileInputRef.current?.click() },
                { label: 'Save to Virtual Drive...', shortcut: 'Ctrl+S', onClick: saveToVfs },
                { label: 'Download PNG...', onClick: savePng },
                { separator: true },
                { label: 'Exit', shortcut: 'Alt+F4', onClick: () => closeWindow(win.id) },
              ],
            },
            {
              label: 'Edit',
              items: [
                { label: 'Undo', shortcut: 'Ctrl+Z', disabled: undoStack.length === 0, onClick: handleUndo },
                { label: 'Repeat', shortcut: 'Ctrl+Y', disabled: redoStack.length === 0, onClick: handleRedo },
                {
                  label: 'Clear Selection',
                  disabled: !selRect,
                  onClick: () => {
                    if (!selRect) return;
                    const ctx = getCtx();
                    if (!ctx) return;
                    pushUndo();
                    ctx.fillStyle = bgColor;
                    ctx.fillRect(selRect.x, selRect.y, selRect.w, selRect.h);
                    setSelRect(null);
                  },
                },
              ],
            },
            {
              label: 'View',
              items: [1, 2, 3, 4].map((z) => ({
                label: `Zoom ${z}00%`,
                checked: zoom === z,
                onClick: () => setZoom(z),
              })),
            },
            {
              label: 'Image',
              items: [
                { label: 'Clear Image', shortcut: 'Ctrl+Shift+N', onClick: clearCanvas },
                { separator: true },
                { label: 'Attributes 480×320', onClick: () => resizeCanvas(480, 320) },
                { label: 'Attributes 620×380', onClick: () => resizeCanvas(620, 380) },
                { label: 'Attributes 800×500', onClick: () => resizeCanvas(800, 500) },
              ],
            },
            {
              label: 'Colors',
              items: [{ label: 'Edit Colors...', onClick: () => colorInputRef.current?.click() }],
            },
            {
              label: 'Help',
              items: [
                {
                  label: 'About Paint',
                  onClick: () => showMessage({ title: 'About Paint', message: 'Paint for Windows 98\nWeb Edition', severity: 'info' }),
                },
              ],
            },
          ]}
        />
      </div>

      {/* Middle Area: Classic 56px 2x8 Toolbox + Canvas */}
      <div className="flex-1 flex min-h-0">
        <div className="w-[56px] px-[3px] py-[4px] flex flex-col items-center gap-[6px] shrink-0 overflow-y-auto border-r border-[var(--win-shadow)]">
          {/* 16 classic Paint tools (2 cols x 8 rows) */}
          <div className="grid grid-cols-2 gap-[1px]">
            {TOOL_ORDER.map((t) => (
              <button
                key={t.id}
                type="button"
                title={t.title}
                onClick={() => setTool(t.id)}
                className={`w-[24px] h-[24px] flex items-center justify-center p-0 ${
                  tool === t.id ? 'win98-btn-pressed-checker' : 'win98-btn'
                }`}
              >
                <PaintToolIcon id={t.id} />
              </button>
            ))}
          </div>

          {/* Authentic sunken Tool Options well */}
          <div className="win98-sunken-thin w-[42px] min-h-[66px] bg-[var(--win-face)] p-[3px] flex flex-col items-center justify-center gap-[3px]">
            {tool === 'magnifier' ? (
              [1, 2, 3, 4].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`w-full text-[10px] py-[1px] text-center ${
                    zoom === z ? 'bg-[var(--win-select)] text-[var(--win-select-text)]' : ''
                  }`}
                >
                  {z}x
                </button>
              ))
            ) : isShapeTool ? (
              (['outline', 'both', 'filled'] as ShapeStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setShapeStyle(st)}
                  className={`w-full py-[3px] flex items-center justify-center ${
                    shapeStyle === st ? 'bg-[var(--win-select)]' : ''
                  }`}
                  title={st}
                >
                  <span
                    className="block w-[24px] h-[10px]"
                    style={{
                      background:
                        st === 'filled'
                          ? shapeStyle === st ? '#fff' : '#000'
                          : st === 'both'
                            ? '#808080'
                            : 'transparent',
                      border: st === 'filled' ? 'none' : `1px solid ${shapeStyle === st ? '#fff' : '#000'}`,
                    }}
                  />
                </button>
              ))
            ) : (
              [2, 4, 8, 12].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`w-full py-[3px] flex items-center justify-center ${
                    brushSize === sz ? 'bg-[var(--win-select)]' : ''
                  }`}
                  title={`Size ${sz}`}
                >
                  <span
                    className="block"
                    style={{
                      width: Math.min(26, sz + 14),
                      height: Math.max(1, Math.min(6, Math.ceil(sz / 2))),
                      background: brushSize === sz ? '#fff' : '#000',
                    }}
                  />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Classic #808080 workspace with blue canvas resize nubs */}
        <div className="win98-sunken flex-1 bg-[#808080] overflow-auto p-[4px] relative">
          <div
            className="relative inline-block bg-white"
            style={{ width: canvasSize.w * zoom, height: canvasSize.h * zoom }}
          >
            <canvas
              ref={canvasRef}
              width={canvasSize.w}
              height={canvasSize.h}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              className="block cursor-crosshair touch-none"
              style={{
                width: canvasSize.w * zoom,
                height: canvasSize.h * zoom,
                imageRendering: zoom > 1 ? 'pixelated' : 'auto',
              }}
            />
            {/* Authentic tiny blue Win98 Paint canvas handles */}
            <div className="absolute -right-[4px] top-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-[#000080] pointer-events-none" />
            <div className="absolute left-1/2 -bottom-[4px] -translate-x-1/2 w-[3px] h-[3px] bg-[#000080] pointer-events-none" />
            <div className="absolute -right-[4px] -bottom-[4px] w-[3px] h-[3px] bg-[#000080] pointer-events-none" />

            {selRect && (
              <div
                className="absolute border border-dashed border-[#000080] pointer-events-none"
                style={{
                  left: selRect.x * zoom,
                  top: selRect.y * zoom,
                  width: selRect.w * zoom,
                  height: selRect.h * zoom,
                  background: 'rgba(0,0,128,0.08)',
                }}
              />
            )}
            {textBox && (
              <textarea
                autoFocus
                value={textBox.value}
                onChange={(e) => setTextBox({ ...textBox, value: e.target.value })}
                onBlur={commitTextBox}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setTextBox(null);
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitTextBox();
                  }
                }}
                placeholder="Type text..."
                className="absolute bg-white/85 border border-dashed border-[#000080] outline-none px-1 py-0.5 resize"
                style={{
                  left: textBox.x * zoom,
                  top: textBox.y * zoom,
                  color: fgColor,
                  fontSize: Math.max(13, brushSize * 4) * zoom,
                  fontFamily: 'Tahoma, Arial, sans-serif',
                  minWidth: 110,
                  minHeight: 28,
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Authentic Classic Win98 Paint Color Box (28 swatches + dithered active well) */}
      <div className="flex items-center gap-[2px] px-[3px] py-[4px] border-t border-[var(--win-highlight)] shrink-0">
        <div
          className="win98-sunken win98-checker-bg relative w-[31px] h-[31px] shrink-0 cursor-pointer"
          title="Left-click swatch = Foreground, Right-click = Background. Click here to swap."
          onClick={() => {
            setFgColor(bgColor);
            setBgColor(fgColor);
          }}
        >
          <div className="absolute right-[3px] bottom-[3px] w-[15px] h-[15px] border border-white outline-1 outline-[#808080]" style={{ backgroundColor: bgColor }} />
          <div className="absolute left-[3px] top-[3px] w-[15px] h-[15px] border border-white outline-1 outline-[#808080]" style={{ backgroundColor: fgColor }} />
        </div>
        <div className="grid grid-cols-14 gap-[1px]">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFgColor(c)}
              onContextMenu={(e) => {
                e.preventDefault();
                setBgColor(c);
              }}
              title={c}
              className="w-[15px] h-[15px] win98-sunken-thin p-0"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      {/* Authentic 3-pane sunken Status Bar */}
      <div className="flex items-center gap-[2px] px-[2px] py-[2px] text-[11px] shrink-0 border-t border-[var(--win-shadow)] shadow-[inset_0_1px_0_var(--win-highlight)] pr-[16px]">
        <div className="win98-sunken-thin px-1.5 py-[1px] flex-1 truncate">{activeHint}</div>
        <div className="win98-sunken-thin px-2 py-[1px] tabular-nums w-[82px]">{coords.x}, {coords.y}</div>
        <div className="win98-sunken-thin px-2 py-[1px] tabular-nums w-[76px]">{canvasSize.w}×{canvasSize.h}</div>
      </div>
    </div>
  );
};

export default PaintApp;
