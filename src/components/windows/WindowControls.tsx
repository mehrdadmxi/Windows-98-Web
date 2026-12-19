import React from 'react';
import { useOSStore } from '../../state/useOSStore';

interface WindowControlsProps {
  minimizable: boolean;
  maximizable: boolean;
  isMaximized: boolean;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

export const WindowControls: React.FC<WindowControlsProps> = ({
  minimizable,
  maximizable,
  isMaximized,
  onMinimize,
  onMaximize,
  onClose,
}) => {
  const edition = useOSStore((s) => s.preferences.windowsEdition);

  if (edition === 'win10' || edition === 'win11') {
    const isWin11 = edition === 'win11';
    const btnBase = `w-[42px] sm:w-[46px] h-full flex items-center justify-center p-0 border-0 bg-transparent text-[#1a1a1a] transition-colors duration-100 hover:bg-black/10 active:bg-black/15 cursor-default`;
    const closeCls = `w-[42px] sm:w-[46px] h-full flex items-center justify-center p-0 border-0 bg-transparent text-[#1a1a1a] transition-colors duration-100 hover:bg-[#e81123] hover:text-white active:bg-[#c50f1f] active:text-white cursor-default ${
      isWin11 && !isMaximized ? 'rounded-tr-[7px]' : ''
    }`;
    return (
      <div className="flex items-stretch h-full shrink-0" onPointerDown={(e) => e.stopPropagation()}>
        {minimizable && (
          <button type="button" onClick={onMinimize} aria-label="Minimize" title="Minimize" className={btnBase}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1" />
            </svg>
          </button>
        )}
        {maximizable && (
          <button
            type="button"
            onClick={onMaximize}
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className={btnBase}
          >
            {isMaximized ? (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <rect x="2.5" y="1" width="6.5" height="6.5" rx={isWin11 ? 0.8 : 0} stroke="currentColor" strokeWidth="1" />
                <rect x="1" y="2.8" width="6.2" height="6.2" rx={isWin11 ? 0.8 : 0} fill="#ffffff" stroke="currentColor" strokeWidth="1" />
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <rect x="1" y="1" width="8" height="8" rx={isWin11 ? 1.2 : 0} stroke="currentColor" strokeWidth="1" />
              </svg>
            )}
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Close" title="Close" className={closeCls}>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <line x1="1" y1="1" x2="9" y2="9" stroke="currentColor" strokeWidth="1.1" />
            <line x1="9" y1="1" x2="1" y2="9" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        </button>
      </div>
    );
  }

  if (edition === 'win7') {
    const groupStyle: React.CSSProperties = {
      borderRadius: '0 0 4px 4px',
      border: '1px solid rgba(30, 58, 90, 0.55)',
      borderTop: 'none',
      overflow: 'hidden',
      boxShadow: '0 1px 0 rgba(255,255,255,0.55)',
      alignSelf: 'flex-start',
      marginTop: '-5px',
    };
    const glassBtn =
      'w-[26px] h-[19px] flex items-center justify-center p-0 border-0 text-white transition-all duration-120 cursor-default';
    return (
      <div className="flex items-stretch shrink-0" style={groupStyle} onPointerDown={(e) => e.stopPropagation()}>
        {minimizable && (
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Minimize"
            title="Minimize"
            className={`${glassBtn} hover:bg-[#3fa3f5]/80`}
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(160,200,235,0.22) 50%, rgba(70,120,170,0.32) 100%)',
              borderRight: '1px solid rgba(30,58,90,0.38)',
            }}
          >
            <svg width="8" height="8" viewBox="0 0 8 8">
              <rect x="1" y="5" width="6" height="2" fill="#ffffff" stroke="#1e3a5f" strokeWidth="0.4" />
            </svg>
          </button>
        )}
        {maximizable && (
          <button
            type="button"
            onClick={onMaximize}
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className={`${glassBtn} hover:bg-[#3fa3f5]/80`}
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(160,200,235,0.22) 50%, rgba(70,120,170,0.32) 100%)',
              borderRight: '1px solid rgba(30,58,90,0.38)',
            }}
          >
            <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
              <rect x="1" y="1" width="7" height="7" stroke="#1e3a5f" strokeWidth="2.1" />
              <rect x="1" y="1" width="7" height="7" stroke="#ffffff" strokeWidth="1" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
          className="w-[42px] h-[19px] flex items-center justify-center p-0 border-0 cursor-default hover:brightness-115 active:brightness-90 transition-all duration-120"
          style={{
            background: 'linear-gradient(180deg, #f3a195 0%, #d95240 48%, #ba2c1a 52%, #e0614f 100%)',
          }}
        >
          <svg width="10" height="9" viewBox="0 0 10 9" fill="none">
            <path d="M1.5 1 L8.5 8 M8.5 1 L1.5 8" stroke="#450a0a" strokeWidth="2.6" strokeLinecap="square" />
            <path d="M1.5 1 L8.5 8 M8.5 1 L1.5 8" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="square" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-[2px] shrink-0" onPointerDown={(e) => e.stopPropagation()}>
      {minimizable && (
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize"
          title="Minimize"
          className="win98-btn w-[16px] h-[14px] flex items-center justify-center p-0"
        >
          <svg width="8" height="8" viewBox="0 0 8 8" shapeRendering="crispEdges">
            <rect x="1" y="6" width="6" height="2" fill="#000" />
          </svg>
        </button>
      )}
      {maximizable && (
        <button
          type="button"
          onClick={onMaximize}
          aria-label={isMaximized ? 'Restore' : 'Maximize'}
          title={isMaximized ? 'Restore' : 'Maximize'}
          className="win98-btn w-[16px] h-[14px] flex items-center justify-center p-0"
        >
          {isMaximized ? (
            <svg width="9" height="9" viewBox="0 0 9 9" shapeRendering="crispEdges">
              <rect x="3" y="0" width="5" height="2" fill="#000" />
              <rect x="7" y="2" width="1" height="4" fill="#000" />
              <rect x="6" y="5" width="2" height="1" fill="#000" />
              <rect x="1" y="3" width="5" height="2" fill="#000" />
              <rect x="1" y="5" width="1" height="3" fill="#000" />
              <rect x="5" y="5" width="1" height="3" fill="#000" />
              <rect x="1" y="7" width="5" height="1" fill="#000" />
            </svg>
          ) : (
            <svg width="9" height="9" viewBox="0 0 9 9" shapeRendering="crispEdges">
              <rect x="0" y="0" width="9" height="2" fill="#000" />
              <rect x="0" y="2" width="1" height="7" fill="#000" />
              <rect x="8" y="2" width="1" height="7" fill="#000" />
              <rect x="0" y="8" width="9" height="1" fill="#000" />
            </svg>
          )}
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        title="Close"
        className="win98-btn w-[16px] h-[14px] flex items-center justify-center p-0 ml-[1px]"
      >
        <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges">
          <path d="M0 0 H2 V1 H3 V2 H5 V1 H6 V0 H8 V1 H7 V2 H6 V3 H5 V4 H6 V5 H7 V6 H8 V7 H6 V6 H5 V5 H3 V6 H2 V7 H0 V6 H1 V5 H2 V4 H3 V3 H2 V2 H1 V1 H0 Z" fill="#000" />
        </svg>
      </button>
    </div>
  );
};
