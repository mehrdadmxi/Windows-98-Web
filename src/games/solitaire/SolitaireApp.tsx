import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Card, PlayingCard, RANK_LABEL, SUIT_COLOR, SUIT_SYMBOL, SUITS, createDeck, shuffleDeck } from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { recordSolitaireWin } from '../../utils/userProfiles';

interface SolState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  score: number;
}

function initSolitaire(): SolState {
  const deck = shuffleDeck(createDeck(false));
  const tableau: Card[][] = [];
  let idx = 0;
  for (let col = 0; col < 7; col++) {
    const pile: Card[] = [];
    for (let i = 0; i <= col; i++) {
      pile.push({ ...deck[idx++], faceUp: i === col });
    }
    tableau.push(pile);
  }
  return { stock: deck.slice(idx), waste: [], foundations: [[], [], [], []], tableau, score: 0 };
}

function cloneState(s: SolState): SolState {
  return {
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: s.foundations.map((p) => p.map((c) => ({ ...c }))),
    tableau: s.tableau.map((p) => p.map((c) => ({ ...c }))),
    score: s.score,
  };
}

type Selection = { source: 'waste' } | { source: 'tableau'; col: number; idx: number };

const WinCascadeCanvas: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#008000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cards = Array.from({ length: 16 }, (_, i) => ({
      x: 80 + (i % 4) * 120,
      y: 30,
      vx: (Math.random() > 0.5 ? 1 : -1) * (2.5 + Math.random() * 2.5),
      vy: -2 - Math.random() * 3,
      suit: SUITS[i % 4],
      rank: 13 - Math.floor(i / 4),
    }));

    let raf = 0;
    const tick = () => {
      cards.forEach((c) => {
        c.vy += 0.35;
        c.x += c.vx;
        c.y += c.vy;
        if (c.y + 84 > canvas.height) {
          c.y = canvas.height - 84;
          c.vy = -Math.abs(c.vy) * 0.85;
        }
        if (c.x < 0 || c.x + 60 > canvas.width) c.vx *= -1;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.fillRect(c.x, c.y, 60, 84);
        ctx.strokeRect(c.x, c.y, 60, 84);
        ctx.fillStyle = SUIT_COLOR(c.suit) === 'red' ? '#cc0000' : '#000000';
        ctx.font = 'bold 14px Tahoma, sans-serif';
        ctx.fillText(`${RANK_LABEL(c.rank)}${SUIT_SYMBOL[c.suit]}`, c.x + 6, c.y + 18);
        ctx.font = 'bold 26px Tahoma, sans-serif';
        ctx.fillText(SUIT_SYMBOL[c.suit], c.x + 19, c.y + 52);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={660}
      height={420}
      onClick={onClick}
      className="w-full h-full block cursor-pointer"
      title="Click to start a new game"
    />
  );
};

export const SolitaireApp: React.FC<{ win: WindowInstance }> = () => {
  const [state, setState] = useState<SolState>(() => initSolitaire());
  const [history, setHistory] = useState<SolState[]>([]);
  const [sel, setSel] = useState<Selection | null>(null);
  const [drawThree, setDrawThree] = useState(false);
  const [time, setTime] = useState(0);
  const [won, setWon] = useState(false);

  useEffect(() => {
    if (won) return;
    const t = setInterval(() => setTime((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [won]);

  const commit = (next: SolState) => {
    setHistory((h) => [...h.slice(-30), state]);
    setState(next);
    setSel(null);
    if (next.foundations.every((f) => f.length === 13)) {
      setWon(true);
      recordSolitaireWin(next.score, time);
      soundEngine.play('card-win');
    }
  };

  const newGame = () => {
    setState(initSolitaire());
    setHistory([]);
    setSel(null);
    setTime(0);
    setWon(false);
  };

  const undo = () => {
    if (history.length === 0) return;
    setState(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSel(null);
  };

  const drawStock = () => {
    const next = cloneState(state);
    if (next.stock.length === 0) {
      if (next.waste.length === 0) return;
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
      next.waste = [];
    } else {
      const count = drawThree ? Math.min(3, next.stock.length) : 1;
      for (let i = 0; i < count; i++) {
        const c = next.stock.pop()!;
        next.waste.push({ ...c, faceUp: true });
      }
    }
    soundEngine.play('card-flip');
    commit(next);
  };

  const canMoveToFoundation = (card: Card, fi: number) => {
    const pile = state.foundations[fi];
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  };

  const canMoveToTableau = (card: Card, col: number) => {
    const pile = state.tableau[col];
    if (pile.length === 0) return card.rank === 13;
    const top = pile[pile.length - 1];
    return top.faceUp && SUIT_COLOR(top.suit) !== SUIT_COLOR(card.suit) && card.rank === top.rank - 1;
  };

  const applyMoveToFoundation = (src: Selection, fi: number) => {
    const next = cloneState(state);
    const card =
      src.source === 'waste'
        ? next.waste[next.waste.length - 1]
        : src.idx === next.tableau[src.col].length - 1
          ? next.tableau[src.col][src.idx]
          : undefined;
    if (!card || !canMoveToFoundation(card, fi)) { setSel(null); return; }
    if (src.source === 'waste') next.waste.pop();
    else {
      next.tableau[src.col].pop();
      const top = next.tableau[src.col][next.tableau[src.col].length - 1];
      if (top && !top.faceUp) { top.faceUp = true; next.score += 5; }
    }
    next.foundations[fi].push(card);
    next.score += 10;
    soundEngine.play('card-flip');
    commit(next);
  };

  const applyMoveToTableau = (src: Selection, destCol: number) => {
    const next = cloneState(state);
    if (src.source === 'waste') {
      const card = next.waste[next.waste.length - 1];
      if (!card || !canMoveToTableau(card, destCol)) { setSel(null); return; }
      next.waste.pop();
      next.tableau[destCol].push(card);
      next.score += 5;
      soundEngine.play('card-flip');
      commit(next);
    } else {
      if (src.col === destCol) { setSel(null); return; }
      const moving = next.tableau[src.col].slice(src.idx);
      if (moving.length === 0 || !canMoveToTableau(moving[0], destCol)) { setSel(null); return; }
      next.tableau[src.col] = next.tableau[src.col].slice(0, src.idx);
      const top = next.tableau[src.col][next.tableau[src.col].length - 1];
      if (top && !top.faceUp) { top.faceUp = true; next.score += 5; }
      next.tableau[destCol].push(...moving);
      soundEngine.play('card-flip');
      commit(next);
    }
  };

  const autoMoveToFoundation = (src: Selection) => {
    const card =
      src.source === 'waste'
        ? state.waste[state.waste.length - 1]
        : src.idx === state.tableau[src.col].length - 1
          ? state.tableau[src.col][src.idx]
          : undefined;
    if (!card) return;
    for (let fi = 0; fi < 4; fi++) {
      if (canMoveToFoundation(card, fi)) {
        applyMoveToFoundation(src, fi);
        return;
      }
    }
  };

  const onDragStart = (e: React.DragEvent, src: Selection) => {
    e.dataTransfer.setData('text/win98-sol', JSON.stringify(src));
    setSel(src);
  };

  const readDropSrc = (e: React.DragEvent): Selection | null => {
    try {
      const raw = e.dataTransfer.getData('text/win98-sol');
      if (raw) return JSON.parse(raw) as Selection;
    } catch {}
    return sel;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#008000] min-h-0 select-none">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'Deal New Game', onClick: newGame },
              { label: 'Undo', disabled: history.length === 0, onClick: undo },
              { separator: true },
              { label: 'Draw One', checked: !drawThree, onClick: () => setDrawThree(false) },
              { label: 'Draw Three', checked: drawThree, onClick: () => setDrawThree(true) },
            ],
          },
        ]}
      />

      {won ? (
        <div className="flex-1 relative min-h-0">
          <WinCascadeCanvas onClick={newGame} />
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#ffffe1] border border-black px-4 py-2 font-bold flex items-center gap-3 shadow-md">
            <span>You Won! Score: {state.score} · Time: {time}s</span>
            <button type="button" className="win98-btn px-3 py-0.5" onClick={newGame}>New Game</button>
          </div>
        </div>
      ) : (
        <div className="flex-1 p-3 overflow-auto">
          <div className="flex items-start justify-between gap-2 mb-5 min-w-[520px]">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={drawStock}
                className="w-[66px] h-[90px] border border-white/60 flex items-center justify-center text-white text-[22px] bg-[#006600]"
              >
                {state.stock.length > 0 ? (
                  <PlayingCard card={{ id: 'back', suit: 'spades', rank: 1, faceUp: false }} />
                ) : (
                  '↺'
                )}
              </button>
              <div className="w-[66px] h-[90px] flex items-center justify-center">
                {state.waste.length > 0 && (
                  <PlayingCard
                    card={state.waste[state.waste.length - 1]}
                    selected={sel?.source === 'waste'}
                    draggable
                    onDragStart={(e) => onDragStart(e, { source: 'waste' })}
                    onClick={() => setSel(sel?.source === 'waste' ? null : { source: 'waste' })}
                    onDoubleClick={() => autoMoveToFoundation({ source: 'waste' })}
                  />
                )}
              </div>
            </div>

            <div className="flex gap-2">
              {state.foundations.map((pile, fi) => (
                <div
                  key={fi}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const src = readDropSrc(e);
                    if (src) applyMoveToFoundation(src, fi);
                  }}
                  onClick={() => sel && applyMoveToFoundation(sel, fi)}
                  className="w-[66px] h-[90px] border border-white/60 bg-[#006600] flex items-center justify-center text-white/40 text-[26px]"
                >
                  {pile.length > 0 ? <PlayingCard card={pile[pile.length - 1]} /> : SUIT_SYMBOL[SUITS[fi]]}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 min-w-[520px] min-h-[260px]">
            {state.tableau.map((pile, col) => (
              <div
                key={col}
                className="relative min-h-[260px]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const src = readDropSrc(e);
                  if (src) applyMoveToTableau(src, col);
                }}
                onClick={() => { if (pile.length === 0 && sel) applyMoveToTableau(sel, col); }}
              >
                {pile.length === 0 && <div className="w-[66px] h-[90px] border border-white/40 bg-[#006600]" />}
                {pile.map((card, idx) => (
                  <div key={card.id} className="absolute left-0" style={{ top: idx * 22 }}>
                    <PlayingCard
                      card={card}
                      selected={sel?.source === 'tableau' && sel.col === col && idx >= sel.idx}
                      draggable={card.faceUp}
                      onDragStart={(e) => onDragStart(e, { source: 'tableau', col, idx })}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!card.faceUp) return;
                        if (sel) {
                          if (sel.source === 'tableau' && sel.col === col && sel.idx === idx) setSel(null);
                          else if (idx === pile.length - 1) applyMoveToTableau(sel, col);
                          else setSel({ source: 'tableau', col, idx });
                        } else {
                          setSel({ source: 'tableau', col, idx });
                        }
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (card.faceUp && idx === pile.length - 1) autoMoveToFoundation({ source: 'tableau', col, idx });
                      }}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[var(--win-face)] px-2 py-[2px] flex justify-between text-[11px] shrink-0">
        <span>Drag &amp; drop cards, click to move, or double-click for foundation.</span>
        <span className="tabular-nums font-bold">Score: {state.score} · Time: {time}s</span>
      </div>
    </div>
  );
};

export default SolitaireApp;
