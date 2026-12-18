import React from 'react';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export interface Card {
  id: string;
  suit: Suit;
  rank: number; // 1 = A, 11 = J, 12 = Q, 13 = K
  faceUp: boolean;
}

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

export const PlayingCard: React.FC<{
  card: Card;
  selected?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  width?: number;
  height?: number;
}> = ({
  card,
  selected,
  onClick,
  onDoubleClick,
  draggable,
  onDragStart,
  width = 66,
  height = 90,
}) => {
  if (!card.faceUp) {
    return (
      <div
        onClick={onClick}
        style={{ width, height }}
        className="border border-black bg-[#104e8b] p-[3px] select-none shrink-0 shadow-[1px_1px_0_rgba(0,0,0,0.35)]"
      >
        <div
          className="w-full h-full border border-white/80"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.22) 0 2px, transparent 2px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.22) 0 2px, transparent 2px 6px)',
          }}
        />
      </div>
    );
  }

  const isRed = SUIT_COLOR(card.suit) === 'red';
  const color = isRed ? '#cc0000' : '#000000';
  const rLabel = RANK_LABEL(card.rank);
  const sym = SUIT_SYMBOL[card.suit];

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={{ width, height, color }}
      className={`bg-white border select-none shrink-0 flex flex-col justify-between p-[3px] cursor-default shadow-[1px_1px_0_rgba(0,0,0,0.35)] ${
        selected ? 'border-2 border-[#ffff00] -translate-y-0.5' : 'border-black'
      }`}
    >
      <div className="flex items-center justify-between text-[12px] font-bold leading-none">
        <span>{rLabel}</span>
        <span>{sym}</span>
      </div>
      <div className="flex-1 flex items-center justify-center text-[24px] leading-none font-bold">
        {sym}
      </div>
      <div className="flex items-center justify-between text-[12px] font-bold leading-none rotate-180">
        <span>{rLabel}</span>
        <span>{sym}</span>
      </div>
    </div>
  );
};
