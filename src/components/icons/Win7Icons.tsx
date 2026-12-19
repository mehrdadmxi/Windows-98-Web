import React from 'react';
import { IconName } from '../../types/os';

type SvgProps = React.SVGProps<SVGSVGElement>;

/**
 * Windows 7 Aero Glass SVG icon pack.
 * Features glossy 3D highlights, luminous sky-blue glass surfaces,
 * warm golden Aero folders, translucent crystal Recycle Bin, and
 * rich multi-tone gradients crafted from scratch.
 */
export function renderWin7Icon(name: IconName, props: SvgProps): React.ReactElement | null {
  const p = { ...props, viewBox: '0 0 32 32', shapeRendering: 'geometricPrecision' as const };

  switch (name) {
    case 'windows-flag':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_r" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ff9a73" />
              <stop offset="55%" stopColor="#e84018" />
              <stop offset="100%" stopColor="#b81e0a" />
            </linearGradient>
            <linearGradient id="w7_g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c5f26b" />
              <stop offset="55%" stopColor="#70b914" />
              <stop offset="100%" stopColor="#438700" />
            </linearGradient>
            <linearGradient id="w7_b" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#89dcff" />
              <stop offset="55%" stopColor="#1ca2eb" />
              <stop offset="100%" stopColor="#0a63b3" />
            </linearGradient>
            <linearGradient id="w7_y" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff387" />
              <stop offset="55%" stopColor="#fcc400" />
              <stop offset="100%" stopColor="#d98a00" />
            </linearGradient>
          </defs>
          <path d="M5 9.5 C8.5 7.5 12 7.5 15.2 9.2 L13.6 15.6 C10.4 14 7 14 3.6 15.8 Z" fill="url(#w7_r)" stroke="#ffffff" strokeWidth="0.4" />
          <path d="M16.5 9.6 C19.8 11.4 23.2 11.6 26.8 9.8 L25.2 16.2 C21.8 17.8 18.4 17.6 15 16 Z" fill="url(#w7_g)" stroke="#ffffff" strokeWidth="0.4" />
          <path d="M3.4 17 C6.8 15.2 10.2 15.2 13.4 16.8 L11.8 23.2 C8.6 21.6 5.2 21.6 1.8 23.4 Z" fill="url(#w7_b)" stroke="#ffffff" strokeWidth="0.4" />
          <path d="M14.8 17.2 C18.2 18.8 21.6 19 25 17.4 L23.4 23.8 C20 25.4 16.6 25.2 13.2 23.6 Z" fill="url(#w7_y)" stroke="#ffffff" strokeWidth="0.4" />
        </svg>
      );

    case 'my-computer':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_scr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#35a6f2" />
              <stop offset="50%" stopColor="#0f5ca8" />
              <stop offset="100%" stopColor="#0b3b75" />
            </linearGradient>
            <linearGradient id="w7_bez" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e8f0f8" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <rect x="3" y="4" width="26" height="19" rx="2" fill="url(#w7_bez)" stroke="#334155" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="14" rx="1" fill="url(#w7_scr)" />
          <path d="M5 6 H27 V11 C20 13 12 12 5 15 Z" fill="#ffffff" opacity="0.28" />
          <path d="M13 23 H19 L21 27 H11 Z" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
          <rect x="8" y="26.5" width="16" height="2.6" rx="1.2" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
        </svg>
      );

    case 'my-documents':
    case 'documents':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_fback" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffe89c" />
              <stop offset="100%" stopColor="#d99f26" />
            </linearGradient>
            <linearGradient id="w7_ffront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff2b8" />
              <stop offset="45%" stopColor="#ffd359" />
              <stop offset="100%" stopColor="#e0a426" />
            </linearGradient>
          </defs>
          <path d="M3 8 C3 6.9 3.9 6 5 6 H12.5 L15 9 H27 C28.1 9 29 9.9 29 11 V25 C29 26.1 28.1 27 27 27 H5 C3.9 27 3 26.1 3 25 Z" fill="url(#w7_fback)" stroke="#8c6218" strokeWidth="0.9" />
          <rect x="8" y="4" width="16" height="16" rx="1" fill="#ffffff" stroke="#64748b" strokeWidth="0.7" />
          <line x1="11" y1="8" x2="21" y2="8" stroke="#3b82f6" strokeWidth="1.2" />
          <line x1="11" y1="11.5" x2="21" y2="11.5" stroke="#94a3b8" strokeWidth="1" />
          <path d="M2 13 C2 12 2.8 11.2 3.8 11.2 H28.2 C29.2 11.2 30 12 30 13 L28.4 25.4 C28.2 26.4 27.4 27 26.4 27 H5.6 C4.6 27 3.8 26.4 3.6 25.4 Z" fill="url(#w7_ffront)" stroke="#9a6b15" strokeWidth="0.9" />
          <path d="M3.5 12.2 H28.5 L28 16 H4 Z" fill="#ffffff" opacity="0.35" />
        </svg>
      );

    case 'folder':
    case 'programs':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_fb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffe794" />
              <stop offset="100%" stopColor="#d4971c" />
            </linearGradient>
            <linearGradient id="w7_ff" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff4c4" />
              <stop offset="40%" stopColor="#ffda6b" />
              <stop offset="100%" stopColor="#e2a62b" />
            </linearGradient>
          </defs>
          <path d="M3 8 C3 6.9 3.9 6 5 6 H12 L14.5 9 H27 C28.1 9 29 9.9 29 11 V25 C29 26.1 28.1 27 27 27 H5 C3.9 27 3 26.1 3 25 Z" fill="url(#w7_fb)" stroke="#8c6218" strokeWidth="0.9" />
          <path d="M2.5 12.5 C2.5 11.5 3.3 10.7 4.3 10.7 H27.7 C28.7 10.7 29.5 11.5 29.5 12.5 L28.2 25.4 C28 26.3 27.3 27 26.4 27 H5.6 C4.7 27 4 26.3 3.8 25.4 Z" fill="url(#w7_ff)" stroke="#9a6b15" strokeWidth="0.9" />
          <path d="M3.5 11.7 H28.5 L28 15.5 H4 Z" fill="#ffffff" opacity="0.38" />
        </svg>
      );

    case 'folder-open':
      return (
        <svg {...p}>
          <path d="M3 7 C3 5.9 3.9 5 5 5 H12 L14.5 8 H26.5 C27.6 8 28.5 8.9 28.5 10 V25 H3 Z" fill="#d99f26" stroke="#8c6218" strokeWidth="0.9" />
          <path d="M2 14.5 L29.5 13 L26.5 26 C26.2 26.8 25.4 27 24.5 27 H5 C4 27 3.2 26.3 3 25.4 Z" fill="#ffe17d" stroke="#9a6b15" strokeWidth="0.9" />
          <line x1="4" y1="15.5" x2="27" y2="14.2" stroke="#fff9d6" strokeWidth="1.2" />
        </svg>
      );

    case 'recycle-bin-empty':
    case 'recycle-bin-full': {
      const full = name === 'recycle-bin-full';
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_bin" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(195,228,252,0.9)" />
              <stop offset="35%" stopColor="rgba(235,248,255,0.92)" />
              <stop offset="75%" stopColor="rgba(145,198,240,0.85)" />
              <stop offset="100%" stopColor="rgba(110,168,218,0.92)" />
            </linearGradient>
          </defs>
          {full && (
            <>
              <polygon points="8,7 14,2.5 19,6.5 14,10" fill="#ffffff" stroke="#64748b" strokeWidth="0.7" />
              <polygon points="15,6 22,3 24.5,8.5 17,10" fill="#fef3c7" stroke="#92400e" strokeWidth="0.6" />
              <polygon points="10.5,8.5 16,5 21,9 14,11" fill="#dbeafe" stroke="#2563eb" strokeWidth="0.6" />
            </>
          )}
          <ellipse cx="16" cy="8.5" rx="9.5" ry="2.8" fill="#dbeafe" stroke="#3b6e9c" strokeWidth="0.9" />
          <path d="M6.5 8.5 L9.5 26.5 C9.8 28.2 12.6 29.2 16 29.2 C19.4 29.2 22.2 28.2 22.5 26.5 L25.5 8.5 Z" fill="url(#w7_bin)" stroke="#3b6e9c" strokeWidth="0.9" />
          <ellipse cx="16" cy="8.5" rx="7.6" ry="1.6" fill="#7aaad4" opacity="0.65" />
          <path d="M16 14 L18.8 18.5 H13.2 Z" fill="none" stroke="#16a34a" strokeWidth="1.5" strokeLinejoin="round" />
          <line x1="13" y1="21" x2="19" y2="21" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    case 'explorer':
      return (
        <svg {...p}>
          <path d="M3 7.5 C3 6.4 3.9 5.5 5 5.5 H12.5 L15 8.5 H27 C28.1 8.5 29 9.4 29 10.5 V25 C29 26.1 28.1 27 27 27 H5 C3.9 27 3 26.1 3 25 Z" fill="#f5c344" stroke="#9a6b15" strokeWidth="0.9" />
          <rect x="3" y="18.5" width="26" height="4.5" fill="#1e88e5" opacity="0.92" />
          <rect x="8.5" y="13.5" width="15" height="12" rx="1.5" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" opacity="0.85" />
        </svg>
      );

    case 'drive-c':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_hd" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="60%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <path d="M5 10 L10 6 H22 L27 10 L29 19 C29 20.5 27.8 22 26 22 H6 C4.2 22 3 20.5 3 19 Z" fill="url(#w7_hd)" stroke="#475569" strokeWidth="0.9" />
          <rect x="5" y="16" width="22" height="5" rx="1" fill="#64748b" />
          <circle cx="23.5" cy="18.5" r="1.3" fill="#22c55e" />
          <rect x="8" y="23.5" width="16" height="3" rx="1" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
          <rect x="8.5" y="24" width="7" height="2" rx="0.5" fill="#0ea5e9" />
        </svg>
      );

    case 'ie':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_ie" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60d5ff" />
              <stop offset="50%" stopColor="#1282d8" />
              <stop offset="100%" stopColor="#094a8f" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="10.5" fill="none" stroke="url(#w7_ie)" strokeWidth="4.6" />
          <rect x="9.5" y="13.8" width="15" height="4.4" fill="url(#w7_ie)" />
          <ellipse cx="16" cy="16" rx="14" ry="5.5" transform="rotate(-28 16 16)" fill="none" stroke="#ffd54f" strokeWidth="2.4" />
        </svg>
      );

    case 'network':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_globe" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="55%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#075985" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="13.5" r="9.5" fill="url(#w7_globe)" stroke="#0c4a6e" strokeWidth="0.9" />
          <ellipse cx="16" cy="13.5" rx="4.5" ry="9.5" fill="none" stroke="#bae6fd" strokeWidth="0.8" />
          <line x1="6.5" y1="13.5" x2="25.5" y2="13.5" stroke="#bae6fd" strokeWidth="0.8" />
          <path d="M11 9.5 L15 8 L17 12 L13 15 Z" fill="#4ade80" />
          <path d="M18 14 L23 12.5 L23.5 17 L19 19 Z" fill="#4ade80" />
          <rect x="5" y="25" width="22" height="2.6" rx="1" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
          <rect x="13.5" y="23.5" width="5" height="5" rx="1" fill="#fbbf24" stroke="#92400e" strokeWidth="0.7" />
        </svg>
      );

    case 'control-panel':
    case 'settings':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="26" height="24" rx="3" fill="#e2effa" stroke="#3b6e9c" strokeWidth="1" />
          <rect x="6" y="8" width="20" height="4" rx="2" fill="#94a3b8" />
          <rect x="6" y="8" width="12" height="4" rx="2" fill="#0ea5e9" />
          <circle cx="18" cy="10" r="3.2" fill="#ffffff" stroke="#0369a1" strokeWidth="1" />
          <rect x="6" y="16" width="20" height="4" rx="2" fill="#94a3b8" />
          <rect x="6" y="16" width="7" height="4" rx="2" fill="#22c55e" />
          <circle cx="13" cy="18" r="3.2" fill="#ffffff" stroke="#15803d" strokeWidth="1" />
          <line x1="7" y1="24" x2="25" y2="24" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'notepad':
      return (
        <svg {...p}>
          <rect x="5" y="4" width="22" height="25" rx="2" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1" />
          <rect x="7" y="7" width="18" height="20" rx="1" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.7" />
          <line x1="10" y1="11" x2="22" y2="11" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="10" y1="15" x2="22" y2="15" stroke="#94a3b8" strokeWidth="1" />
          <line x1="10" y1="19" x2="19" y2="19" stroke="#94a3b8" strokeWidth="1" />
          <path d="M5 6 C5 4.9 5.9 4 7 4 H25 C26.1 4 27 4.9 27 6 V8 H5 Z" fill="#0284c7" />
        </svg>
      );

    case 'users':
      return (
        <svg {...p}>
          <circle cx="16" cy="10.5" r="5.5" fill="#fde68a" stroke="#b45309" strokeWidth="0.9" />
          <path d="M6 27 C6 20.5 10.5 17 16 17 C21.5 17 26 20.5 26 27 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="0.9" />
          <path d="M9 21 C12 23 20 23 23 21" fill="none" stroke="#e0f2fe" strokeWidth="1.2" />
        </svg>
      );

    case 'display':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w7_disp_scr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#89dcff" />
              <stop offset="55%" stopColor="#1ca2eb" />
              <stop offset="100%" stopColor="#0a63b3" />
            </linearGradient>
          </defs>
          <rect x="3" y="4" width="26" height="19" rx="2.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <rect x="5" y="6" width="22" height="15" rx="1" fill="url(#w7_disp_scr)" />
          <path d="M6 16 Q13 9 20 15 T27 12 V21 H5 Z" fill="#38bdf8" opacity="0.7" />
          <rect x="13" y="23" width="6" height="4" fill="#64748b" />
          <rect x="9" y="26.5" width="14" height="2.4" rx="1" fill="#94a3b8" stroke="#475569" strokeWidth="0.7" />
        </svg>
      );

    default:
      return null;
  }
}
