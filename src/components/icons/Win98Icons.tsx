import React from 'react';
import { IconName, IconPackId } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { getCustomIcon } from '../../utils/iconPackManager';
import { renderWin2000Icon } from './Win2000Icons';
import { renderWin7Icon } from './Win7Icons';
import { renderWin10Icon } from './Win10Icons';
import { renderWin11Icon } from './Win11Icons';

interface Win98IconProps {
  name: IconName;
  size?: number;
  className?: string;
  packOverride?: IconPackId;
}

export const Win98Icon: React.FC<Win98IconProps> = ({ name, size = 32, className = '', packOverride }) => {
  const storePack = useOSStore((s) => s.preferences.iconPack);
  // Subscribe so importing/clearing custom icons triggers an immediate OS-wide re-render
  useOSStore((s) => s.customIconVersion);

  const activePack = packOverride ?? storePack;
  const s = size;
  const props = {
    width: s,
    height: s,
    viewBox: '0 0 32 32',
    shapeRendering: 'crispEdges' as const,
    className: `shrink-0 select-none pointer-events-none ${className}`,
    'aria-hidden': true,
  };

  if (activePack === 'custom') {
    const customUrl = getCustomIcon(name);
    if (customUrl) {
      return (
        <img
          src={customUrl}
          width={s}
          height={s}
          alt=""
          draggable={false}
          className={`shrink-0 select-none pointer-events-none object-contain ${className}`}
          style={{ width: s, height: s, imageRendering: 'pixelated' }}
        />
      );
    }
  }

  if (activePack === 'win7') {
    const ic = renderWin7Icon(name, props) ?? renderWin2000Icon(name, props);
    if (ic) return ic;
  }

  if (activePack === 'win10') {
    const ic = renderWin10Icon(name, props) ?? renderWin2000Icon(name, props);
    if (ic) return ic;
  }

  if (activePack === 'win11') {
    const ic = renderWin11Icon(name, props) ?? renderWin2000Icon(name, props);
    if (ic) return ic;
  }

  if (activePack === 'win2000') {
    const win2k = renderWin2000Icon(name, props);
    if (win2k) return win2k;
  }

  switch (name) {
    case 'windows-flag':
      return (
        <svg {...props}>
          <path d="M5 9 L9 6 L13 8 L13 15 L9 13 L5 16 Z" fill="#ff2a2a" />
          <path d="M14 8 L20 6 L25 9 L25 16 L20 13 L14 15 Z" fill="#32cd32" />
          <path d="M5 17 L9 14 L13 16 L13 24 L9 22 L5 25 Z" fill="#1e90ff" />
          <path d="M14 16 L20 14 L25 17 L25 24 L20 21 L14 23 Z" fill="#ffd700" />
          <rect x="2" y="10" width="2" height="2" fill="#ff2a2a" />
          <rect x="2" y="14" width="2" height="2" fill="#000" />
          <rect x="2" y="18" width="2" height="2" fill="#1e90ff" />
          <rect x="1" y="21" width="2" height="2" fill="#ffd700" />
          <rect x="1" y="12" width="1" height="2" fill="#32cd32" />
        </svg>
      );

    case 'my-computer':
      return (
        <svg {...props}>
          <rect x="4" y="3" width="24" height="17" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="6" y="5" width="20" height="13" fill="#008080" stroke="#808080" strokeWidth="1" />
          <rect x="7" y="6" width="18" height="2" fill="#00a8a8" />
          <rect x="11" y="20" width="10" height="3" fill="#808080" stroke="#000" strokeWidth="1" />
          <rect x="3" y="23" width="26" height="6" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <rect x="5" y="25" width="14" height="2" fill="#808080" />
          <rect x="22" y="25" width="4" height="2" fill="#008000" />
          <line x1="5" y1="4" x2="27" y2="4" stroke="#fff" strokeWidth="1" />
        </svg>
      );

    case 'my-documents':
      return (
        <svg {...props}>
          <path d="M2 8 H12 L14 11 H28 V26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <rect x="3" y="12" width="24" height="13" fill="#ffcf40" />
          <rect x="12" y="5" width="14" height="16" fill="#fff" stroke="#000" strokeWidth="1" />
          <line x1="15" y1="9" x2="23" y2="9" stroke="#000080" strokeWidth="1" />
          <line x1="15" y1="12" x2="23" y2="12" stroke="#808080" strokeWidth="1" />
          <line x1="15" y1="15" x2="21" y2="15" stroke="#808080" strokeWidth="1" />
          <path d="M2 12 H28 L26 26 H4 Z" fill="#ffe082" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'folder':
    case 'programs':
    case 'documents':
      return (
        <svg {...props}>
          <path d="M2 7 H12 L15 10 H29 V26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <line x1="3" y1="8" x2="11" y2="8" stroke="#fff7cc" strokeWidth="1" />
          <rect x="3" y="11" width="25" height="14" fill="#ffc933" />
          <line x1="3" y1="11" x2="28" y2="11" stroke="#fff0b3" strokeWidth="1" />
        </svg>
      );

    case 'folder-open':
      return (
        <svg {...props}>
          <path d="M2 7 H12 L15 10 H28 V24 H2 Z" fill="#e6b800" stroke="#000" strokeWidth="1" />
          <path d="M2 13 H30 L26 26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <line x1="4" y1="14" x2="28" y2="14" stroke="#fff7cc" strokeWidth="1" />
        </svg>
      );

    case 'recycle-bin-empty':
    case 'recycle-bin-full': {
      const full = name === 'recycle-bin-full';
      return (
        <svg {...props}>
          {full && (
            <>
              <rect x="10" y="3" width="6" height="5" fill="#fff" stroke="#000" strokeWidth="1" />
              <rect x="16" y="4" width="6" height="5" fill="#ffffcc" stroke="#000" strokeWidth="1" />
              <rect x="12" y="2" width="5" height="4" fill="#d0e8ff" stroke="#000" strokeWidth="1" />
            </>
          )}
          <rect x="7" y="6" width="18" height="3" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <polygon points="8,9 24,9 22,28 10,28" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <line x1="12" y1="11" x2="12" y2="26" stroke="#808080" strokeWidth="1" />
          <line x1="16" y1="11" x2="16" y2="26" stroke="#808080" strokeWidth="1" />
          <line x1="20" y1="11" x2="20" y2="26" stroke="#808080" strokeWidth="1" />
          <rect x="13" y="15" width="6" height="6" fill="#2e8b57" />
          <rect x="14" y="16" width="4" height="4" fill="#dfdfdf" />
        </svg>
      );
    }

    case 'network':
      return (
        <svg {...props}>
          <circle cx="16" cy="14" r="10" fill="#1e90ff" stroke="#000" strokeWidth="1" />
          <ellipse cx="16" cy="14" rx="5" ry="10" fill="none" stroke="#87cefa" strokeWidth="1" />
          <line x1="6" y1="14" x2="26" y2="14" stroke="#87cefa" strokeWidth="1" />
          <path d="M10 10 L14 8 L16 12 L13 15 Z" fill="#32cd32" />
          <path d="M19 14 L23 12 L24 17 L19 19 Z" fill="#32cd32" />
          <rect x="4" y="24" width="24" height="3" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="14" y="22" width="4" height="7" fill="#ffd700" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'ie':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="10" fill="none" stroke="#0078d7" strokeWidth="4" />
          <rect x="11" y="14" width="14" height="4" fill="#0078d7" />
          <ellipse cx="16" cy="16" rx="14" ry="6" transform="rotate(-25 16 16)" fill="none" stroke="#ffd700" strokeWidth="2.5" />
          <circle cx="16" cy="16" r="5" fill="#fff" opacity="0.2" />
        </svg>
      );

    case 'outlook':
    case 'mail':
      return (
        <svg {...props}>
          <rect x="3" y="8" width="26" height="18" fill="#fffff0" stroke="#000" strokeWidth="1" />
          <path d="M3 8 L16 19 L29 8" fill="none" stroke="#000" strokeWidth="1" />
          <path d="M3 26 L12 16" stroke="#808080" strokeWidth="1" />
          <path d="M29 26 L20 16" stroke="#808080" strokeWidth="1" />
          <path d="M17 5 L25 5 L25 10 L17 10 Z" fill="#0078d7" opacity="0.9" />
          <path d="M19 11 L27 11 L27 15" fill="none" stroke="#0078d7" strokeWidth="2" />
        </svg>
      );

    case 'briefcase':
      return (
        <svg {...props}>
          <rect x="11" y="5" width="10" height="5" fill="none" stroke="#5c3a21" strokeWidth="2" />
          <rect x="3" y="9" width="26" height="18" fill="#a0522d" stroke="#000" strokeWidth="1" />
          <rect x="4" y="10" width="24" height="7" fill="#b86b3a" />
          <rect x="13" y="15" width="6" height="4" fill="#ffd700" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'explorer':
      return (
        <svg {...props}>
          <path d="M2 7 H12 L15 10 H28 V26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <rect x="3" y="11" width="24" height="14" fill="#ffc933" />
          <circle cx="20" cy="18" r="8" fill="#1e90ff" stroke="#000" strokeWidth="1" />
          <rect x="15" y="14" width="5" height="4" fill="#32cd32" />
          <rect x="20" y="18" width="5" height="5" fill="#32cd32" />
          <rect x="17" y="11" width="4" height="2" fill="#c0c0c0" />
        </svg>
      );

    case 'cmd':
      return (
        <svg {...props}>
          <rect x="2" y="4" width="28" height="24" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="4" y="6" width="24" height="4" fill="#000080" />
          <rect x="4" y="10" width="24" height="16" fill="#000" />
          <text x="6" y="19" fill="#c0c0c0" fontSize="8" fontFamily="monospace" fontWeight="bold">C:\&gt;_</text>
        </svg>
      );

    case 'drive-c':
      return (
        <svg {...props}>
          <rect x="3" y="12" width="26" height="13" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <polygon points="3,12 8,7 24,7 29,12" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <rect x="6" y="15" width="20" height="3" fill="#808080" />
          <rect x="6" y="20" width="6" height="2" fill="#00c000" />
          <rect x="14" y="20" width="12" height="2" fill="#808080" />
        </svg>
      );

    case 'drive-a':
      return (
        <svg {...props}>
          <rect x="3" y="12" width="26" height="13" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="7" y="5" width="18" height="11" fill="#000080" stroke="#000" strokeWidth="1" />
          <rect x="11" y="5" width="10" height="5" fill="#dfdfdf" />
          <rect x="6" y="18" width="20" height="2" fill="#000" />
          <rect x="20" y="21" width="5" height="2" fill="#00c000" />
        </svg>
      );

    case 'drive-cd':
      return (
        <svg {...props}>
          <circle cx="16" cy="14" r="10" fill="#e6f2ff" stroke="#000" strokeWidth="1" />
          <circle cx="16" cy="14" r="3" fill="#808080" stroke="#000" strokeWidth="1" />
          <path d="M10 8 L16 14 L22 18" stroke="#00bfff" strokeWidth="2" opacity="0.7" />
          <path d="M22 8 L16 14 L10 18" stroke="#ff69b4" strokeWidth="2" opacity="0.7" />
          <rect x="3" y="20" width="26" height="8" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="6" y="23" width="14" height="2" fill="#808080" />
        </svg>
      );

    case 'notepad':
    case 'file-text':
      return (
        <svg {...props}>
          <path d="M6 3 H21 L26 8 V29 H6 Z" fill="#fff" stroke="#000" strokeWidth="1" />
          <path d="M21 3 V8 H26" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <rect x="6" y="3" width="15" height="4" fill="#008080" />
          <line x1="9" y1="11" x2="23" y2="11" stroke="#000" strokeWidth="1" />
          <line x1="9" y1="15" x2="23" y2="15" stroke="#808080" strokeWidth="1" />
          <line x1="9" y1="19" x2="23" y2="19" stroke="#808080" strokeWidth="1" />
          <line x1="9" y1="23" x2="18" y2="23" stroke="#808080" strokeWidth="1" />
        </svg>
      );

    case 'wordpad':
    case 'file-doc':
      return (
        <svg {...props}>
          <path d="M6 3 H21 L26 8 V29 H6 Z" fill="#fff" stroke="#000" strokeWidth="1" />
          <path d="M21 3 V8 H26" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <rect x="9" y="8" width="10" height="8" fill="#000080" />
          <text x="10.5" y="15" fill="#fff" fontSize="8" fontFamily="serif" fontWeight="bold">A</text>
          <line x1="9" y1="19" x2="23" y2="19" stroke="#000080" strokeWidth="1" />
          <line x1="9" y1="23" x2="21" y2="23" stroke="#808080" strokeWidth="1" />
        </svg>
      );

    case 'paint':
      return (
        <svg {...props}>
          <ellipse cx="15" cy="18" rx="12" ry="9" fill="#f5deb3" stroke="#000" strokeWidth="1" />
          <circle cx="10" cy="15" r="2.2" fill="#ff0000" />
          <circle cx="15" cy="12" r="2.2" fill="#ffff00" />
          <circle cx="20" cy="14" r="2.2" fill="#0000ff" />
          <circle cx="11" cy="21" r="2.2" fill="#008000" />
          <circle cx="18" cy="22" r="2.2" fill="#800080" />
          <line x1="16" y1="16" x2="27" y2="5" stroke="#8b4513" strokeWidth="3" />
          <polygon points="14,18 18,16 16,14" fill="#c0c0c0" />
        </svg>
      );

    case 'file-image':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="24" height="24" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="16" fill="#87ceeb" />
          <circle cx="11" cy="11" r="3" fill="#ffd700" />
          <polygon points="6,22 13,13 18,18 22,14 26,22" fill="#228b22" />
          <rect x="6" y="24" width="20" height="2" fill="#c0c0c0" />
        </svg>
      );

    case 'file-audio':
    case 'media-player':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="24" height="24" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="14" fill="#000080" />
          <polygon points="12,9 22,13 12,17" fill="#00ff00" />
          <rect x="6" y="22" width="20" height="4" fill="#808080" />
          <rect x="8" y="23" width="8" height="2" fill="#ffd700" />
        </svg>
      );

    case 'file-html':
      return (
        <svg {...props}>
          <path d="M6 3 H21 L26 8 V29 H6 Z" fill="#fff" stroke="#000" strokeWidth="1" />
          <path d="M21 3 V8 H26" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <circle cx="16" cy="18" r="6" fill="#0078d7" stroke="#000" strokeWidth="1" />
          <rect x="12" y="16" width="8" height="2" fill="#fff" />
        </svg>
      );

    case 'file-exe':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="26" height="24" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="5" fill="#000080" />
          <rect x="5" y="12" width="22" height="14" fill="#fff" />
          <rect x="8" y="15" width="7" height="7" fill="#008080" />
          <rect x="17" y="15" width="7" height="3" fill="#c0c0c0" />
          <rect x="17" y="20" width="7" height="2" fill="#808080" />
        </svg>
      );

    case 'calculator':
      return (
        <svg {...props}>
          <rect x="6" y="3" width="20" height="26" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="8" y="5" width="16" height="6" fill="#e0ffe0" stroke="#808080" strokeWidth="1" />
          {[13, 17, 21, 25].map((y) =>
            [8, 13, 18, 22].map((x) => (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width={x === 22 ? 2 : 3}
                height="2.5"
                fill={y === 13 && x === 22 ? '#ff0000' : '#000080'}
              />
            ))
          )}
        </svg>
      );

    case 'charmap':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="24" height="24" fill="#fff" stroke="#000" strokeWidth="1" />
          <line x1="12" y1="4" x2="12" y2="28" stroke="#c0c0c0" />
          <line x1="20" y1="4" x2="20" y2="28" stroke="#c0c0c0" />
          <line x1="4" y1="12" x2="28" y2="12" stroke="#c0c0c0" />
          <line x1="4" y1="20" x2="28" y2="20" stroke="#c0c0c0" />
          <text x="6" y="11" fill="#000" fontSize="7" fontWeight="bold">Ω</text>
          <text x="14" y="19" fill="#000080" fontSize="7" fontWeight="bold">©</text>
          <text x="22" y="27" fill="#800000" fontSize="7" fontWeight="bold">¥</text>
        </svg>
      );

    case 'sound-recorder':
      return (
        <svg {...props}>
          <rect x="11" y="4" width="10" height="15" fill="#808080" stroke="#000" strokeWidth="1" />
          <rect x="13" y="6" width="6" height="9" fill="#c0c0c0" />
          <line x1="12" y1="19" x2="20" y2="19" stroke="#000" strokeWidth="2" />
          <rect x="15" y="19" width="2" height="6" fill="#000" />
          <rect x="9" y="25" width="14" height="3" fill="#000" />
          <circle cx="24" cy="9" r="3" fill="#ff0000" />
        </svg>
      );

    case 'volume':
      return (
        <svg {...props}>
          <polygon points="4,12 10,12 18,5 18,27 10,20 4,20" fill="#ffd700" stroke="#000" strokeWidth="1" />
          <path d="M21 11 C24 14 24 18 21 21" fill="none" stroke="#000080" strokeWidth="2" />
          <path d="M24 8 C29 13 29 19 24 24" fill="none" stroke="#000080" strokeWidth="2" />
        </svg>
      );

    case 'volume-mute':
      return (
        <svg {...props}>
          <polygon points="4,12 10,12 18,5 18,27 10,20 4,20" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <line x1="21" y1="11" x2="29" y2="21" stroke="#ff0000" strokeWidth="2.5" />
          <line x1="29" y1="11" x2="21" y2="21" stroke="#ff0000" strokeWidth="2.5" />
        </svg>
      );

    case 'control-panel':
    case 'settings':
      return (
        <svg {...props}>
          <path d="M2 8 H12 L15 11 H28 V26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <circle cx="20" cy="18" r="6" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <circle cx="20" cy="18" r="2.5" fill="#808080" />
          <line x1="20" y1="10" x2="20" y2="12" stroke="#000" strokeWidth="2" />
          <line x1="20" y1="24" x2="20" y2="26" stroke="#000" strokeWidth="2" />
          <line x1="12" y1="18" x2="14" y2="18" stroke="#000" strokeWidth="2" />
          <line x1="26" y1="18" x2="28" y2="18" stroke="#000" strokeWidth="2" />
        </svg>
      );

    case 'printer':
      return (
        <svg {...props}>
          <rect x="8" y="4" width="16" height="10" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="3" y="12" width="26" height="12" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="7" y="20" width="18" height="8" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="23" y="15" width="3" height="2" fill="#00ff00" />
        </svg>
      );

    case 'minesweeper':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="9" fill="#000" />
          <line x1="16" y1="2" x2="16" y2="30" stroke="#000" strokeWidth="3" />
          <line x1="2" y1="16" x2="30" y2="16" stroke="#000" strokeWidth="3" />
          <line x1="6" y1="6" x2="26" y2="26" stroke="#000" strokeWidth="3" />
          <line x1="26" y1="6" x2="6" y2="26" stroke="#000" strokeWidth="3" />
          <rect x="12" y="12" width="4" height="4" fill="#fff" />
        </svg>
      );

    case 'solitaire':
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="22" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="12" y="3" width="16" height="22" fill="#fff" stroke="#000" strokeWidth="1" />
          <text x="15" y="17" fill="#ff0000" fontSize="13" fontWeight="bold">♥</text>
          <text x="6" y="15" fill="#000" fontSize="10" fontWeight="bold">♠</text>
        </svg>
      );

    case 'freecell':
      return (
        <svg {...props}>
          <rect x="5" y="4" width="22" height="24" fill="#008000" stroke="#000" strokeWidth="1" />
          <rect x="7" y="7" width="8" height="10" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="17" y="7" width="8" height="10" fill="#fff" stroke="#000" strokeWidth="1" />
          <rect x="11" y="14" width="10" height="12" fill="#ffd700" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'hearts':
      return (
        <svg {...props}>
          <rect x="5" y="4" width="22" height="24" fill="#fff" stroke="#000" strokeWidth="1" />
          <text x="9" y="21" fill="#dd0000" fontSize="16" fontWeight="bold">♥</text>
        </svg>
      );

    case 'pinball':
      return (
        <svg {...props}>
          <rect x="5" y="3" width="22" height="26" fill="#000080" stroke="#000" strokeWidth="1" />
          <circle cx="16" cy="11" r="4" fill="#ff3366" stroke="#fff" strokeWidth="1" />
          <circle cx="10" cy="16" r="2.5" fill="#ffd700" />
          <circle cx="22" cy="16" r="2.5" fill="#00ffff" />
          <line x1="8" y1="25" x2="14" y2="23" stroke="#fff" strokeWidth="2.5" />
          <line x1="24" y1="25" x2="18" y2="23" stroke="#fff" strokeWidth="2.5" />
          <circle cx="17" cy="20" r="2" fill="#c0c0c0" />
        </svg>
      );

    case 'find':
      return (
        <svg {...props}>
          <circle cx="13" cy="13" r="8" fill="#d0f0ff" stroke="#000" strokeWidth="2" />
          <line x1="19" y1="19" x2="28" y2="28" stroke="#8b4513" strokeWidth="4" />
          <line x1="19" y1="19" x2="28" y2="28" stroke="#000" strokeWidth="1" />
          <circle cx="10" cy="10" r="2" fill="#fff" />
        </svg>
      );

    case 'help':
      return (
        <svg {...props}>
          <rect x="5" y="3" width="20" height="26" fill="#ffffaa" stroke="#000" strokeWidth="1" />
          <rect x="5" y="3" width="4" height="26" fill="#800080" />
          <text x="12" y="21" fill="#000080" fontSize="16" fontWeight="bold">?</text>
        </svg>
      );

    case 'run':
      return (
        <svg {...props}>
          <rect x="3" y="6" width="26" height="20" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="5" y="8" width="22" height="4" fill="#000080" />
          <rect x="6" y="15" width="14" height="4" fill="#fff" stroke="#808080" strokeWidth="1" />
          <rect x="22" y="15" width="4" height="4" fill="#008080" />
        </svg>
      );

    case 'logoff':
      return (
        <svg {...props}>
          <circle cx="11" cy="16" r="6" fill="#ffd700" stroke="#000" strokeWidth="1" />
          <circle cx="9" cy="16" r="2" fill="#c0c0c0" />
          <rect x="17" y="14" width="12" height="4" fill="#ffd700" stroke="#000" strokeWidth="1" />
          <rect x="24" y="18" width="3" height="4" fill="#ffd700" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'shutdown':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="24" height="18" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="14" fill="#000080" />
          <rect x="13" y="22" width="6" height="4" fill="#808080" />
          <rect x="8" y="26" width="16" height="3" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <circle cx="16" cy="13" r="4" fill="none" stroke="#ff5555" strokeWidth="2" />
          <line x1="16" y1="8" x2="16" y2="13" stroke="#ff5555" strokeWidth="2" />
        </svg>
      );

    case 'display':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="26" height="19" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="15" fill="#008080" />
          <circle cx="11" cy="11" r="2.5" fill="#ffd700" />
          <polygon points="5,21 12,13 18,18 23,14 27,21" fill="#008000" />
          <rect x="10" y="23" width="12" height="5" fill="#808080" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'mouse':
      return (
        <svg {...props}>
          <rect x="9" y="5" width="14" height="22" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <line x1="16" y1="5" x2="16" y2="15" stroke="#000" strokeWidth="1" />
          <line x1="9" y1="15" x2="23" y2="15" stroke="#000" strokeWidth="1" />
          <rect x="10" y="6" width="5" height="8" fill="#000080" />
        </svg>
      );

    case 'keyboard':
      return (
        <svg {...props}>
          <rect x="2" y="10" width="28" height="14" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          {[5, 9, 13, 17, 21, 25].map((x) => (
            <React.Fragment key={x}>
              <rect x={x} y="12" width="2.5" height="2.5" fill="#fff" />
              <rect x={x} y="16" width="2.5" height="2.5" fill="#fff" />
            </React.Fragment>
          ))}
          <rect x="8" y="20" width="16" height="2" fill="#fff" />
        </svg>
      );

    case 'sounds':
      return (
        <svg {...props}>
          <polygon points="4,12 10,12 18,5 18,27 10,20 4,20" fill="#ffd700" stroke="#000" strokeWidth="1" />
          <path d="M21 10 L26 16 L21 22" fill="none" stroke="#008080" strokeWidth="2" />
        </svg>
      );

    case 'datetime':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="12" fill="#fff" stroke="#000" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="10" fill="none" stroke="#008080" strokeWidth="1" />
          <line x1="16" y1="16" x2="16" y2="9" stroke="#000" strokeWidth="2" />
          <line x1="16" y1="16" x2="22" y2="18" stroke="#ff0000" strokeWidth="1.5" />
        </svg>
      );

    case 'regional':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="11" fill="#1e90ff" stroke="#000" strokeWidth="1" />
          <path d="M10 10 L17 9 L19 16 L12 20 Z" fill="#32cd32" />
          <path d="M20 15 L25 14 L24 22 L19 21 Z" fill="#ffd700" />
        </svg>
      );

    case 'system':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="24" height="17" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="13" fill="#008080" />
          <rect x="9" y="9" width="14" height="7" fill="#fff" />
          <rect x="12" y="21" width="8" height="6" fill="#808080" />
        </svg>
      );

    case 'add-remove':
      return (
        <svg {...props}>
          <rect x="4" y="10" width="24" height="16" fill="#d2b48c" stroke="#000" strokeWidth="1" />
          <polygon points="4,10 16,4 28,10 16,15" fill="#f5deb3" stroke="#000" strokeWidth="1" />
          <circle cx="23" cy="22" r="5" fill="#008000" stroke="#000" strokeWidth="1" />
          <line x1="21" y1="22" x2="25" y2="22" stroke="#fff" strokeWidth="2" />
          <line x1="23" y1="20" x2="23" y2="24" stroke="#fff" strokeWidth="2" />
        </svg>
      );

    case 'internet-options':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="11" fill="#0078d7" stroke="#000" strokeWidth="1" />
          <ellipse cx="16" cy="16" rx="5" ry="11" fill="none" stroke="#fff" strokeWidth="1" />
          <line x1="5" y1="16" x2="27" y2="16" stroke="#fff" strokeWidth="1" />
        </svg>
      );

    case 'taskbar-props':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="26" height="24" fill="#008080" stroke="#000" strokeWidth="1" />
          <rect x="3" y="21" width="26" height="7" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <rect x="5" y="23" width="7" height="3" fill="#008000" />
        </svg>
      );

    case 'msg-error':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="13" fill="#ff0000" stroke="#000" strokeWidth="1.5" />
          <line x1="10" y1="10" x2="22" y2="22" stroke="#fff" strokeWidth="3.5" />
          <line x1="22" y1="10" x2="10" y2="22" stroke="#fff" strokeWidth="3.5" />
        </svg>
      );

    case 'msg-warning':
      return (
        <svg {...props}>
          <polygon points="16,3 30,27 2,27" fill="#ffd700" stroke="#000" strokeWidth="1.5" />
          <rect x="14.5" y="10" width="3" height="10" fill="#000" />
          <rect x="14.5" y="22" width="3" height="3" fill="#000" />
        </svg>
      );

    case 'msg-info':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="13" fill="#fff" stroke="#000" strokeWidth="1.5" />
          <circle cx="16" cy="9" r="2" fill="#000080" />
          <rect x="14" y="13" width="4" height="11" fill="#000080" />
        </svg>
      );

    case 'msg-question':
      return (
        <svg {...props}>
          <circle cx="16" cy="16" r="13" fill="#fff" stroke="#000" strokeWidth="1.5" />
          <text x="11" y="22" fill="#000080" fontSize="18" fontWeight="bold">?</text>
        </svg>
      );

    case 'users':
      return (
        <svg {...props}>
          <circle cx="16" cy="11" r="5" fill="#ffd2a6" stroke="#000" strokeWidth="1" />
          <path d="M7 27 C7 20 25 20 25 27 Z" fill="#000080" stroke="#000" strokeWidth="1" />
        </svg>
      );

    case 'ai-robot':
      return (
        <svg {...props}>
          {/* Antenna */}
          <rect x="15" y="2" width="2" height="4" fill="#404040" />
          <rect x="14" y="1" width="4" height="3" fill="#ff3333" stroke="#000" strokeWidth="0.8" />
          {/* Ears / Bolts */}
          <rect x="3" y="11" width="3" height="6" fill="#808080" stroke="#000" strokeWidth="1" />
          <rect x="26" y="11" width="3" height="6" fill="#808080" stroke="#000" strokeWidth="1" />
          {/* Head */}
          <rect x="6" y="6" width="20" height="14" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
          <line x1="7" y1="7" x2="25" y2="7" stroke="#fff" strokeWidth="1" />
          {/* Face Visor */}
          <rect x="8" y="9" width="16" height="8" fill="#003050" stroke="#404040" strokeWidth="1" />
          {/* Glowing Pixel Eyes */}
          <rect x="10" y="11" width="4" height="3" fill="#00ffff" />
          <rect x="18" y="11" width="4" height="3" fill="#00ffff" />
          {/* Pixel Smile */}
          <rect x="12" y="15" width="8" height="1" fill="#00ff88" />
          {/* Neck */}
          <rect x="13" y="20" width="6" height="2" fill="#808080" stroke="#000" strokeWidth="0.8" />
          {/* Body */}
          <rect x="8" y="22" width="16" height="8" fill="#a0a0a0" stroke="#000" strokeWidth="1" />
          <rect x="11" y="24" width="10" height="4" fill="#008080" stroke="#000" strokeWidth="0.8" />
          <rect x="12" y="25" width="2" height="2" fill="#ffd700" />
          <rect x="15" y="25" width="2" height="2" fill="#00ff00" />
          <rect x="18" y="25" width="2" height="2" fill="#ff4444" />
        </svg>
      );

    case 'cloud-drive':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path
            d="M9 24 H23.5 C26.5 24 29 21.6 29 18.7 C29 16 27 13.8 24.4 13.5 C23.6 9.5 20.1 6.5 16 6.5 C12.4 6.5 9.3 8.8 8.1 12.1 C5.2 12.6 3 15.1 3 18.1 C3 21.4 5.7 24 9 24 Z"
            fill="#f4f8ff"
            stroke="#1e3a5f"
            strokeWidth="1.2"
          />
          <path d="M16 11.8 L11.1 20.2 L12.9 22.2 L17.6 14.4 Z" fill="#4285F4" />
          <path d="M16 11.8 L20.9 20.2 H17.7 L14.4 14.5 Z" fill="#FBBC05" />
          <path d="M11.1 20.2 H20.9 L19.3 22.2 H12.7 Z" fill="#34A853" />
        </svg>
      );

    case 'winamp':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="3" width="24" height="26" rx="2" fill="#23252a" stroke="#000" strokeWidth="1.2" />
          <rect x="6" y="5" width="20" height="22" fill="#3a3d45" stroke="#5a5f6b" strokeWidth="0.8" />
          <polygon points="18,6 10,17 15.5,17 13.5,26 22,14.5 16.5,14.5" fill="#ffd426" stroke="#8a5a00" strokeWidth="1" />
        </svg>
      );

    case 'games-folder':
      return (
        <svg {...props}>
          <path d="M2 7 H12 L15 10 H29 V26 H2 Z" fill="#ffd966" stroke="#000" strokeWidth="1" />
          <rect x="3" y="11" width="25" height="14" fill="#ffc933" />
          <rect x="8" y="14" width="16" height="9" rx="3" fill="#2d3748" stroke="#000" strokeWidth="1" />
          <rect x="11" y="17" width="4" height="1.5" fill="#fff" />
          <rect x="12.25" y="15.75" width="1.5" height="4" fill="#fff" />
          <circle cx="19.5" cy="17.5" r="1.1" fill="#ff4d4f" />
          <circle cx="21.5" cy="19.5" r="1.1" fill="#40e0d0" />
        </svg>
      );

    case 'spider':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="5" y="3" width="22" height="26" rx="2" fill="#fff" stroke="#000" strokeWidth="1.2" />
          <ellipse cx="16" cy="17" rx="4.5" ry="5.5" fill="#1a202c" />
          <circle cx="16" cy="10.5" r="2.8" fill="#1a202c" />
          <path d="M12 14 L7 10 M12 16 L6 16 M12 18 L7 22 M12 20 L8 25" stroke="#1a202c" strokeWidth="1.3" fill="none" strokeLinecap="round" />
          <path d="M20 14 L25 10 M20 16 L26 16 M20 18 L25 22 M20 20 L24 25" stroke="#1a202c" strokeWidth="1.3" fill="none" strokeLinecap="round" />
          <circle cx="15" cy="10" r="0.7" fill="#00e5ff" />
          <circle cx="17" cy="10" r="0.7" fill="#00e5ff" />
        </svg>
      );

    case 'snake':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="26" height="26" rx="2" fill="#0b2416" stroke="#000" strokeWidth="1.2" />
          <rect x="7" y="19" width="14" height="4" fill="#32cd32" />
          <rect x="17" y="11" width="4" height="12" fill="#32cd32" />
          <rect x="9" y="11" width="12" height="4" fill="#3ee03e" />
          <rect x="9" y="12" width="1.5" height="1.5" fill="#000" />
          <rect x="6" y="12.5" width="3" height="1" fill="#ff3b30" />
          <circle cx="22.5" cy="8.5" r="2.4" fill="#ff3b30" />
          <rect x="22" y="5.5" width="1" height="2" fill="#65d46e" />
        </svg>
      );

    case 'tetris':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="26" height="26" fill="#111827" stroke="#000" strokeWidth="1.2" />
          {/* T piece */}
          <rect x="12" y="6" width="5" height="5" fill="#a855f7" stroke="#000" strokeWidth="0.6" />
          <rect x="7" y="11" width="5" height="5" fill="#a855f7" stroke="#000" strokeWidth="0.6" />
          <rect x="12" y="11" width="5" height="5" fill="#a855f7" stroke="#000" strokeWidth="0.6" />
          <rect x="17" y="11" width="5" height="5" fill="#a855f7" stroke="#000" strokeWidth="0.6" />
          {/* Bottom blocks */}
          <rect x="5" y="22" width="5" height="5" fill="#06b6d4" stroke="#000" strokeWidth="0.6" />
          <rect x="10" y="22" width="5" height="5" fill="#06b6d4" stroke="#000" strokeWidth="0.6" />
          <rect x="15" y="22" width="5" height="5" fill="#facc15" stroke="#000" strokeWidth="0.6" />
          <rect x="20" y="22" width="5" height="5" fill="#ef4444" stroke="#000" strokeWidth="0.6" />
          <rect x="20" y="17" width="5" height="5" fill="#ef4444" stroke="#000" strokeWidth="0.6" />
        </svg>
      );

    case 'sticky-note':
      return (
        <svg {...props}>
          <path d="M5 4 H27 V22 L21 28 H5 Z" fill="#fef08a" stroke="#000" strokeWidth="1.1" />
          <path d="M21 22 H27 L21 28 Z" fill="#eab308" stroke="#000" strokeWidth="0.8" />
          <rect x="5" y="4" width="22" height="5" fill="#fde047" />
          <line x1="8" y1="13" x2="23" y2="13" stroke="#713f12" strokeWidth="1.1" />
          <line x1="8" y1="17" x2="21" y2="17" stroke="#713f12" strokeWidth="1.1" />
          <line x1="8" y1="21" x2="17" y2="21" stroke="#713f12" strokeWidth="1.1" />
        </svg>
      );

    case 'task-manager':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="26" height="24" fill="#c0c0c0" stroke="#000" strokeWidth="1.2" />
          <rect x="5" y="6" width="22" height="16" fill="#001a0d" stroke="#404040" strokeWidth="1" />
          <path d="M6 15 H11 L13 9 L16 20 L18.5 13 L21 15 H26" fill="none" stroke="#00ff66" strokeWidth="1.6" />
          <rect x="6" y="24" width="8" height="2" fill="#008000" />
          <rect x="16" y="24" width="10" height="2" fill="#808080" />
        </svg>
      );

    case 'sheep':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <ellipse cx="15" cy="17" rx="9" ry="7" fill="#fff" stroke="#111" strokeWidth="1.2" />
          <circle cx="10" cy="14" r="3.2" fill="#fff" />
          <circle cx="15" cy="12" r="3.4" fill="#fff" />
          <circle cx="20" cy="14.5" r="3.1" fill="#fff" />
          <ellipse cx="23.5" cy="14.5" rx="4" ry="3.2" fill="#222" stroke="#000" strokeWidth="0.8" />
          <circle cx="24.5" cy="13.8" r="0.9" fill="#fff" />
          <rect x="10" y="22" width="2.2" height="5" fill="#222" />
          <rect x="17.5" y="22" width="2.2" height="5" fill="#222" />
        </svg>
      );

    case 'online-arcade':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="15" cy="14" r="10.5" fill="#2563eb" stroke="#000" strokeWidth="1.2" />
          <ellipse cx="15" cy="14" rx="5" ry="10.2" fill="none" stroke="#bfdbfe" strokeWidth="1" />
          <line x1="4.8" y1="14" x2="25.2" y2="14" stroke="#bfdbfe" strokeWidth="1" />
          <path d="M7.5 8.5 H22.5 M7.5 19.5 H22.5" stroke="#93c5fd" strokeWidth="0.9" />
          <rect x="13" y="17" width="16" height="11" rx="4" fill="#e5e7eb" stroke="#000" strokeWidth="1.1" />
          <path d="M17.5 20.5 V24.5 M15.5 22.5 H19.5" stroke="#111" strokeWidth="1.5" />
          <circle cx="23.5" cy="21.5" r="1.2" fill="#dc2626" />
          <circle cx="25.8" cy="23.5" r="1.2" fill="#16a34a" />
        </svg>
      );

    case 'file-unknown':
    default:
      return (
        <svg {...props}>
          <path d="M6 3 H21 L26 8 V29 H6 Z" fill="#fff" stroke="#000" strokeWidth="1" />
          <path d="M21 3 V8 H26" fill="#dfdfdf" stroke="#000" strokeWidth="1" />
          <rect x="12" y="13" width="8" height="8" fill="#008080" />
          <rect x="14" y="15" width="4" height="4" fill="#ffd700" />
        </svg>
      );
  }
};
