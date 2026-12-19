import React from 'react';
import { IconName } from '../../types/os';

type SvgProps = React.SVGProps<SVGSVGElement>;

/**
 * Windows 10 Fluent / Metro crisp flat SVG icon pack.
 * Clean geometric silhouettes, flat solid fills, sharp edges,
 * signature #0078d4 accent blue, and minimalist modern clarity.
 */
export function renderWin10Icon(name: IconName, props: SvgProps): React.ReactElement | null {
  const p = { ...props, viewBox: '0 0 32 32', shapeRendering: 'geometricPrecision' as const };

  switch (name) {
    case 'windows-flag':
      return (
        <svg {...p}>
          <polygon points="3,8.5 14,7 14,15.2 3,15.2" fill="#0078d4" />
          <polygon points="15.5,6.8 29,5 29,15.2 15.5,15.2" fill="#0078d4" />
          <polygon points="3,16.8 14,16.8 14,25 3,23.5" fill="#0078d4" />
          <polygon points="15.5,16.8 29,16.8 29,27 15.5,25.2" fill="#0078d4" />
        </svg>
      );

    case 'my-computer':
      return (
        <svg {...p}>
          <rect x="2" y="4" width="28" height="19" fill="#3b4252" />
          <rect x="4" y="6" width="24" height="15" fill="#0078d4" />
          <rect x="4" y="6" width="12" height="15" fill="#2899f5" opacity="0.55" />
          <rect x="13" y="23" width="6" height="3" fill="#6b7280" />
          <rect x="9" y="26" width="14" height="2" fill="#3b4252" />
        </svg>
      );

    case 'my-documents':
    case 'documents':
      return (
        <svg {...p}>
          <path d="M2 7 H12 L14.5 10 H30 V26 H2 Z" fill="#e5b832" />
          <rect x="9" y="4" width="14" height="16" fill="#ffffff" stroke="#0078d4" strokeWidth="1" />
          <line x1="12" y1="9" x2="20" y2="9" stroke="#0078d4" strokeWidth="1.2" />
          <line x1="12" y1="12.5" x2="20" y2="12.5" stroke="#9ca3af" strokeWidth="1" />
          <rect x="2" y="13" width="28" height="13" fill="#ffd966" />
          <rect x="2" y="13" width="28" height="1.5" fill="#fff3b8" />
        </svg>
      );

    case 'folder':
    case 'programs':
      return (
        <svg {...p}>
          <path d="M2 7 H12 L14.5 10 H30 V26 H2 Z" fill="#e2b128" />
          <rect x="2" y="11" width="28" height="15" fill="#ffd859" />
          <rect x="2" y="11" width="28" height="1.5" fill="#fff2b3" />
        </svg>
      );

    case 'folder-open':
      return (
        <svg {...p}>
          <path d="M2 6 H12 L14.5 9 H29 V25 H2 Z" fill="#d4a017" />
          <polygon points="2,13 31,13 28,26 2,26" fill="#ffdf70" />
        </svg>
      );

    case 'recycle-bin-empty':
    case 'recycle-bin-full': {
      const full = name === 'recycle-bin-full';
      return (
        <svg {...p}>
          {full && (
            <>
              <rect x="9" y="3" width="7" height="5" fill="#e5e7eb" stroke="#6b7280" strokeWidth="0.7" />
              <rect x="16" y="4" width="6" height="4" fill="#dbeafe" stroke="#0078d4" strokeWidth="0.7" />
            </>
          )}
          <rect x="6" y="7" width="20" height="2.5" fill="#6b7280" />
          <polygon points="7.5,9.5 24.5,9.5 22.5,28 9.5,28" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <line x1="12.5" y1="12" x2="13" y2="25.5" stroke="#64748b" strokeWidth="1" />
          <line x1="16" y1="12" x2="16" y2="25.5" stroke="#64748b" strokeWidth="1" />
          <line x1="19.5" y1="12" x2="19" y2="25.5" stroke="#64748b" strokeWidth="1" />
        </svg>
      );
    }

    case 'explorer':
      return (
        <svg {...p}>
          <path d="M2 6.5 H12.5 L15 9.5 H30 V25.5 H2 Z" fill="#ffd859" stroke="#d4a017" strokeWidth="0.6" />
          <rect x="2" y="18.5" width="28" height="4.5" fill="#0078d4" />
          <rect x="7" y="18.5" width="18" height="7" fill="#005a9e" />
        </svg>
      );

    case 'drive-c':
      return (
        <svg {...p}>
          <polygon points="4,13 9,8 23,8 28,13 28,22 4,22" fill="#e5e7eb" stroke="#6b7280" strokeWidth="0.8" />
          <rect x="4" y="17" width="24" height="5" fill="#9ca3af" />
          <rect x="23" y="18.5" width="3" height="2" fill="#10b981" />
          <rect x="4" y="24" width="24" height="3" fill="#e5e7eb" />
          <rect x="4" y="24" width="11" height="3" fill="#0078d4" />
        </svg>
      );

    case 'ie':
      return (
        <svg {...p}>
          <circle cx="16" cy="16" r="11" fill="#0078d4" />
          <path d="M9 17.5 C9 12.2 12.3 9 16.5 9 C20.5 9 23.2 11.8 23.2 15.8 H13.5 C13.6 18.2 15.2 19.6 17.6 19.6 C19.4 19.6 21 19 22.3 18 L23 21 C21.2 22.4 19.1 23 16.8 23 C12 23 9 20.8 9 17.5 Z" fill="#ffffff" />
          <path d="M13.5 13.8 H19.3 C19.2 12.2 18.1 11.3 16.6 11.3 C15 11.3 13.8 12.2 13.5 13.8 Z" fill="#0078d4" />
        </svg>
      );

    case 'network':
      return (
        <svg {...p}>
          <circle cx="16" cy="14" r="10" fill="none" stroke="#0078d4" strokeWidth="2" />
          <ellipse cx="16" cy="14" rx="4.5" ry="10" fill="none" stroke="#0078d4" strokeWidth="1.5" />
          <line x1="6" y1="14" x2="26" y2="14" stroke="#0078d4" strokeWidth="1.5" />
          <rect x="6" y="25.5" width="20" height="2" fill="#4b5563" />
          <rect x="14" y="24" width="4" height="5" fill="#0078d4" />
        </svg>
      );

    case 'control-panel':
    case 'settings':
      return (
        <svg {...p}>
          <circle cx="16" cy="16" r="10" fill="none" stroke="#0078d4" strokeWidth="4" strokeDasharray="3.5 2.7" />
          <circle cx="16" cy="16" r="7.5" fill="none" stroke="#0078d4" strokeWidth="3" />
          <circle cx="16" cy="16" r="3.5" fill="#ffffff" />
        </svg>
      );

    case 'notepad':
      return (
        <svg {...p}>
          <rect x="5" y="4" width="22" height="24" fill="#ffffff" stroke="#0078d4" strokeWidth="1.2" />
          <rect x="5" y="4" width="22" height="5" fill="#0078d4" />
          <line x1="9" y1="13" x2="23" y2="13" stroke="#64748b" strokeWidth="1.3" />
          <line x1="9" y1="17" x2="23" y2="17" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="9" y1="21" x2="18" y2="21" stroke="#94a3b8" strokeWidth="1.3" />
        </svg>
      );

    case 'users':
      return (
        <svg {...p}>
          <circle cx="16" cy="10" r="5" fill="#0078d4" />
          <path d="M6 27 C6 20.5 10.5 17 16 17 C21.5 17 26 20.5 26 27 Z" fill="#0078d4" />
        </svg>
      );

    case 'display':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="26" height="19" fill="#0078d4" stroke="#005a9e" strokeWidth="1" />
          <rect x="6" y="7" width="20" height="13" fill="#2899f5" />
          <rect x="13" y="23" width="6" height="3" fill="#4b5563" />
          <rect x="9" y="26" width="14" height="2" fill="#4b5563" />
        </svg>
      );

    default:
      return null;
  }
}
