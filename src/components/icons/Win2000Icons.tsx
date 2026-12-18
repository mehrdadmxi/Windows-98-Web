import React from 'react';
import { IconName } from '../../types/os';

type SvgProps = React.SVGProps<SVGSVGElement>;

/**
 * Complete original Windows 2000-style 256-color / high-color SVG icon pack.
 * Covers all 62 OS IconName entries with cohesive isometric silhouettes,
 * brushed silver-gray bezels, cobalt/aqua CRT screens, warm golden-tan shaded
 * folders, soft blue-gray translucent Recycle Bin, and glossy accents.
 * Crafted from scratch with zero external assets.
 */
export function renderWin2000Icon(name: IconName, props: SvgProps): React.ReactElement | null {
  switch (name) {
    case 'windows-flag':
      return (
        <svg {...props} viewBox="0 0 32 32" shapeRendering="geometricPrecision">
          <defs>
            <linearGradient id="w2kBlueBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8ed0ff" />
              <stop offset="35%" stopColor="#0a88ff" />
              <stop offset="100%" stopColor="#0000e6" />
            </linearGradient>
            <linearGradient id="w2kOrangeFrame" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff0d4" />
              <stop offset="22%" stopColor="#d96200" />
              <stop offset="55%" stopColor="#b84a00" />
              <stop offset="82%" stopColor="#f2994a" />
              <stop offset="100%" stopColor="#c45000" />
            </linearGradient>
          </defs>
          {/* Layered yellow, green, and blue backing blocks */}
          <rect x="2" y="19" width="7" height="10" fill="#ffd800" />
          <rect x="8" y="24" width="14" height="5" fill="#007a00" />
          <rect x="10" y="7" width="20" height="23" fill="url(#w2kBlueBar)" />
          {/* Secondary copper offset frame */}
          <rect x="4" y="4" width="23" height="23" fill="#c74e00" />
          {/* Primary beveled orange/copper metallic frame */}
          <rect x="2.5" y="2.5" width="23" height="23" fill="url(#w2kOrangeFrame)" />
          {/* Crisp white inner square */}
          <rect x="4.8" y="4.8" width="18.4" height="18.4" fill="#ffffff" />
          {/* Black waving flag frame */}
          <path
            d="M14.8 10.6 C17.4 9.7 20 10.2 21.8 11.9 L19.2 20 C17.4 18.2 15 17.7 12.6 18.5 Z"
            fill="#000000"
          />
          {/* 4 colorful window panes */}
          <path d="M15.4 11.4 C16.6 11.1 17.6 11.1 18.4 11.4 L17.3 14.3 C16.5 14 15.6 14 14.6 14.2 Z" fill="#f02800" />
          <path d="M19 11.7 C19.9 12 20.6 12.4 21.1 12.9 L19.9 15.7 C19.4 15.1 18.7 14.7 17.9 14.5 Z" fill="#008a00" />
          <path d="M14.3 14.9 C15.4 14.6 16.3 14.6 17.1 14.9 L16 17.8 C15.2 17.5 14.3 17.5 13.4 17.8 Z" fill="#008cf0" />
          <path d="M17.7 15.1 C18.6 15.4 19.3 15.8 19.7 16.3 L18.6 19.1 C18.1 18.6 17.4 18.2 16.6 18 Z" fill="#ffcc00" />
          {/* Trailing black, red, and blue pixel tiles */}
          <rect x="12.2" y="10.2" width="1.6" height="1.4" transform="skewX(-12)" fill="#000000" />
          <rect x="10.2" y="10.9" width="1.5" height="1.3" transform="skewX(-12)" fill="#f02800" />
          <rect x="11.6" y="12.2" width="1.6" height="1.3" transform="skewX(-12)" fill="#f02800" />
          <rect x="9.3" y="12.7" width="1.4" height="1.2" transform="skewX(-12)" fill="#000000" />
          <rect x="12.7" y="14.1" width="1.5" height="1.3" transform="skewX(-12)" fill="#000000" />
          <rect x="10.8" y="14.5" width="1.4" height="1.3" transform="skewX(-12)" fill="#008cf0" />
          <rect x="8.8" y="14.8" width="1.3" height="1.2" transform="skewX(-12)" fill="#008cf0" />
          <rect x="11.6" y="16.4" width="1.5" height="1.3" transform="skewX(-12)" fill="#000000" />
          <rect x="9.6" y="16.8" width="1.4" height="1.2" transform="skewX(-12)" fill="#008cf0" />
        </svg>
      );

    case 'my-computer':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="5,5 25,3 28,6 28,20 7,22 5,19" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <polygon points="5,5 25,3 28,6 8,8" fill="#f4f6fa" stroke="#7b8698" strokeWidth="0.5" />
          <polygon points="8,8 25,6.5 25,18 8,19.5" fill="#1464a8" stroke="#0c365c" strokeWidth="0.8" />
          <polygon points="9,9 24,7.8 24,11.5 9,12.8" fill="#3598dc" opacity="0.65" />
          <polygon points="9,10 15,9.5 9,16" fill="#8fd0ff" opacity="0.4" />
          <polygon points="12,21 22,20 24,23 11,24" fill="#9ea6b5" stroke="#2c3545" strokeWidth="0.8" />
          <polygon points="2,24 27,22 30,25 5,28" fill="#eceef2" stroke="#2c3545" strokeWidth="1" />
          <polygon points="5,28 30,25 30,29 5,30.5" fill="#b4bac6" stroke="#2c3545" strokeWidth="0.8" />
          <line x1="7" y1="26.2" x2="18" y2="25" stroke="#5b6472" strokeWidth="1.2" />
          <circle cx="24" cy="24.6" r="1.1" fill="#2ea84b" />
        </svg>
      );

    case 'my-documents':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M2 8 H12 L14.5 11 H28 V26 H2 Z" fill="#e8ba58" stroke="#6b4e16" strokeWidth="1" />
          <rect x="11" y="4" width="14" height="17" fill="#ffffff" stroke="#3c4c68" strokeWidth="0.9" />
          <rect x="12" y="5" width="12" height="3" fill="#4f81bd" opacity="0.85" />
          <line x1="14" y1="11" x2="22" y2="11" stroke="#5b7aa8" strokeWidth="1" />
          <line x1="14" y1="14" x2="22" y2="14" stroke="#8a97ab" strokeWidth="1" />
          <line x1="14" y1="17" x2="20" y2="17" stroke="#8a97ab" strokeWidth="1" />
          <polygon points="2,13 29,12 27,26 4,27" fill="#f7d77d" stroke="#6b4e16" strokeWidth="1" />
          <line x1="4" y1="14" x2="27" y2="13" stroke="#fff6cf" strokeWidth="1.1" />
          <polygon points="2,13 29,12 28.5,14.5 2.5,15.5" fill="#fff2b5" opacity="0.55" />
        </svg>
      );

    case 'folder':
    case 'programs':
    case 'documents':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M2 8 H11.5 L14.5 11 H28.5 V25.5 H2 Z" fill="#dca942" stroke="#6b4e16" strokeWidth="1" />
          <line x1="3" y1="9" x2="11" y2="9" stroke="#fff4c4" strokeWidth="1" />
          <polygon points="2,12 29,12 27.5,26 3.5,26" fill="#f7d77d" stroke="#6b4e16" strokeWidth="1" />
          <line x1="3.5" y1="13" x2="27.5" y2="13" stroke="#fff7d1" strokeWidth="1.2" />
          <rect x="3.5" y="21.5" width="24" height="3.5" fill="#e5b852" opacity="0.6" />
        </svg>
      );

    case 'folder-open':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M2 7 H11.5 L14.5 10 H27.5 V25 H2 Z" fill="#c99532" stroke="#5f4412" strokeWidth="1" />
          <rect x="5" y="11" width="20" height="5" fill="#fff6d4" opacity="0.6" />
          <polygon points="2,14 30,13 26.5,26 2.5,26" fill="#f8db84" stroke="#6b4e16" strokeWidth="1" />
          <line x1="4" y1="15" x2="28" y2="14" stroke="#fff9de" strokeWidth="1.2" />
        </svg>
      );

    case 'recycle-bin-empty':
    case 'recycle-bin-full': {
      const full = name === 'recycle-bin-full';
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          {full && (
            <>
              <polygon points="9,7 14,2 19,6 15,10" fill="#ffffff" stroke="#516278" strokeWidth="0.7" />
              <polygon points="15,6 21,3 24,8 18,10" fill="#fff6cc" stroke="#6e6540" strokeWidth="0.7" />
              <polygon points="11,8 16,5 20,9 14,11" fill="#cfe6ff" stroke="#3b5f8c" strokeWidth="0.7" />
            </>
          )}
          <ellipse cx="16" cy="8.5" rx="9" ry="2.6" fill="#dce5ef" stroke="#3b4d63" strokeWidth="1" />
          <ellipse cx="16" cy="8.5" rx="7" ry="1.4" fill="#90a4bd" />
          <polygon points="7,9 25,9 22,27.5 10,27.5" fill="#c6d8ec" stroke="#3b4d63" strokeWidth="1" />
          <polygon points="8.5,10 14,10 12.8,26.5 10.6,26.5" fill="#e8f2fc" opacity="0.75" />
          <polygon points="18,10 23.5,10 21.4,26.5 19.2,26.5" fill="#8ea7c4" opacity="0.55" />
          <line x1="12.5" y1="11.5" x2="13.2" y2="25.5" stroke="#647c99" strokeWidth="0.9" />
          <line x1="16" y1="11.5" x2="16" y2="25.5" stroke="#647c99" strokeWidth="0.9" />
          <line x1="19.5" y1="11.5" x2="18.8" y2="25.5" stroke="#647c99" strokeWidth="0.9" />
          <path d="M16 14.5 L18.5 18.5 H13.5 Z" fill="none" stroke="#1e8b4d" strokeWidth="1.4" />
          <circle cx="16" cy="18" r="1.4" fill="#c6d8ec" />
          <line x1="13.5" y1="20.5" x2="18.5" y2="20.5" stroke="#1e8b4d" strokeWidth="1.4" />
        </svg>
      );
    }

    case 'network':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="4" width="13" height="10" fill="#d8dce4" stroke="#2c3545" strokeWidth="0.9" />
          <rect x="6" y="6" width="9" height="6" fill="#217cc2" />
          <circle cx="21" cy="14" r="7.5" fill="#2987d6" stroke="#173e63" strokeWidth="0.9" />
          <ellipse cx="21" cy="14" rx="3.6" ry="7.5" fill="none" stroke="#9ad4ff" strokeWidth="0.7" />
          <line x1="14" y1="14" x2="28" y2="14" stroke="#9ad4ff" strokeWidth="0.7" />
          <path d="M17 10 L21 9 L22 12 L19 15 Z" fill="#52be5c" />
          <path d="M23 15 L26 14 L26 18 L22 19 Z" fill="#52be5c" />
          <rect x="4" y="18" width="13" height="10" fill="#d8dce4" stroke="#2c3545" strokeWidth="0.9" />
          <rect x="6" y="20" width="9" height="6" fill="#217cc2" />
          <path d="M10.5 14 V18" stroke="#64748b" strokeWidth="1.4" />
        </svg>
      );

    case 'ie':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <defs>
            <linearGradient id="win2kIeBlue" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#69c8ff" />
              <stop offset="50%" stopColor="#1b78d6" />
              <stop offset="100%" stopColor="#0a448c" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="10.2" fill="none" stroke="url(#win2kIeBlue)" strokeWidth="4.4" />
          <rect x="11" y="14" width="14.5" height="4" rx="1" fill="url(#win2kIeBlue)" />
          <ellipse cx="16" cy="16" rx="13.8" ry="5.6" transform="rotate(-24 16 16)" fill="none" stroke="#f6c11f" strokeWidth="2.8" />
          <ellipse cx="16" cy="16" rx="13.8" ry="5.6" transform="rotate(-24 16 16)" fill="none" stroke="#fff3a8" strokeWidth="0.7" />
        </svg>
      );

    case 'outlook':
    case 'mail':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="9" width="26" height="17" fill="#fdfdf8" stroke="#364860" strokeWidth="1" />
          <polygon points="3,9 16,19.5 29,9" fill="#eef3f8" stroke="#364860" strokeWidth="0.8" />
          <line x1="3" y1="26" x2="12" y2="16.5" stroke="#7d8fa6" strokeWidth="0.9" />
          <line x1="29" y1="26" x2="20" y2="16.5" stroke="#7d8fa6" strokeWidth="0.9" />
          <path d="M18 4 C22 4 27 6.5 28 11" fill="none" stroke="#1e7cd6" strokeWidth="2.4" />
          <polygon points="28,13 24.5,9.5 30,9.5" fill="#1e7cd6" />
        </svg>
      );

    case 'briefcase':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M11 8 V5 H21 V8" fill="none" stroke="#4f331c" strokeWidth="2.2" />
          <rect x="3" y="8" width="26" height="19" rx="1" fill="#8b5a2b" stroke="#3b2310" strokeWidth="1" />
          <rect x="4" y="9" width="24" height="8" fill="#a8703b" />
          <line x1="3" y1="17" x2="29" y2="17" stroke="#4f331c" strokeWidth="1" />
          <rect x="13" y="15" width="6" height="4.5" fill="#e5b93a" stroke="#5e4406" strokeWidth="0.8" />
        </svg>
      );

    case 'explorer':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M2 7 H11.5 L14.5 10 H27.5 V25 H2 Z" fill="#dca942" stroke="#6b4e16" strokeWidth="1" />
          <polygon points="2,11.5 27.5,11.5 26,25 3,25" fill="#f7d77d" stroke="#6b4e16" strokeWidth="1" />
          <circle cx="21" cy="20" r="8" fill="#e3f0fc" stroke="#2d4c70" strokeWidth="1" />
          <circle cx="21" cy="20" r="6" fill="none" stroke="#1a75d1" strokeWidth="2.4" />
          <line x1="21" y1="20" x2="26.5" y2="25.5" stroke="#5f6c7b" strokeWidth="2.6" />
        </svg>
      );

    case 'cmd':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="2" y="4" width="28" height="24" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="4" y="6" width="24" height="4" fill="#0f3e8c" />
          <rect x="4" y="10" width="24" height="16" fill="#0f1115" />
          <text x="6" y="20" fill="#d8dee9" fontSize="8" fontFamily="monospace" fontWeight="bold">C:\&gt;_</text>
        </svg>
      );

    case 'drive-c':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="2,14 9,8 25,8 30,14" fill="#e9ecf2" stroke="#364152" strokeWidth="1" />
          <rect x="2" y="14" width="28" height="12" fill="#c5cbd6" stroke="#364152" strokeWidth="1" />
          <rect x="5" y="17" width="22" height="3" fill="#6b7485" />
          <rect x="5" y="22" width="6" height="2" fill="#2ea84b" />
          <rect x="13" y="22" width="14" height="2" fill="#8993a4" />
        </svg>
      );

    case 'drive-a':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="2" y="13" width="28" height="13" fill="#c5cbd6" stroke="#364152" strokeWidth="1" />
          <polygon points="2,13 7,8 25,8 30,13" fill="#e9ecf2" stroke="#364152" strokeWidth="1" />
          <rect x="7" y="4" width="18" height="11" fill="#1e4b99" stroke="#0d2552" strokeWidth="1" />
          <rect x="11" y="4" width="10" height="5" fill="#dfe4ec" />
          <rect x="6" y="19" width="20" height="2" fill="#1f2937" />
          <rect x="21" y="22" width="5" height="2" fill="#2ea84b" />
        </svg>
      );

    case 'drive-cd':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="13" r="10.2" fill="#edf4fc" stroke="#475569" strokeWidth="1" />
          <circle cx="16" cy="13" r="3" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
          <path d="M9 8 L16 13 L23 17" stroke="#38bdf8" strokeWidth="2" opacity="0.7" />
          <path d="M23 8 L16 13 L9 17" stroke="#f472b6" strokeWidth="2" opacity="0.6" />
          <rect x="2" y="20" width="28" height="8" fill="#c5cbd6" stroke="#364152" strokeWidth="1" />
          <rect x="6" y="23" width="16" height="2" fill="#64748b" />
        </svg>
      );

    case 'notepad':
    case 'file-text':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="6,3 21,3 26,8 26,29 6,29" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <polygon points="21,3 26,8 21,8" fill="#dce5f0" stroke="#3b4c63" strokeWidth="0.8" />
          <rect x="6" y="3" width="15" height="4.5" fill="#1e7b8c" />
          <line x1="9" y1="11.5" x2="23" y2="11.5" stroke="#3b4c63" strokeWidth="1" />
          <line x1="9" y1="15.5" x2="23" y2="15.5" stroke="#78899f" strokeWidth="1" />
          <line x1="9" y1="19.5" x2="23" y2="19.5" stroke="#78899f" strokeWidth="1" />
          <line x1="9" y1="23.5" x2="18" y2="23.5" stroke="#78899f" strokeWidth="1" />
        </svg>
      );

    case 'wordpad':
    case 'file-doc':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="5,3 21,3 26,8 26,29 5,29" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <polygon points="21,3 26,8 21,8" fill="#dce5f0" stroke="#3b4c63" strokeWidth="0.8" />
          <rect x="8" y="8" width="10" height="8" fill="#1d4d99" />
          <text x="9.5" y="15" fill="#ffffff" fontSize="8" fontFamily="serif" fontWeight="bold">A</text>
          <line x1="8" y1="19.5" x2="23" y2="19.5" stroke="#1d4d99" strokeWidth="1" />
          <line x1="8" y1="23.5" x2="20" y2="23.5" stroke="#7b8ea8" strokeWidth="1" />
        </svg>
      );

    case 'paint':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <ellipse cx="15" cy="18" rx="12" ry="8.8" fill="#f3dcb2" stroke="#5c4220" strokeWidth="1" />
          <circle cx="10" cy="15" r="2.2" fill="#e11d48" />
          <circle cx="15" cy="12" r="2.2" fill="#facc15" />
          <circle cx="20" cy="14" r="2.2" fill="#2563eb" />
          <circle cx="11" cy="21" r="2.2" fill="#16a34a" />
          <circle cx="18" cy="22" r="2.2" fill="#9333ea" />
          <line x1="16" y1="16" x2="28" y2="4" stroke="#7c4720" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="14,18 18,16 16,14" fill="#d4d7dd" />
        </svg>
      );

    case 'file-image':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="5,3 22,3 27,8 27,29 5,29" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <polygon points="22,3 27,8 22,8" fill="#dce5f0" stroke="#3b4c63" strokeWidth="0.8" />
          <rect x="7.5" y="9.5" width="17" height="14" fill="#7dc6f0" stroke="#466c8e" strokeWidth="0.8" />
          <circle cx="12" cy="13.5" r="2.4" fill="#fde047" />
          <polygon points="7.5,23.5 13.5,16 18,20 21.5,16.8 24.5,23.5" fill="#2e9b4f" />
          <rect x="7.5" y="25" width="17" height="1.8" fill="#b4bac6" />
        </svg>
      );

    case 'file-audio':
    case 'media-player':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="4" width="26" height="24" rx="1.5" fill="#c7d1e0" stroke="#2c3a4f" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="14" fill="#0d2f6b" stroke="#081d42" strokeWidth="0.8" />
          <polygon points="12.5,9 22,13 12.5,17" fill="#5ce67e" />
          <rect x="5" y="22" width="22" height="4" fill="#6b7a90" />
          <rect x="7" y="23" width="9" height="2" fill="#facc15" />
          <circle cx="22.5" cy="24" r="1.4" fill="#e2e8f0" />
        </svg>
      );

    case 'file-html':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="5,3 21,3 26,8 26,29 5,29" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <polygon points="21,3 26,8 21,8" fill="#dce5f0" stroke="#3b4c63" strokeWidth="0.8" />
          <circle cx="15.5" cy="18.5" r="6.5" fill="#1b78d6" stroke="#0c3c6b" strokeWidth="0.9" />
          <ellipse cx="15.5" cy="18.5" rx="3" ry="6.4" fill="none" stroke="#a6ddff" strokeWidth="0.8" />
          <ellipse cx="15.5" cy="18.5" rx="8.2" ry="2.7" transform="rotate(-22 15.5 18.5)" fill="none" stroke="#f6c11f" strokeWidth="1.5" />
        </svg>
      );

    case 'file-exe':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="4" width="26" height="24" rx="1" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="5" fill="#145099" />
          <rect x="5" y="12" width="22" height="14" fill="#fdfeff" stroke="#8993a4" strokeWidth="0.6" />
          <rect x="8" y="15" width="7" height="7" fill="#1e7b8c" />
          <rect x="17" y="15" width="7" height="2.8" fill="#9ea6b5" />
          <rect x="17" y="20" width="7" height="2.2" fill="#cbd5e1" />
        </svg>
      );

    case 'calculator':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="6" y="3" width="20" height="26" rx="1" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="8" y="5" width="16" height="6" fill="#d9f5ea" stroke="#52756a" strokeWidth="0.8" />
          {[13, 17, 21, 25].map((y) =>
            [8, 13, 18, 22].map((x) => (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width={x === 22 ? 2.4 : 3.2}
                height="2.5"
                rx="0.4"
                fill={y === 13 && x === 22 ? '#dc2626' : '#1e4b99'}
              />
            ))
          )}
        </svg>
      );

    case 'charmap':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="4" width="24" height="24" rx="1" fill="#fdfeff" stroke="#364860" strokeWidth="1" />
          <line x1="12" y1="4" x2="12" y2="28" stroke="#cbd5e1" />
          <line x1="20" y1="4" x2="20" y2="28" stroke="#cbd5e1" />
          <line x1="4" y1="12" x2="28" y2="12" stroke="#cbd5e1" />
          <line x1="4" y1="20" x2="28" y2="20" stroke="#cbd5e1" />
          <text x="6" y="11" fill="#1e293b" fontSize="7" fontWeight="bold">Ω</text>
          <text x="14" y="19" fill="#1d4d99" fontSize="7" fontWeight="bold">©</text>
          <text x="22" y="27" fill="#b91c1c" fontSize="7" fontWeight="bold">¥</text>
        </svg>
      );

    case 'sound-recorder':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="10.5" y="4" width="11" height="15" rx="3.5" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
          <rect x="12.5" y="6.5" width="7" height="9" rx="2" fill="#e2e8f0" />
          <line x1="12.5" y1="9.5" x2="19.5" y2="9.5" stroke="#64748b" strokeWidth="0.9" />
          <line x1="12.5" y1="12.5" x2="19.5" y2="12.5" stroke="#64748b" strokeWidth="0.9" />
          <path d="M9 13 C9 21 23 21 23 13" fill="none" stroke="#334155" strokeWidth="1.6" />
          <rect x="15" y="19.5" width="2" height="5.5" fill="#334155" />
          <rect x="9" y="25" width="14" height="3" rx="1" fill="#475569" />
          <circle cx="24.5" cy="9" r="3" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.7" />
        </svg>
      );

    case 'control-panel':
    case 'settings':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <path d="M2 8 H11.5 L14.5 11 H27.5 V25.5 H2 Z" fill="#dca942" stroke="#6b4e16" strokeWidth="1" />
          <polygon points="2,12 27.5,12 26,25.5 3.5,25.5" fill="#f7d77d" stroke="#6b4e16" strokeWidth="1" />
          <circle cx="21" cy="19" r="6.2" fill="#d4dae4" stroke="#364152" strokeWidth="1" />
          <circle cx="21" cy="19" r="2.4" fill="#64748b" />
          <rect x="19.8" y="11" width="2.4" height="3" fill="#475569" />
          <rect x="19.8" y="24" width="2.4" height="3" fill="#475569" />
          <rect x="13" y="17.8" width="3" height="2.4" fill="#475569" />
          <rect x="26" y="17.8" width="3" height="2.4" fill="#475569" />
        </svg>
      );

    case 'minesweeper':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="2.5" y="2.5" width="27" height="27" rx="1" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <line x1="3.5" y1="3.5" x2="28.5" y2="3.5" stroke="#ffffff" strokeWidth="1.2" />
          <line x1="3.5" y1="3.5" x2="3.5" y2="28.5" stroke="#ffffff" strokeWidth="1.2" />
          <circle cx="16" cy="16" r="7.5" fill="#1e293b" stroke="#0f172a" strokeWidth="0.9" />
          <line x1="16" y1="5.5" x2="16" y2="26.5" stroke="#0f172a" strokeWidth="2.4" />
          <line x1="5.5" y1="16" x2="26.5" y2="16" stroke="#0f172a" strokeWidth="2.4" />
          <line x1="8.5" y1="8.5" x2="23.5" y2="23.5" stroke="#0f172a" strokeWidth="2.2" />
          <line x1="23.5" y1="8.5" x2="8.5" y2="23.5" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="13" cy="13" r="2.2" fill="#e2e8f0" />
        </svg>
      );

    case 'solitaire':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="5" width="16" height="22" rx="1.4" fill="#fdfeff" stroke="#334155" strokeWidth="1" />
          <rect x="12" y="3" width="17" height="23" rx="1.4" fill="#fdfeff" stroke="#1e293b" strokeWidth="1" />
          <text x="5.5" y="15.5" fill="#0f172a" fontSize="10" fontWeight="bold">♠</text>
          <text x="15.5" y="18.5" fill="#dc2626" fontSize="14" fontWeight="bold">♥</text>
          <rect x="14" y="21" width="13" height="2" fill="#e2e8f0" />
        </svg>
      );

    case 'freecell':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="4" width="24" height="24" rx="1.5" fill="#15803d" stroke="#14532d" strokeWidth="1" />
          <rect x="6.5" y="6.5" width="8.5" height="10.5" rx="0.8" fill="#fdfeff" stroke="#334155" strokeWidth="0.8" />
          <rect x="17" y="6.5" width="8.5" height="10.5" rx="0.8" fill="#fdfeff" stroke="#334155" strokeWidth="0.8" />
          <rect x="11" y="13.5" width="10" height="12" rx="1" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
          <circle cx="16" cy="18.5" r="2.2" fill="#dc2626" />
        </svg>
      );

    case 'hearts':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="5" y="3" width="22" height="26" rx="1.5" fill="#fdfeff" stroke="#334155" strokeWidth="1" />
          <rect x="7" y="5" width="18" height="22" fill="#fff5f5" stroke="#fecaca" strokeWidth="0.7" />
          <text x="8.8" y="22" fill="#dc2626" fontSize="17" fontWeight="bold">♥</text>
        </svg>
      );

    case 'pinball':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="5" y="3" width="22" height="26" rx="2" fill="#0f2f73" stroke="#1e293b" strokeWidth="1" />
          <rect x="7" y="5" width="18" height="22" rx="1" fill="#1a4aa8" />
          <circle cx="16" cy="11" r="4" fill="#ef4444" stroke="#fde047" strokeWidth="1" />
          <circle cx="10.5" cy="16.5" r="2.5" fill="#facc15" />
          <circle cx="21.5" cy="16.5" r="2.5" fill="#38bdf8" />
          <line x1="8.5" y1="24.5" x2="14" y2="22.5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="23.5" y1="24.5" x2="18" y2="22.5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="17" cy="20" r="2.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
        </svg>
      );

    case 'display':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="4" width="26" height="19" rx="0.8" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="15" fill="#1b6bb5" />
          <circle cx="11" cy="11" r="2.6" fill="#fde047" />
          <polygon points="5,21 12,13 18,18 23,14 27,21" fill="#2ea84b" />
          <rect x="10" y="23" width="12" height="5" fill="#9ea6b5" stroke="#2c3545" strokeWidth="1" />
        </svg>
      );

    case 'mouse':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="8.5" y="4.5" width="15" height="23" rx="6" fill="#e5e7eb" stroke="#334155" strokeWidth="1" />
          <line x1="16" y1="4.5" x2="16" y2="14.5" stroke="#475569" strokeWidth="1" />
          <line x1="8.5" y1="14.5" x2="23.5" y2="14.5" stroke="#475569" strokeWidth="1" />
          <path d="M9.5 14 V10.5 C9.5 7 12.2 5.5 15.5 5.5 V14 Z" fill="#1d4d99" />
          <rect x="14.8" y="8" width="2.4" height="4.5" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="0.5" />
        </svg>
      );

    case 'keyboard':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="2" y="9" width="28" height="14.5" rx="1" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          {[4.5, 8.8, 13.1, 17.4, 21.7, 25.5].map((x) => (
            <React.Fragment key={x}>
              <rect x={x} y="11.5" width="2.6" height="2.6" rx="0.3" fill="#fdfeff" stroke="#94a3b8" strokeWidth="0.4" />
              <rect x={x} y="15.5" width="2.6" height="2.6" rx="0.3" fill="#fdfeff" stroke="#94a3b8" strokeWidth="0.4" />
            </React.Fragment>
          ))}
          <rect x="8" y="19.5" width="16" height="2.4" rx="0.4" fill="#fdfeff" stroke="#94a3b8" strokeWidth="0.4" />
        </svg>
      );

    case 'datetime':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="12" fill="#e2e8f0" stroke="#334155" strokeWidth="1.2" />
          <circle cx="16" cy="16" r="9.8" fill="#fdfeff" stroke="#1e7b8c" strokeWidth="1" />
          <line x1="16" y1="7.5" x2="16" y2="9" stroke="#334155" strokeWidth="1.2" />
          <line x1="16" y1="23" x2="16" y2="24.5" stroke="#334155" strokeWidth="1.2" />
          <line x1="7.5" y1="16" x2="9" y2="16" stroke="#334155" strokeWidth="1.2" />
          <line x1="23" y1="16" x2="24.5" y2="16" stroke="#334155" strokeWidth="1.2" />
          <line x1="16" y1="16" x2="16" y2="10" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="16" x2="21.5" y2="18.2" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16" cy="16" r="1.4" fill="#0f172a" />
        </svg>
      );

    case 'regional':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="11" fill="#2584d8" stroke="#173e63" strokeWidth="1" />
          <ellipse cx="16" cy="16" rx="5.2" ry="10.8" fill="none" stroke="#9ad4ff" strokeWidth="0.8" />
          <line x1="5.5" y1="16" x2="26.5" y2="16" stroke="#9ad4ff" strokeWidth="0.8" />
          <path d="M9.5 10 L16.5 8.5 L18.5 15.5 L12 19.5 Z" fill="#46b850" />
          <path d="M19.5 14.5 L24.5 13.5 L23.5 22 L18.5 21 Z" fill="#facc15" />
        </svg>
      );

    case 'add-remove':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="4,10 16,4 28,10 16,15.5" fill="#f3d8a8" stroke="#6b4e1e" strokeWidth="0.9" />
          <rect x="4" y="10" width="24" height="16" fill="#d9b277" stroke="#6b4e1e" strokeWidth="1" />
          <polygon points="4,10 16,15.5 16,26 4,26" fill="#e6c48c" />
          <circle cx="23" cy="22" r="5.5" fill="#16a34a" stroke="#14532d" strokeWidth="0.9" />
          <line x1="20.5" y1="22" x2="25.5" y2="22" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <line x1="23" y1="19.5" x2="23" y2="24.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'internet-options':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="11" fill="#1b78d6" stroke="#0c3c6b" strokeWidth="1" />
          <ellipse cx="16" cy="16" rx="5" ry="10.8" fill="none" stroke="#9ad4ff" strokeWidth="0.9" />
          <line x1="5" y1="16" x2="27" y2="16" stroke="#9ad4ff" strokeWidth="0.9" />
          <ellipse cx="16" cy="16" rx="13" ry="4.8" transform="rotate(-22 16 16)" fill="none" stroke="#f6c11f" strokeWidth="2.1" />
        </svg>
      );

    case 'taskbar-props':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="4" width="26" height="24" rx="1" fill="#3a6ea5" stroke="#1e293b" strokeWidth="1" />
          <rect x="3" y="21" width="26" height="7" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="5" y="22.8" width="7.5" height="3.4" rx="0.4" fill="#16a34a" />
          <rect x="14" y="23.2" width="13" height="2.6" fill="#9ea6b5" />
        </svg>
      );

    case 'printer':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="8" y="3" width="16" height="11" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <rect x="3" y="11" width="26" height="13" rx="0.8" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="7" y="19" width="18" height="9" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <rect x="23" y="14" width="3.5" height="2" fill="#22c55e" />
        </svg>
      );

    case 'find':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="13" cy="13" r="8.2" fill="#d6efff" stroke="#234e78" strokeWidth="2" />
          <line x1="19" y1="19" x2="28" y2="28" stroke="#6b4226" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="10.2" cy="10.2" r="2.2" fill="#ffffff" opacity="0.85" />
        </svg>
      );

    case 'help':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="5" y="3" width="21" height="26" rx="1" fill="#fff7b8" stroke="#475569" strokeWidth="1" />
          <rect x="5" y="3" width="5" height="26" fill="#5b3d99" />
          <text x="12.5" y="21" fill="#1e40af" fontSize="16" fontWeight="bold">?</text>
        </svg>
      );

    case 'run':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="3" y="6" width="26" height="20" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="5" y="8" width="22" height="4" fill="#0f3e8c" />
          <rect x="6" y="15" width="14" height="4.5" fill="#fff" stroke="#64748b" strokeWidth="0.8" />
          <rect x="22" y="15" width="4.5" height="4.5" fill="#1e7b8c" />
        </svg>
      );

    case 'logoff':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="11" cy="16" r="6" fill="#f5b800" stroke="#6e5000" strokeWidth="1" />
          <circle cx="9" cy="16" r="2" fill="#e2e8f0" />
          <rect x="17" y="14" width="12" height="4" fill="#f5b800" stroke="#6e5000" strokeWidth="0.9" />
          <rect x="24" y="18" width="3" height="4" fill="#f5b800" stroke="#6e5000" strokeWidth="0.9" />
        </svg>
      );

    case 'shutdown':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="4" width="24" height="18" rx="1" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="14" fill="#0f3e8c" />
          <rect x="13" y="22" width="6" height="4" fill="#94a3b8" />
          <rect x="8" y="26" width="16" height="3" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <circle cx="16" cy="13" r="4.2" fill="none" stroke="#ff6b6b" strokeWidth="2.1" />
          <line x1="16" y1="8" x2="16" y2="13" stroke="#ff6b6b" strokeWidth="2.1" />
        </svg>
      );

    case 'system':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <rect x="4" y="4" width="24" height="17" rx="0.8" fill="#d4d7dd" stroke="#2c3545" strokeWidth="1" />
          <rect x="6" y="6" width="20" height="13" fill="#1464a8" />
          <rect x="9" y="9" width="14" height="7" fill="#fdfeff" />
          <rect x="12" y="21" width="8" height="6" fill="#94a3b8" />
        </svg>
      );

    case 'volume':
    case 'sounds':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="4,12 10,12 18,5 18,27 10,20 4,20" fill="#f5c542" stroke="#6b4e0d" strokeWidth="1" />
          <path d="M21 11 C24 14 24 18 21 21" fill="none" stroke="#1e5fa8" strokeWidth="2" strokeLinecap="round" />
          <path d="M24 8 C29 13 29 19 24 24" fill="none" stroke="#1e5fa8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'volume-mute':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="4,12 10,12 18,5 18,27 10,20 4,20" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <line x1="21" y1="11" x2="29" y2="21" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="29" y1="11" x2="21" y2="21" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'msg-error':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="13" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
          <circle cx="13" cy="10" r="4" fill="#fca5a5" opacity="0.35" />
          <line x1="10.5" y1="10.5" x2="21.5" y2="21.5" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="21.5" y1="10.5" x2="10.5" y2="21.5" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'msg-warning':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="16,3 30,27 2,27" fill="#facc15" stroke="#713f12" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="14.4" y="10.5" width="3.2" height="9.5" rx="1" fill="#1e293b" />
          <circle cx="16" cy="23.2" r="1.8" fill="#1e293b" />
        </svg>
      );

    case 'msg-info':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="13" fill="#e8f3ff" stroke="#1e40af" strokeWidth="1.5" />
          <circle cx="16" cy="9.2" r="2.1" fill="#1d4ed8" />
          <rect x="14" y="13.2" width="4" height="10.8" rx="1" fill="#1d4ed8" />
        </svg>
      );

    case 'msg-question':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="16" cy="16" r="13" fill="#e8f3ff" stroke="#1e40af" strokeWidth="1.5" />
          <text x="11" y="22.2" fill="#1d4ed8" fontSize="18" fontWeight="bold">?</text>
        </svg>
      );

    case 'users':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <circle cx="20.5" cy="12" r="4.2" fill="#f5c99f" stroke="#5c4028" strokeWidth="0.9" />
          <path d="M13 26 C13 20.5 28 20.5 28 26 Z" fill="#3a6ea5" stroke="#1e3a5f" strokeWidth="0.9" />
          <circle cx="12" cy="11.5" r="4.8" fill="#fbd7b2" stroke="#5c4028" strokeWidth="0.9" />
          <path d="M4 27.5 C4 20.5 20 20.5 20 27.5 Z" fill="#1d4d99" stroke="#0f2854" strokeWidth="1" />
        </svg>
      );

    case 'ai-robot':
      return (
        <svg {...props} shapeRendering="crispEdges">
          {/* Glowing Antenna */}
          <rect x="15" y="2" width="2" height="4" fill="#475569" />
          <rect x="14" y="1" width="4" height="3" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" />
          <rect x="15" y="1.5" width="1" height="1" fill="#e0f2fe" />
          {/* Side Pods */}
          <rect x="3" y="11" width="3" height="6" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.9" />
          <rect x="26" y="11" width="3" height="6" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.9" />
          <rect x="3.5" y="12" width="1" height="4" fill="#e2e8f0" />
          <rect x="27.5" y="12" width="1" height="4" fill="#64748b" />
          {/* Metallic Win2000 Head */}
          <rect x="6" y="6" width="20" height="14" fill="#d4dae4" stroke="#1e293b" strokeWidth="1" />
          <rect x="7" y="7" width="18" height="2" fill="#f1f5f9" />
          <rect x="7" y="18" width="18" height="1" fill="#94a3b8" />
          {/* Dark Blue CRT Visor */}
          <rect x="8" y="9" width="16" height="8" fill="#0f2f5c" stroke="#334155" strokeWidth="1" />
          {/* Pixel Aqua Eyes */}
          <rect x="10" y="11" width="4" height="3" fill="#38bdf8" />
          <rect x="11" y="11" width="2" height="1" fill="#e0f2fe" />
          <rect x="18" y="11" width="4" height="3" fill="#38bdf8" />
          <rect x="19" y="11" width="2" height="1" fill="#e0f2fe" />
          {/* Pixel Smile */}
          <rect x="12" y="15" width="8" height="1" fill="#4ade80" />
          <rect x="11" y="14" width="1" height="1" fill="#4ade80" />
          <rect x="20" y="14" width="1" height="1" fill="#4ade80" />
          {/* Neck */}
          <rect x="13" y="20" width="6" height="2" fill="#64748b" stroke="#1e293b" strokeWidth="0.8" />
          {/* Torso */}
          <rect x="7" y="22" width="18" height="8" fill="#c5cbd6" stroke="#1e293b" strokeWidth="1" />
          <rect x="8" y="23" width="16" height="1" fill="#f8fafc" />
          <rect x="10" y="24" width="12" height="4" fill="#145099" stroke="#0f172a" strokeWidth="0.8" />
          {/* Chest Status LEDs */}
          <rect x="11.5" y="25" width="2" height="2" fill="#facc15" />
          <rect x="15" y="25" width="2" height="2" fill="#4ade80" />
          <rect x="18.5" y="25" width="2" height="2" fill="#38bdf8" />
        </svg>
      );

    case 'file-unknown':
      return (
        <svg {...props} shapeRendering="geometricPrecision">
          <polygon points="5,3 21,3 26,8 26,29 5,29" fill="#fdfeff" stroke="#3b4c63" strokeWidth="1" />
          <polygon points="21,3 26,8 21,8" fill="#dce5f0" stroke="#3b4c63" strokeWidth="0.8" />
          <rect x="11" y="13" width="9" height="9" rx="1" fill="#1b78d6" />
          <rect x="13" y="15" width="5" height="5" fill="#facc15" />
        </svg>
      );

    default:
      return null;
  }
}
