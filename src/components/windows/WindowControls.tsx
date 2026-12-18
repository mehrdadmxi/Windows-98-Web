import React from 'react';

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
