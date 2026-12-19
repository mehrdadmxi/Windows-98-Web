import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import {
  CARD_BACKS,
  Card,
  CardBackArt,
  CardBackId,
  PlayingCard,
  RANK_LABEL,
  SUITS,
  SUIT_COLOR,
  SUIT_SYMBOL,
  SuitGlyph,
  createDeck,
  shuffleDeck,
  useContainerCardSize,
} from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey, recordSolitaireWin } from '../../utils/userProfiles';
import { useOSStore } from '../../state/useOSStore';

type ScoringMode = 'standard' | 'vegas' | 'none';

interface SolState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  score: number;
  passes: number;
}

type Selection =
  | { source: 'waste' }
  | { source: 'foundation'; fi: number }
  | { source: 'tableau'; col: number; idx: number };

function initSolitaire(scoring: ScoringMode, vegasCarry = 0): SolState {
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
  return {
    stock: deck.slice(idx),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    score: scoring === 'vegas' ? vegasCarry - 52 : 0,
    passes: 0,
  };
}

function cloneState(s: SolState): SolState {
  return {
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: s.foundations.map((p) => p.map((c) => ({ ...c }))),
    tableau: s.tableau.map((p) => p.map((c) => ({ ...c }))),
    score: s.score,
    passes: s.passes,
  };
}

/** Authentic Windows 98 Solitaire bouncing card trail victory animation */
const WinCascadeCanvas: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#008000';
    ctx.fillRect(0, 0, w, h);

    // Queue all 52 cards descending from K -> A across the 4 foundation stacks
    const queue: Array<{ suit: typeof SUITS[number]; rank: number; x: number; y: number }> = [];
    for (let rank = 13; rank >= 1; rank--) {
      for (let fi = 0; fi < 4; fi++) {
        queue.push({
          suit: SUITS[fi],
          rank,
          x: w - 82 - (3 - fi) * 78,
          y: 16,
        });
      }
    }

    const active: Array<{
      suit: typeof SUITS[number];
      rank: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
    }> = [];

    let tickCount = 0;
    let raf = 0;

    const drawCard = (x: number, y: number, suit: typeof SUITS[number], rank: number) => {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, 66, 90);
      ctx.strokeRect(x, y, 66, 90);
      ctx.fillStyle = SUIT_COLOR(suit) === 'red' ? '#d40000' : '#000000';
      ctx.font = 'bold 12px Tahoma, sans-serif';
      const lbl = `${RANK_LABEL(rank)}${SUIT_SYMBOL[suit]}`;
      ctx.fillText(lbl, x + 5, y + 15);
      ctx.font = 'bold 28px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(SUIT_SYMBOL[suit], x + 33, y + 55);
      ctx.textAlign = 'start';
    };

    const tick = () => {
      tickCount++;
      if (queue.length > 0 && (active.length === 0 || tickCount % 14 === 0)) {
        const next = queue.shift()!;
        active.push({
          ...next,
          vx: (Math.random() > 0.3 ? -1 : 1) * (2.6 + Math.random() * 2.8),
          vy: -(2 + Math.random() * 4),
        });
      }

      for (let i = active.length - 1; i >= 0; i--) {
        const c = active[i];
        c.vy += 0.42;
        c.x += c.vx;
        c.y += c.vy;
        if (c.y + 90 > h) {
          c.y = h - 90;
          c.vy = -Math.abs(c.vy) * 0.82;
        }
        drawCard(c.x, c.y, c.suit, c.rank);
        if (c.x + 70 < 0 || c.x > w + 70) {
          active.splice(i, 1);
        }
      }

      if (queue.length > 0 || active.length > 0) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={680}
      height={440}
      onClick={onClick}
      className="w-full h-full block cursor-pointer"
      title="Click to deal a new game"
    />
  );
};

export const SolitaireApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const boardRef = useRef<HTMLDivElement>(null);
  const cardSize = useContainerCardSize(boardRef, 7, { maxWidth: 71, minWidth: 40, gap: 8, paddingX: 16 });

  const [backId, setBackId] = useState<CardBackId>(() => {
    const saved = localStorage.getItem(getProfileStorageKey('win98_card_back'));
    return (CARD_BACKS.some((b) => b.id === saved) ? saved : 'blue-weave') as CardBackId;
  });
  const [drawThree, setDrawThree] = useState(false);
  const [scoring, setScoring] = useState<ScoringMode>('standard');
  const [timed, setTimed] = useState(true);
  const [keepVegas, setKeepVegas] = useState(false);
  const [showStatus, setShowStatus] = useState(true);

  const [state, setState] = useState<SolState>(() => initSolitaire('standard'));
  const [history, setHistory] = useState<SolState[]>([]);
  const [sel, setSel] = useState<Selection | null>(null);
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0);
  const [won, setWon] = useState(false);
  const [bonus, setBonus] = useState(0);

  const [deckModal, setDeckModal] = useState(false);
  const [optionsModal, setOptionsModal] = useState(false);
  const [optDraft, setOptDraft] = useState({ drawThree: false, scoring: 'standard' as ScoringMode, timed: true, keepVegas: false, showStatus: true });

  const timeRef = useRef(0);
  timeRef.current = time;

  // Timer + authentic -2 every 10 seconds in Timed Standard mode
  useEffect(() => {
    if (!started || won) return;
    const t = setInterval(() => {
      setTime((s) => {
        const nextT = s + 1;
        if (timed && scoring === 'standard' && nextT % 10 === 0) {
          setState((st) => ({ ...st, score: Math.max(0, st.score - 2) }));
        }
        return nextT;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [started, won, timed, scoring]);

  const newGame = useCallback(
    (nextScoring: ScoringMode = scoring, carryVegas = keepVegas) => {
      const carry = nextScoring === 'vegas' && carryVegas ? state.score : 0;
      setState(initSolitaire(nextScoring, carry));
      setHistory([]);
      setSel(null);
      setStarted(false);
      setTime(0);
      setWon(false);
      setBonus(0);
    },
    [scoring, keepVegas, state.score]
  );

  // F2 new game shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (e.key === 'F2') {
        e.preventDefault();
        newGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win.id, newGame]);

  const commit = (next: SolState) => {
    if (!started) setStarted(true);
    setHistory((h) => [...h.slice(-40), cloneState(state)]);
    if (scoring === 'standard') {
      next.score = Math.max(0, next.score);
    }
    setState(next);
    setSel(null);
    if (next.foundations.every((f) => f.length === 13)) {
      const winBonus =
        scoring === 'standard' && timed && timeRef.current >= 30
          ? Math.round(700000 / timeRef.current)
          : 0;
      setBonus(winBonus);
      if (winBonus > 0) {
        next.score += winBonus;
        setState({ ...next });
      }
      setWon(true);
      recordSolitaireWin(next.score, timeRef.current);
      soundEngine.play('card-win');
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    setState(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSel(null);
  };

  const maxVegasPasses = drawThree ? 3 : 1;
  const vegasExhausted = scoring === 'vegas' && state.stock.length === 0 && state.passes >= maxVegasPasses;

  const drawStock = () => {
    const next = cloneState(state);
    if (next.stock.length === 0) {
      if (next.waste.length === 0 || vegasExhausted) return;
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
      next.waste = [];
      next.passes += 1;
      if (scoring === 'standard') {
        if (!drawThree && next.passes >= 1) next.score = Math.max(0, next.score - 100);
        if (drawThree && next.passes >= 4) next.score = Math.max(0, next.score - 20);
      }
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

  const canMoveToFoundation = (card: Card, fi: number, foundations = state.foundations) => {
    const pile = foundations[fi];
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  };

  const canMoveToTableau = (card: Card, col: number, tableau = state.tableau) => {
    const pile = tableau[col];
    if (pile.length === 0) return card.rank === 13;
    const top = pile[pile.length - 1];
    return top.faceUp && SUIT_COLOR(top.suit) !== SUIT_COLOR(card.suit) && card.rank === top.rank - 1;
  };

  const isValidRun = (cards: Card[]) => {
    for (let i = 0; i < cards.length - 1; i++) {
      if (
        !cards[i].faceUp ||
        !cards[i + 1].faceUp ||
        SUIT_COLOR(cards[i].suit) === SUIT_COLOR(cards[i + 1].suit) ||
        cards[i].rank !== cards[i + 1].rank + 1
      ) {
        return false;
      }
    }
    return true;
  };

  const applyMoveToFoundation = (src: Selection, fi: number) => {
    if (src.source === 'foundation') { setSel(null); return; }
    const next = cloneState(state);
    const card =
      src.source === 'waste'
        ? next.waste[next.waste.length - 1]
        : src.idx === next.tableau[src.col].length - 1
          ? next.tableau[src.col][src.idx]
          : undefined;
    if (!card || !canMoveToFoundation(card, fi, next.foundations)) {
      setSel(null);
      return;
    }
    if (src.source === 'waste') next.waste.pop();
    else {
      next.tableau[src.col].pop();
      const top = next.tableau[src.col][next.tableau[src.col].length - 1];
      if (top && !top.faceUp) {
        top.faceUp = true;
        if (scoring === 'standard') next.score += 5;
      }
    }
    next.foundations[fi].push(card);
    if (scoring === 'standard') next.score += 10;
    else if (scoring === 'vegas') next.score += 5;
    soundEngine.play('card-flip');
    commit(next);
  };

  const applyMoveToTableau = (src: Selection, destCol: number) => {
    const next = cloneState(state);
    if (src.source === 'waste') {
      const card = next.waste[next.waste.length - 1];
      if (!card || !canMoveToTableau(card, destCol, next.tableau)) { setSel(null); return; }
      next.waste.pop();
      next.tableau[destCol].push(card);
      if (scoring === 'standard') next.score += 5;
      soundEngine.play('card-flip');
      commit(next);
      return;
    }
    if (src.source === 'foundation') {
      const card = next.foundations[src.fi][next.foundations[src.fi].length - 1];
      if (!card || !canMoveToTableau(card, destCol, next.tableau)) { setSel(null); return; }
      next.foundations[src.fi].pop();
      next.tableau[destCol].push(card);
      if (scoring === 'standard') next.score = Math.max(0, next.score - 15);
      else if (scoring === 'vegas') next.score -= 5;
      soundEngine.play('card-flip');
      commit(next);
      return;
    }
    if (src.col === destCol) { setSel(null); return; }
    const moving = next.tableau[src.col].slice(src.idx);
    if (moving.length === 0 || !isValidRun(moving) || !canMoveToTableau(moving[0], destCol, next.tableau)) {
      setSel(null);
      return;
    }
    next.tableau[src.col] = next.tableau[src.col].slice(0, src.idx);
    const top = next.tableau[src.col][next.tableau[src.col].length - 1];
    if (top && !top.faceUp) {
      top.faceUp = true;
      if (scoring === 'standard') next.score += 5;
    }
    next.tableau[destCol].push(...moving);
    soundEngine.play('card-flip');
    commit(next);
  };

  const autoMoveToFoundation = (src: Selection) => {
    if (src.source === 'foundation') return false;
    const card =
      src.source === 'waste'
        ? state.waste[state.waste.length - 1]
        : src.idx === state.tableau[src.col].length - 1
          ? state.tableau[src.col][src.idx]
          : undefined;
    if (!card) return false;
    for (let fi = 0; fi < 4; fi++) {
      if (canMoveToFoundation(card, fi)) {
        applyMoveToFoundation(src, fi);
        return true;
      }
    }
    return false;
  };

  // Authentic Windows 98 right-click on background sends any ready card up
  const autoMoveAnyReady = () => {
    if (state.waste.length > 0 && autoMoveToFoundation({ source: 'waste' })) return;
    for (let col = 0; col < 7; col++) {
      const p = state.tableau[col];
      if (p.length > 0 && p[p.length - 1].faceUp) {
        if (autoMoveToFoundation({ source: 'tableau', col, idx: p.length - 1 })) return;
      }
    }
  };

  const canAutoFinish =
    !won &&
    state.stock.length === 0 &&
    state.waste.length === 0 &&
    state.tableau.every((p) => p.every((c) => c.faceUp));

  const runAutoFinish = () => {
    const next = cloneState(state);
    let moved = true;
    let total = 0;
    while (moved && total < 52) {
      moved = false;
      for (let col = 0; col < 7; col++) {
        const pile = next.tableau[col];
        if (pile.length === 0) continue;
        const c = pile[pile.length - 1];
        const fi = next.foundations.findIndex((_, idx) => canMoveToFoundation(c, idx, next.foundations));
        if (fi >= 0) {
          pile.pop();
          next.foundations[fi].push(c);
          if (scoring === 'standard') next.score += 10;
          else if (scoring === 'vegas') next.score += 5;
          total++;
          moved = true;
        }
      }
    }
    if (total > 0) {
      soundEngine.play('card-flip');
      commit(next);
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

  const faceDownStep = Math.max(6, Math.round(cardSize.height * 0.1));
  const faceUpStep = Math.max(15, Math.round(cardSize.height * 0.25));
  const wasteFanStep = drawThree ? Math.max(10, Math.round(cardSize.width * 0.22)) : 0;
  const visibleWaste = drawThree ? state.waste.slice(-3) : state.waste.slice(-1);

  return (
    <div
      className="flex-1 flex flex-col bg-[#008000] min-h-0 select-none relative"
      onContextMenu={(e) => {
        e.preventDefault();
        if (!won) autoMoveAnyReady();
      }}
    >
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'Deal', shortcut: 'F2', onClick: () => newGame() },
              { separator: true },
              { label: 'Undo', disabled: history.length === 0, onClick: undo },
              { label: 'Deck...', onClick: () => setDeckModal(true) },
              {
                label: 'Options...',
                onClick: () => {
                  setOptDraft({ drawThree, scoring, timed, keepVegas, showStatus });
                  setOptionsModal(true);
                },
              },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
        ]}
      />

      {won ? (
        <div className="flex-1 relative min-h-0">
          <WinCascadeCanvas onClick={() => newGame()} />
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#ffffe1] border border-black px-3 py-1.5 text-[11px] font-bold flex flex-wrap items-center justify-center gap-2 shadow-md">
            <span>
              You won! Score: {scoring === 'vegas' ? `$${state.score}` : state.score}
              {bonus > 0 ? ` (Bonus: +${bonus})` : ''} · Time: {time}s
            </span>
            <button type="button" className="win98-btn px-3 py-0.5" onClick={() => newGame()}>
              Deal Again
            </button>
          </div>
        </div>
      ) : (
        <div ref={boardRef} className="flex-1 overflow-y-auto overflow-x-hidden p-1.5 sm:p-2.5">
          {/* Top Row: Stock + Waste on left, 4 Foundations on right */}
          <div className="flex items-start justify-between mb-3 sm:mb-4" style={{ gap: cardSize.gap }}>
            <div className="flex items-start" style={{ gap: cardSize.gap }}>
              {/* Stock Pile */}
              <button
                type="button"
                onClick={drawStock}
                style={{ width: cardSize.width, height: cardSize.height }}
                className="rounded-[3px] border border-white/50 bg-[#006600] flex items-center justify-center shrink-0 p-0 cursor-pointer"
                title={state.stock.length > 0 ? 'Draw card(s)' : 'Recycle waste pile'}
              >
                {state.stock.length > 0 ? (
                  <CardBackArt backId={backId} width={cardSize.width} height={cardSize.height} />
                ) : vegasExhausted ? (
                  <span className="text-[#ff3333] font-bold leading-none" style={{ fontSize: Math.round(cardSize.width * 0.55) }}>
                    ✕
                  </span>
                ) : (
                  <div
                    className="rounded-full border-[5px] border-[#00e600]"
                    style={{ width: Math.round(cardSize.width * 0.54), height: Math.round(cardSize.width * 0.54) }}
                  />
                )}
              </button>

              {/* Waste Pile (supports authentic Draw Three fan) */}
              <div
                className="relative shrink-0"
                style={{ width: cardSize.width + wasteFanStep * 2, height: cardSize.height }}
              >
                {visibleWaste.map((card, i) => {
                  const isTop = i === visibleWaste.length - 1;
                  return (
                    <div
                      key={card.id}
                      className="absolute top-0"
                      style={{ left: i * wasteFanStep, zIndex: i }}
                    >
                      <PlayingCard
                        card={card}
                        width={cardSize.width}
                        height={cardSize.height}
                        backId={backId}
                        selected={isTop && sel?.source === 'waste'}
                        draggable={isTop}
                        onDragStart={isTop ? (e) => onDragStart(e, { source: 'waste' }) : undefined}
                        onClick={
                          isTop
                            ? (e) => {
                                e.stopPropagation();
                                setSel(sel?.source === 'waste' ? null : { source: 'waste' });
                              }
                            : undefined
                        }
                        onDoubleClick={
                          isTop
                            ? (e) => {
                                e.stopPropagation();
                                autoMoveToFoundation({ source: 'waste' });
                              }
                            : undefined
                        }
                        onContextMenu={
                          isTop
                            ? (e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                autoMoveToFoundation({ source: 'waste' });
                              }
                            : undefined
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4 Foundations */}
            <div className="flex items-start" style={{ gap: cardSize.gap }}>
              {state.foundations.map((pile, fi) => {
                const isSel = sel?.source === 'foundation' && sel.fi === fi;
                return (
                  <div
                    key={fi}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const src = readDropSrc(e);
                      if (src) applyMoveToFoundation(src, fi);
                    }}
                    onClick={() => {
                      if (sel && sel.source !== 'foundation') {
                        applyMoveToFoundation(sel, fi);
                      } else if (pile.length > 0) {
                        setSel(isSel ? null : { source: 'foundation', fi });
                      }
                    }}
                    style={{ width: cardSize.width, height: cardSize.height }}
                    className="rounded-[3px] border border-white/50 bg-[#006600] flex items-center justify-center shrink-0"
                  >
                    {pile.length > 0 ? (
                      <PlayingCard
                        card={pile[pile.length - 1]}
                        width={cardSize.width}
                        height={cardSize.height}
                        selected={isSel}
                        draggable
                        onDragStart={(e) => onDragStart(e, { source: 'foundation', fi })}
                      />
                    ) : (
                      <SuitGlyph suit={SUITS[fi]} size={Math.round(cardSize.width * 0.44)} color="rgba(255,255,255,0.28)" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {canAutoFinish && (
            <div className="mb-2 flex justify-center">
              <button type="button" onClick={runAutoFinish} className="win98-btn px-3 py-0.5 text-[11px] font-bold">
                Auto-Finish to Foundations
              </button>
            </div>
          )}

          {/* 7 Tableau Columns */}
          <div className="grid grid-cols-7" style={{ gap: cardSize.gap }}>
            {state.tableau.map((pile, col) => {
              let topOffset = 0;
              const offsets = pile.map((c, idx) => {
                const cur = topOffset;
                if (idx < pile.length - 1) {
                  topOffset += c.faceUp ? faceUpStep : faceDownStep;
                }
                return cur;
              });
              const colHeight = pile.length > 0 ? topOffset + cardSize.height + 16 : cardSize.height + 16;

              return (
                <div
                  key={col}
                  className="relative"
                  style={{ minHeight: Math.max(220, colHeight) }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const src = readDropSrc(e);
                    if (src) applyMoveToTableau(src, col);
                  }}
                  onClick={() => {
                    if (pile.length === 0 && sel) applyMoveToTableau(sel, col);
                  }}
                >
                  {pile.length === 0 && (
                    <div
                      style={{ width: cardSize.width, height: cardSize.height }}
                      className="rounded-[3px] border border-white/30 bg-[#006600]/60"
                    />
                  )}
                  {pile.map((card, idx) => (
                    <div key={card.id} className="absolute left-0" style={{ top: offsets[idx], zIndex: idx }}>
                      <PlayingCard
                        card={card}
                        width={cardSize.width}
                        height={cardSize.height}
                        backId={backId}
                        selected={sel?.source === 'tableau' && sel.col === col && idx >= sel.idx}
                        draggable={card.faceUp}
                        onDragStart={card.faceUp ? (e) => onDragStart(e, { source: 'tableau', col, idx }) : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!card.faceUp) {
                            if (idx === pile.length - 1) {
                              const next = cloneState(state);
                              next.tableau[col][idx].faceUp = true;
                              if (scoring === 'standard') next.score += 5;
                              soundEngine.play('card-flip');
                              commit(next);
                            }
                            return;
                          }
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
                          if (card.faceUp && idx === pile.length - 1) {
                            autoMoveToFoundation({ source: 'tableau', col, idx });
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (card.faceUp && idx === pile.length - 1) {
                            autoMoveToFoundation({ source: 'tableau', col, idx });
                          }
                        }}
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showStatus && (
        <div className="bg-[var(--win-face)] border-t border-[var(--win-highlight)] px-2 py-[2px] flex justify-between items-center text-[11px] shrink-0 gap-2">
          <span className="truncate text-[10px] sm:text-[11px]">
            {scoring === 'vegas' ? `Vegas (${drawThree ? 'Draw 3' : 'Draw 1'})` : drawThree ? 'Draw Three' : 'Draw One'} · Right-click or double-click sends to foundation
          </span>
          <span className="tabular-nums font-bold whitespace-nowrap">
            {scoring !== 'none' && (
              <>Score: {scoring === 'vegas' ? `$${state.score}` : state.score}</>
            )}
            {timed && <>{scoring !== 'none' ? ' · ' : ''}Time: {time}</>}
          </span>
        </div>
      )}

      {/* Deck Selection Dialog */}
      {deckModal && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 bg-[var(--win-face)] text-[11px] max-w-[340px] w-full">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Select Card Back</div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {CARD_BACKS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBackId(b.id)}
                  className={`p-1.5 flex flex-col items-center gap-1 bg-[var(--win-face)] ${
                    backId === b.id ? 'border-2 border-[#000080] bg-[#d8e4ff]' : 'border border-transparent hover:border-[#808080]'
                  }`}
                >
                  <CardBackArt backId={b.id} width={48} height={66} />
                  <span className="text-[10px]">{b.label}</span>
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                className="win98-btn px-4 py-0.5 font-bold"
                onClick={() => {
                  localStorage.setItem(getProfileStorageKey('win98_card_back'), backId);
                  setDeckModal(false);
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Options Dialog */}
      {optionsModal && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 bg-[var(--win-face)] text-[11px] w-[260px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Options</div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <fieldset className="border border-[#808080] p-1.5">
                <legend className="px-1">Draw</legend>
                <label className="flex items-center gap-1">
                  <input type="radio" checked={!optDraft.drawThree} onChange={() => setOptDraft({ ...optDraft, drawThree: false })} />
                  Draw one
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" checked={optDraft.drawThree} onChange={() => setOptDraft({ ...optDraft, drawThree: true })} />
                  Draw three
                </label>
              </fieldset>
              <fieldset className="border border-[#808080] p-1.5">
                <legend className="px-1">Scoring</legend>
                <label className="flex items-center gap-1">
                  <input type="radio" checked={optDraft.scoring === 'standard'} onChange={() => setOptDraft({ ...optDraft, scoring: 'standard' })} />
                  Standard
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" checked={optDraft.scoring === 'vegas'} onChange={() => setOptDraft({ ...optDraft, scoring: 'vegas' })} />
                  Vegas
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" checked={optDraft.scoring === 'none'} onChange={() => setOptDraft({ ...optDraft, scoring: 'none' })} />
                  None
                </label>
              </fieldset>
            </div>
            <div className="space-y-1 mb-3 px-0.5">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={optDraft.timed} onChange={(e) => setOptDraft({ ...optDraft, timed: e.target.checked })} />
                Timed game
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={optDraft.showStatus} onChange={(e) => setOptDraft({ ...optDraft, showStatus: e.target.checked })} />
                Status bar
              </label>
              <label className={`flex items-center gap-1.5 ${optDraft.scoring !== 'vegas' ? 'opacity-50' : ''}`}>
                <input
                  type="checkbox"
                  disabled={optDraft.scoring !== 'vegas'}
                  checked={optDraft.keepVegas}
                  onChange={(e) => setOptDraft({ ...optDraft, keepVegas: e.target.checked })}
                />
                Keep score (Vegas cumulative)
              </label>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                className="win98-btn px-3 py-0.5 font-bold"
                onClick={() => {
                  const needsRedeal = optDraft.drawThree !== drawThree || optDraft.scoring !== scoring;
                  setDrawThree(optDraft.drawThree);
                  setScoring(optDraft.scoring);
                  setTimed(optDraft.timed);
                  setKeepVegas(optDraft.keepVegas);
                  setShowStatus(optDraft.showStatus);
                  setOptionsModal(false);
                  if (needsRedeal) newGame(optDraft.scoring, optDraft.keepVegas);
                }}
              >
                OK
              </button>
              <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setOptionsModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SolitaireApp;
