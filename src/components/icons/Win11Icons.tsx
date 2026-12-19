import React from 'react';
import { IconName } from '../../types/os';

type SvgProps = React.SVGProps<SVGSVGElement>;

/**
 * Windows 11 Fluent 2.5D rounded SVG icon pack.
 * Soft rounded geometry, modern cerulean/cobalt gradients,
 * warm layered amber folders, frosted glass Recycle Bin, and
 * signature 4-square Windows 11 emblem.
 */
export function renderWin11Icon(name: IconName, props: SvgProps): React.ReactElement | null {
  const p = { ...props, viewBox: '0 0 32 32', shapeRendering: 'geometricPrecision' as const };

  switch (name) {
    case 'windows-flag':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_logo" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60cdff" />
              <stop offset="50%" stopColor="#0091f8" />
              <stop offset="100%" stopColor="#0067c0" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="11" height="11" rx="1.6" fill="url(#w11_logo)" />
          <rect x="17" y="4" width="11" height="11" rx="1.6" fill="url(#w11_logo)" />
          <rect x="4" y="17" width="11" height="11" rx="1.6" fill="url(#w11_logo)" />
          <rect x="17" y="17" width="11" height="11" rx="1.6" fill="url(#w11_logo)" />
        </svg>
      );

    case 'my-computer':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_scr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="50%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="4.5" width="27" height="18.5" rx="3" fill="#334155" />
          <rect x="4" y="6" width="24" height="15.5" rx="2" fill="url(#w11_scr)" />
          <circle cx="16" cy="14" r="5" fill="#93c5fd" opacity="0.45" />
          <circle cx="14" cy="13" r="3" fill="#e0f2fe" opacity="0.5" />
          <rect x="12.5" y="23" width="7" height="3" rx="0.5" fill="#64748b" />
          <rect x="9" y="26" width="14" height="2.4" rx="1.2" fill="#94a3b8" />
        </svg>
      );

    case 'my-documents':
    case 'documents':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_f1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffd970" />
              <stop offset="100%" stopColor="#e5a017" />
            </linearGradient>
            <linearGradient id="w11_f2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffe58f" />
              <stop offset="100%" stopColor="#f5be3b" />
            </linearGradient>
          </defs>
          <path d="M3 9 C3 7.3 4.3 6 6 6 H12.5 C13.5 6 14.3 6.5 14.8 7.3 L16 9 H26 C27.7 9 29 10.3 29 12 V24 C29 25.7 27.7 27 26 27 H6 C4.3 27 3 25.7 3 24 Z" fill="url(#w11_f1)" />
          <rect x="8.5" y="4.5" width="15" height="15" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.7" />
          <rect x="3" y="12.5" width="26" height="14.5" rx="2.5" fill="url(#w11_f2)" />
          <rect x="11" y="17" width="10" height="6" rx="1.5" fill="#0078d4" opacity="0.22" />
        </svg>
      );

    case 'folder':
    case 'programs':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_fb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f7c948" />
              <stop offset="100%" stopColor="#d99416" />
            </linearGradient>
            <linearGradient id="w11_ff" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffea99" />
              <stop offset="100%" stopColor="#f5be36" />
            </linearGradient>
          </defs>
          <path d="M3 9 C3 7.3 4.3 6 6 6 H12 C13 6 13.8 6.5 14.4 7.3 L15.8 9 H26 C27.7 9 29 10.3 29 12 V24 C29 25.7 27.7 27 26 27 H6 C4.3 27 3 25.7 3 24 Z" fill="url(#w11_fb)" />
          <rect x="3" y="11.5" width="26" height="15.5" rx="2.5" fill="url(#w11_ff)" />
          <line x1="5" y1="12.5" x2="27" y2="12.5" stroke="#fff7d6" strokeWidth="1" strokeLinecap="round" />
        </svg>
      );

    case 'folder-open':
      return (
        <svg {...p}>
          <path d="M3 8 C3 6.3 4.3 5 6 5 H12 L15 8 H26 C27.7 8 29 9.3 29 11 V24 C29 25.7 27.7 27 26 27 H6 C4.3 27 3 25.7 3 24 Z" fill="#e0a420" />
          <path d="M2 15.5 C2 14.1 3.1 13 4.5 13 H27.5 C28.9 13 30 14.1 30 15.5 L28 25 C27.8 26.2 26.7 27 25.5 27 H6.5 C5.3 27 4.2 26.2 4 25 Z" fill="#ffe17d" />
        </svg>
      );

    case 'recycle-bin-empty':
    case 'recycle-bin-full': {
      const full = name === 'recycle-bin-full';
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_bin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#dbeafe" />
              <stop offset="100%" stopColor="#93c5fd" />
            </linearGradient>
          </defs>
          {full && (
            <>
              <rect x="9" y="3.5" width="7" height="5" rx="1" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.7" />
              <rect x="16" y="4.5" width="6.5" height="4.5" rx="1" fill="#bfdbfe" stroke="#3b82f6" strokeWidth="0.6" />
            </>
          )}
          <rect x="6" y="7" width="20" height="3" rx="1.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.7" />
          <path d="M7.5 10 H24.5 L22.5 26 C22.3 27.6 21 28.5 19.4 28.5 H12.6 C11 28.5 9.7 27.6 9.5 26 Z" fill="url(#w11_bin)" stroke="#60a5fa" strokeWidth="0.8" />
          <path d="M16 14.5 L18.6 18.8 H13.4 Z" fill="none" stroke="#0284c7" strokeWidth="1.5" strokeLinejoin="round" />
          <line x1="13" y1="21.5" x2="19" y2="21.5" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    case 'explorer':
      return (
        <svg {...p}>
          <path d="M3 8.5 C3 6.8 4.3 5.5 6 5.5 H12.5 L15.5 8.5 H26 C27.7 8.5 29 9.8 29 11.5 V24 C29 25.7 27.7 27 26 27 H6 C4.3 27 3 25.7 3 24 Z" fill="#ffd859" />
          <rect x="3" y="18" width="26" height="4.5" rx="0.5" fill="#0078d4" />
          <rect x="7" y="18" width="18" height="8" rx="1.5" fill="#0067c0" />
          <rect x="11" y="21" width="10" height="2" rx="1" fill="#60cdff" />
        </svg>
      );

    case 'drive-c':
      return (
        <svg {...p}>
          <rect x="3" y="10" width="26" height="12" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
          <rect x="3" y="16" width="26" height="6" rx="2.5" fill="#cbd5e1" />
          <circle cx="24" cy="19" r="1.4" fill="#10b981" />
          <rect x="5" y="24" width="22" height="3.5" rx="1.75" fill="#e2e8f0" />
          <rect x="5" y="24" width="10" height="3.5" rx="1.75" fill="#0067c0" />
        </svg>
      );

    case 'ie':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_edge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="48%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="11.5" fill="url(#w11_edge)" />
          <circle cx="17.5" cy="17.5" r="5.5" fill="#ffffff" />
          <path d="M9.5 22 C11 17 15 14 21 15" fill="none" stroke="#1d4ed8" strokeWidth="2.4" strokeLinecap="round" opacity="0.25" />
        </svg>
      );

    case 'network':
      return (
        <svg {...p}>
          <circle cx="16" cy="14" r="9.5" fill="#eff6ff" stroke="#0067c0" strokeWidth="1.8" />
          <ellipse cx="16" cy="14" rx="4.2" ry="9.5" fill="none" stroke="#0067c0" strokeWidth="1.4" />
          <line x1="6.5" y1="14" x2="25.5" y2="14" stroke="#0067c0" strokeWidth="1.4" />
          <rect x="6" y="25.5" width="20" height="2.4" rx="1.2" fill="#94a3b8" />
          <rect x="13" y="24" width="6" height="4.8" rx="1.2" fill="#0067c0" />
        </svg>
      );

    case 'control-panel':
    case 'settings':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_gear" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60cdff" />
              <stop offset="100%" stopColor="#0067c0" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="10.2" fill="none" stroke="url(#w11_gear)" strokeWidth="4.2" strokeDasharray="4.2 2.9" strokeLinecap="round" />
          <circle cx="16" cy="16" r="7.2" fill="url(#w11_gear)" />
          <circle cx="16" cy="16" r="3.6" fill="#ffffff" />
        </svg>
      );

    case 'notepad':
      return (
        <svg {...p}>
          <rect x="5" y="4" width="22" height="24" rx="3" fill="#ffffff" stroke="#93c5fd" strokeWidth="1.1" />
          <rect x="5" y="4" width="22" height="6" rx="2.5" fill="#0ea5e9" />
          <line x1="9" y1="14" x2="23" y2="14" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="9" y1="18" x2="23" y2="18" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="9" y1="22" x2="18" y2="22" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'users':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="w11_usr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60cdff" />
              <stop offset="100%" stopColor="#0067c0" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="10.5" r="5.2" fill="url(#w11_usr)" />
          <path d="M6 27 C6 20.5 10.5 17 16 17 C21.5 17 26 20.5 26 27 C26 27.6 25.5 28 24.8 28 H7.2 C6.5 28 6 27.6 6 27 Z" fill="url(#w11_usr)" />
        </svg>
      );

    case 'display':
      return (
        <svg {...p}>
          <rect x="3" y="4.5" width="26" height="18.5" rx="3" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="0.9" />
          <circle cx="16" cy="13.5" r="5.5" fill="#1e3a8a" opacity="0.55" />
          <circle cx="14.5" cy="12.5" r="3" fill="#dbeafe" opacity="0.85" />
          <rect x="13" y="23" width="6" height="3" fill="#64748b" />
          <rect x="9" y="26" width="14" height="2.4" rx="1.2" fill="#64748b" />
        </svg>
      );

    default:
      return null;
  }
}
