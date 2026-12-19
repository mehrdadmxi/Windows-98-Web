import React, { useEffect, useState } from 'react';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export interface Card {
  id: string;
  suit: Suit;
  rank: number; // 1 = A, 11 = J, 12 = Q, 13 = K
  faceUp: boolean;
}

export type CardBackId = 'blue-weave' | 'red-weave' | 'castle' | 'beach' | 'robot' | 'roses';

export const CARD_BACKS: Array<{ id: CardBackId; label: string }> = [
  { id: 'blue-weave', label: 'Blue Weave' },
  { id: 'red-weave', label: 'Red Weave' },
  { id: 'castle', label: 'Castle' },
  { id: 'beach', label: 'Island' },
  { id: 'robot', label: 'Robot' },
  { id: 'roses', label: 'Roses' },
];

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_COLOR = (suit: Suit): 'red' | 'black' =>
  suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';

export const RANK_LABEL = (rank: number): string => {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
};

export function createDeck(faceUp = false): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function useContainerCardSize(
  ref: React.RefObject<HTMLElement | null>,
  columns: number,
  options?: { maxWidth?: number; minWidth?: number; gap?: number; paddingX?: number; ratio?: number }
): { width: number; height: number; gap: number } {
  const maxWidth = options?.maxWidth ?? 71;
  const minWidth = options?.minWidth ?? 40;
  const baseGap = options?.gap ?? 8;
  const paddingX = options?.paddingX ?? 16;
  const ratio = options?.ratio ?? 96 / 71;

  const [size, setSize] = useState<{ width: number; height: number; gap: number }>({
    width: maxWidth,
    height: Math.round(maxWidth * ratio),
    gap: baseGap,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const compute = () => {
      const available = el.clientWidth;
      if (available <= 0) return;
      const gap = available < 480 ? 3 : available < 600 ? 5 : baseGap;
      const pad = available < 480 ? 8 : paddingX;
      const rawW = Math.floor((available - pad - gap * (columns - 1)) / columns);
      const width = Math.max(minWidth, Math.min(maxWidth, rawW));
      const height = Math.round(width * ratio);
      setSize((prev) =>
        prev.width === width && prev.height === height && prev.gap === gap
          ? prev
          : { width, height, gap }
      );
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, columns, maxWidth, minWidth, baseGap, paddingX, ratio]);

  return size;
}

/** Crisp SVG playing card suit glyphs matching the classic Windows 98 deck */
export const SuitGlyph: React.FC<{ suit: Suit; size?: number; color?: string; className?: string }> = ({
  suit,
  size = 12,
  color,
  className,
}) => {
  const fill = color ?? (SUIT_COLOR(suit) === 'red' ? '#d40000' : '#000000');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {suit === 'spades' && (
        <path
          fill={fill}
          d="M12 2C10 6 3 9.2 3 14.3C3 17.2 5.2 19 7.8 19C9.4 19 10.6 18.2 11.2 17.1C11 19 10.2 20.6 8.5 22H15.5C13.8 20.6 13 19 12.8 17.1C13.4 18.2 14.6 19 16.2 19C18.8 19 21 17.2 21 14.3C21 9.2 14 6 12 2Z"
        />
      )}
      {suit === 'hearts' && (
        <path
          fill={fill}
          d="M12 21.3C10.5 19.6 3 14 3 8.4C3 5.2 5.4 3 8.2 3C9.9 3 11.3 3.9 12 5.3C12.7 3.9 14.1 3 15.8 3C18.6 3 21 5.2 21 8.4C21 14 13.5 19.6 12 21.3Z"
        />
      )}
      {suit === 'diamonds' && (
        <path fill={fill} d="M12 2L20.5 12L12 22L3.5 12Z" />
      )}
      {suit === 'clubs' && (
        <path
          fill={fill}
          d="M12 2.5C9.5 2.5 7.7 4.4 7.7 6.8C7.7 8.1 8.3 9.3 9.2 10.1C8.5 9.8 7.8 9.6 7 9.6C4.4 9.6 2.5 11.4 2.5 13.9C2.5 16.3 4.4 18.1 7 18.1C8.9 18.1 10.5 17 11.2 15.4C11.1 17.8 10.2 19.9 8.4 21.5H15.6C13.8 19.9 12.9 17.8 12.8 15.4C13.5 17 15.1 18.1 17 18.1C19.6 18.1 21.5 16.3 21.5 13.9C21.5 11.4 19.6 9.6 17 9.6C16.2 9.6 15.5 9.8 14.8 10.1C15.7 9.3 16.3 8.1 16.3 6.8C16.3 4.4 14.5 2.5 12 2.5Z"
        />
      )}
    </svg>
  );
};

// Standard playing card pip coordinates in percentage [x, y, inverted?]
const PIP_LAYOUTS: Record<number, Array<[number, number, boolean?]>> = {
  2: [[50, 22], [50, 78, true]],
  3: [[50, 20], [50, 50], [50, 80, true]],
  4: [[28, 22], [72, 22], [28, 78, true], [72, 78, true]],
  5: [[28, 22], [72, 22], [50, 50], [28, 78, true], [72, 78, true]],
  6: [[28, 20], [72, 20], [28, 50], [72, 50], [28, 80, true], [72, 80, true]],
  7: [[28, 20], [72, 20], [50, 35], [28, 50], [72, 50], [28, 80, true], [72, 80, true]],
  8: [[28, 19], [72, 19], [50, 34], [28, 50], [72, 50], [50, 66, true], [28, 81, true], [72, 81, true]],
  9: [
    [28, 18], [72, 18],
    [28, 39], [72, 39],
    [50, 50],
    [28, 61, true], [72, 61, true],
    [28, 82, true], [72, 82, true],
  ],
  10: [
    [28, 18], [72, 18],
    [50, 29],
    [28, 39], [72, 39],
    [28, 61, true], [72, 61, true],
    [50, 71, true],
    [28, 82, true], [72, 82, true],
  ],
};

/** Retro SVG court figure artwork for J, Q, K cards */
const CourtArt: React.FC<{ suit: Suit; rank: 11 | 12 | 13 }> = ({ suit, rank }) => {
  const isRed = SUIT_COLOR(suit) === 'red';
  const primary = isRed ? '#c81d1d' : '#1b3668';
  const accent = isRed ? '#e5b822' : '#d6a422';
  const robe = isRed ? '#b31212' : '#1e4280';

  return (
    <svg viewBox="0 0 46 68" className="w-full h-full block" aria-hidden="true">
      <rect x="0.5" y="0.5" width="45" height="67" fill="#fdfdf6" stroke="#c8a84a" strokeWidth="1" />
      <rect x="2" y="2" width="42" height="64" fill="none" stroke={primary} strokeWidth="0.6" strokeDasharray="2 1" opacity="0.5" />

      {/* Top half character */}
      <g transform="translate(23, 21)">
        {/* Hair/shoulders */}
        <path d="M-14 14 L-12 2 Q0 -4 12 2 L14 14 Z" fill={robe} stroke="#000" strokeWidth="0.8" />
        {/* Gold sash */}
        <path d="M-8 14 L2 2 L6 2 L-4 14 Z" fill={accent} stroke="#000" strokeWidth="0.5" />
        {/* Face */}
        <ellipse cx="0" cy="-3" rx="6" ry="7" fill="#f7d7b8" stroke="#000" strokeWidth="0.8" />
        {/* Eyes & mustache/smile */}
        <circle cx="-2.2" cy="-4.5" r="0.8" fill="#000" />
        <circle cx="2.2" cy="-4.5" r="0.8" fill="#000" />
        {rank === 13 && <path d="M-3 0 Q0 -2 3 0 Q0 2.5 -3 0 Z" fill={isRed ? '#a85a12' : '#2a2a2a'} />}
        {rank === 12 && <path d="M-2 0.8 Q0 2 2 0.8" stroke="#a02020" strokeWidth="0.8" fill="none" />}
        {rank === 11 && <path d="M-2 0.5 L2 0.5" stroke="#000" strokeWidth="0.7" />}
        {/* Headwear */}
        {rank === 13 && (
          <path d="M-7 -8 L-8 -15 L-3 -11 L0 -17 L3 -11 L8 -15 L7 -8 Z" fill={accent} stroke="#000" strokeWidth="0.8" />
        )}
        {rank === 12 && (
          <path d="M-7 -7 L-6 -13 L-2 -10 L0 -15 L2 -10 L6 -13 L7 -7 Z" fill={accent} stroke="#000" strokeWidth="0.7" />
        )}
        {rank === 11 && (
          <>
            <path d="M-8 -7 Q0 -14 8 -7 L7 -9 Q0 -16 -7 -9 Z" fill={primary} stroke="#000" strokeWidth="0.8" />
            <circle cx="7" cy="-12" r="2" fill={accent} stroke="#000" strokeWidth="0.6" />
          </>
        )}
        {/* Weapon / Flower */}
        {rank === 13 && <path d="M13 13 L15 -14 M12 -8 L18 -8" stroke="#334" strokeWidth="1.4" />}
        {rank === 12 && <circle cx="14" cy="-3" r="3" fill={isRed ? '#ff4466' : '#f0b800'} stroke="#000" strokeWidth="0.6" />}
        {rank === 11 && <path d="M-13 13 L-13 -12 L-10 -9 L-16 -9 Z" fill="#888" stroke="#000" strokeWidth="0.6" />}
      </g>

      {/* Center divider */}
      <line x1="3" y1="34" x2="43" y2="34" stroke={accent} strokeWidth="1" />
      <text x="6" y="32" fontSize="6" fontWeight="bold" fill={primary}>{SUIT_SYMBOL[suit]}</text>
      <text x="35" y="41" fontSize="6" fontWeight="bold" fill={primary}>{SUIT_SYMBOL[suit]}</text>

      {/* Mirrored bottom half character */}
      <g transform="translate(23, 47) rotate(180)">
        <path d="M-14 14 L-12 2 Q0 -4 12 2 L14 14 Z" fill={robe} stroke="#000" strokeWidth="0.8" />
        <path d="M-8 14 L2 2 L6 2 L-4 14 Z" fill={accent} stroke="#000" strokeWidth="0.5" />
        <ellipse cx="0" cy="-3" rx="6" ry="7" fill="#f7d7b8" stroke="#000" strokeWidth="0.8" />
        <circle cx="-2.2" cy="-4.5" r="0.8" fill="#000" />
        <circle cx="2.2" cy="-4.5" r="0.8" fill="#000" />
        {rank === 13 && <path d="M-3 0 Q0 -2 3 0 Q0 2.5 -3 0 Z" fill={isRed ? '#a85a12' : '#2a2a2a'} />}
        {rank === 12 && <path d="M-2 0.8 Q0 2 2 0.8" stroke="#a02020" strokeWidth="0.8" fill="none" />}
        {rank === 11 && <path d="M-2 0.5 L2 0.5" stroke="#000" strokeWidth="0.7" />}
        {rank === 13 && (
          <path d="M-7 -8 L-8 -15 L-3 -11 L0 -17 L3 -11 L8 -15 L7 -8 Z" fill={accent} stroke="#000" strokeWidth="0.8" />
        )}
        {rank === 12 && (
          <path d="M-7 -7 L-6 -13 L-2 -10 L0 -15 L2 -10 L6 -13 L7 -7 Z" fill={accent} stroke="#000" strokeWidth="0.7" />
        )}
        {rank === 11 && (
          <>
            <path d="M-8 -7 Q0 -14 8 -7 L7 -9 Q0 -16 -7 -9 Z" fill={primary} stroke="#000" strokeWidth="0.8" />
            <circle cx="7" cy="-12" r="2" fill={accent} stroke="#000" strokeWidth="0.6" />
          </>
        )}
        {rank === 13 && <path d="M13 13 L15 -14 M12 -8 L18 -8" stroke="#334" strokeWidth="1.4" />}
        {rank === 12 && <circle cx="14" cy="-3" r="3" fill={isRed ? '#ff4466' : '#f0b800'} stroke="#000" strokeWidth="0.6" />}
        {rank === 11 && <path d="M-13 13 L-13 -12 L-10 -9 L-16 -9 Z" fill="#888" stroke="#000" strokeWidth="0.6" />}
      </g>
    </svg>
  );
};

export const CardBackArt: React.FC<{ backId?: CardBackId; width: number; height: number }> = ({
  backId = 'blue-weave',
  width,
  height,
}) => {
  const innerStyle: React.CSSProperties = (() => {
    switch (backId) {
      case 'red-weave':
        return {
          backgroundColor: '#a81212',
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,220,220,0.35) 0 1.5px, transparent 1.5px 6px), repeating-linear-gradient(-45deg, rgba(255,220,220,0.35) 0 1.5px, transparent 1.5px 6px)',
        };
      case 'castle':
        return {
          background: 'linear-gradient(180deg, #1b2858 0%, #2f4e94 60%, #1d4e2a 60%, #15381e 100%)',
        };
      case 'beach':
        return {
          background: 'linear-gradient(180deg, #5ac8fa 0%, #80deea 55%, #0077be 55%, #005b96 76%, #f0d080 76%, #e0b860 100%)',
        };
      case 'robot':
        return {
          background: 'linear-gradient(180deg, #2d3e50 0%, #1f2b38 100%)',
        };
      case 'roses':
        return {
          backgroundColor: '#1b5e20',
          backgroundImage:
            'radial-gradient(circle at 30% 25%, #e53935 0 4px, transparent 5px), radial-gradient(circle at 70% 70%, #e53935 0 4px, transparent 5px), radial-gradient(circle at 50% 50%, #ff8a80 0 3px, transparent 4px)',
        };
      default:
        return {
          backgroundColor: '#0f4c92',
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.28) 0 1.5px, transparent 1.5px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.28) 0 1.5px, transparent 1.5px 6px)',
        };
    }
  })();

  return (
    <div
      style={{ width, height }}
      className="rounded-[3px] border border-black bg-white p-[3px] select-none shrink-0 shadow-[1px_1px_0_rgba(0,0,0,0.4)]"
    >
      <div className="w-full h-full border border-[#000]/40 rounded-[1px] overflow-hidden relative flex items-center justify-center" style={innerStyle}>
        {backId === 'castle' && (
          <svg viewBox="0 0 40 56" className="w-full h-full" aria-hidden="true">
            <circle cx="30" cy="11" r="5" fill="#fff6b3" />
            <rect x="8" y="26" width="24" height="22" fill="#8892a8" stroke="#111" strokeWidth="1" />
            <rect x="6" y="18" width="8" height="30" fill="#707a90" stroke="#111" strokeWidth="1" />
            <rect x="26" y="18" width="8" height="30" fill="#707a90" stroke="#111" strokeWidth="1" />
            <polygon points="5,18 10,8 15,18" fill="#a82020" stroke="#111" strokeWidth="0.8" />
            <polygon points="25,18 30,8 35,18" fill="#a82020" stroke="#111" strokeWidth="0.8" />
            <polygon points="14,26 20,12 26,26" fill="#2040a0" stroke="#111" strokeWidth="0.8" />
            <path d="M16 48 L16 38 Q20 33 24 38 L24 48 Z" fill="#2a1a0e" />
          </svg>
        )}
        {backId === 'beach' && (
          <svg viewBox="0 0 40 56" className="w-full h-full" aria-hidden="true">
            <circle cx="12" cy="14" r="7" fill="#ffe033" />
            <path d="M22 44 Q24 28 20 18" stroke="#6b4423" strokeWidth="3" fill="none" />
            <path d="M20 18 Q10 15 6 22 M20 18 Q14 10 8 12 M20 18 Q30 14 34 22 M20 18 Q26 10 32 12" stroke="#1b8c2a" strokeWidth="2.5" fill="none" />
          </svg>
        )}
        {backId === 'robot' && (
          <svg viewBox="0 0 40 56" className="w-full h-full" aria-hidden="true">
            <line x1="20" y1="6" x2="20" y2="14" stroke="#9ab" strokeWidth="2" />
            <circle cx="20" cy="6" r="2.5" fill="#ff3344" />
            <rect x="10" y="14" width="20" height="14" rx="2" fill="#8899aa" stroke="#000" strokeWidth="1" />
            <rect x="13" y="18" width="4" height="4" fill="#00ffcc" />
            <rect x="23" y="18" width="4" height="4" fill="#00ffcc" />
            <rect x="14" y="24" width="12" height="2" fill="#111" />
            <rect x="8" y="30" width="24" height="18" rx="2" fill="#667788" stroke="#000" strokeWidth="1" />
            <rect x="13" y="34" width="14" height="8" fill="#1b2b3b" stroke="#00ffcc" strokeWidth="0.6" />
          </svg>
        )}
      </div>
    </div>
  );
};

export const PlayingCard: React.FC<{
  card: Card;
  selected?: boolean;
  backId?: CardBackId;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  width?: number;
  height?: number;
}> = ({
  card,
  selected,
  backId = 'blue-weave',
  onClick,
  onDoubleClick,
  onContextMenu,
  draggable,
  onDragStart,
  onDragEnd,
  width = 71,
  height = 96,
}) => {
  if (!card.faceUp) {
    return (
      <div onClick={onClick} onContextMenu={onContextMenu} className="shrink-0">
        <CardBackArt backId={backId} width={width} height={height} />
      </div>
    );
  }

  const isRed = SUIT_COLOR(card.suit) === 'red';
  const color = isRed ? '#d40000' : '#000000';
  const rLabel = RANK_LABEL(card.rank);
  const compact = width < 52;
  const cornerFont = compact ? 9 : width < 62 ? 10.5 : 12;
  const cornerSuit = compact ? 8 : width < 62 ? 9 : 11;
  const pipSize = compact ? 7 : width < 62 ? 9 : 11;
  const isCourt = card.rank >= 11;
  const isAce = card.rank === 1;
  const pips = PIP_LAYOUTS[card.rank];

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      style={{
        width,
        height,
        color,
        filter: selected ? 'invert(1)' : undefined,
      }}
      className="bg-white rounded-[3px] border border-black select-none shrink-0 relative overflow-hidden cursor-default shadow-[1px_1px_0_rgba(0,0,0,0.4)]"
    >
      {/* Top-left corner index */}
      <div
        className="absolute top-[2px] left-[2px] flex flex-col items-center leading-none font-bold pointer-events-none"
        style={{ fontFamily: 'Tahoma, Arial, sans-serif', fontSize: cornerFont }}
      >
        <span style={{ letterSpacing: card.rank === 10 ? '-0.09em' : undefined }}>{rLabel}</span>
        <SuitGlyph suit={card.suit} size={cornerSuit} color={color} />
      </div>

      {/* Bottom-right corner index (rotated) */}
      <div
        className="absolute bottom-[2px] right-[2px] flex flex-col items-center leading-none font-bold rotate-180 pointer-events-none"
        style={{ fontFamily: 'Tahoma, Arial, sans-serif', fontSize: cornerFont }}
      >
        <span style={{ letterSpacing: card.rank === 10 ? '-0.09em' : undefined }}>{rLabel}</span>
        <SuitGlyph suit={card.suit} size={cornerSuit} color={color} />
      </div>

      {/* Top-right tiny suit (great for overlapped fans on narrow screens) */}
      <div className="absolute top-[2px] right-[2px] pointer-events-none opacity-95">
        <SuitGlyph suit={card.suit} size={compact ? 7 : 9} color={color} />
      </div>

      {/* Card center artwork */}
      {isAce && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <SuitGlyph suit={card.suit} size={Math.round(width * 0.48)} color={color} />
        </div>
      )}

      {isCourt && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: compact ? 8 : 13,
            right: compact ? 8 : 13,
            top: compact ? 10 : 12,
            bottom: compact ? 10 : 12,
          }}
        >
          <CourtArt suit={card.suit} rank={card.rank as 11 | 12 | 13} />
        </div>
      )}

      {!isAce && !isCourt && pips && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: compact ? 6 : 11,
            right: compact ? 6 : 11,
            top: compact ? 5 : 6,
            bottom: compact ? 5 : 6,
          }}
        >
          {pips.map(([px, py, inv], i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${px}%`,
                top: `${py}%`,
                transform: `translate(-50%, -50%)${inv ? ' rotate(180deg)' : ''}`,
              }}
            >
              <SuitGlyph suit={card.suit} size={pipSize} color={color} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
