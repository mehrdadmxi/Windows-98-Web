import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import {
  Card,
  PlayingCard,
  SUITS,
  SUIT_COLOR,
  Suit,
  SuitGlyph,
  useContainerCardSize,
} from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey, recordFreeCellWin } from '../../utils/userProfiles';
import { useOSStore } from '../../state/useOSStore';

interface FCState {
  free: Array<Card | null>;
  foundations: Card[][];
  tableau: Card[][];
}

interface FCStats {
  wins: number;
  losses: number;
  curStreak: number;
  bestStreak: number;
  bestMoves: number | null;
}

const FC_STATS_KEY = 'win98_freecell_stats_v2';

function loadFCStats(): FCStats {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(FC_STATS_KEY));
    if (raw) {
      const p = JSON.parse(raw) as Partial<FCStats>;
      return {
        wins: p.wins ?? 0,
        losses: p.losses ?? 0,
        curStreak: p.curStreak ?? 0,
        bestStreak: p.bestStreak ?? 0,
        bestMoves: p.bestMoves ?? null,
      };
    }
  } catch {}
  return { wins: 0, losses: 0, curStreak: 0, bestStreak: 0, bestMoves: null };
}

function saveFCStats(stats: FCStats) {
  try {
    localStorage.setItem(getProfileStorageKey(FC_STATS_KEY), JSON.stringify(stats));
  } catch {}
}

/** Authentic Microsoft FreeCell deal algorithm (matches Windows 98 deals #1-#32000) */
function microsoftDeal(gameNum: number): FCState {
  const suitsOrder: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
  const deck: Card[] = [];
  for (let rank = 1; rank <= 13; rank++) {
    for (const suit of suitsOrder) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: true });
    }
  }

  let seed = Math.max(1, Math.min(32000, Math.floor(gameNum) || 1));
  const msRand = () => {
    seed = (seed * 214013 + 2531011) & 0x7fffffff;
    return seed >>> 16;
  };

  const wLeft: Card[] = [];
  let remaining = 52;
  for (let i = 0; i < 52; i++) {
    const j = msRand() % remaining;
    wLeft.push(deck[j]);
    deck[j] = deck[remaining - 1];
    remaining--;
  }

  const tableau: Card[][] = Array.from({ length: 8 }, () => []);
  wLeft.forEach((c, i) => tableau[i % 8].push(c));
  return { free: [null, null, null, null], foundations: [[], [], [], []], tableau };
}

function cloneFC(s: FCState): FCState {
  return {
    free: s.free.map((c) => (c ? { ...c } : null)),
    foundations: s.foundations.map((p) => p.map((c) => ({ ...c }))),
    tableau: s.tableau.map((p) => p.map((c) => ({ ...c }))),
  };
}

function canGoFoundation(st: FCState, c: Card, fi: number): boolean {
  const p = st.foundations[fi];
  if (p.length === 0) return c.rank === 1;
  return p[p.length - 1].suit === c.suit && c.rank === p[p.length - 1].rank + 1;
}

/** Real Windows 98 rule: auto-move card if Ace/2 or both opposite-color (rank-1) cards are home */
function isSafeAutoMove(st: FCState, c: Card): boolean {
  if (c.rank <= 2) return true;
  const oppColor = SUIT_COLOR(c.suit) === 'red' ? 'black' : 'red';
  let minOppRank = 99;
  for (const suit of SUITS) {
    if (SUIT_COLOR(suit) !== oppColor) continue;
    const f = st.foundations.find((p) => p.length > 0 && p[0].suit === suit);
    const topRank = f ? f[f.length - 1].rank : 0;
    minOppRank = Math.min(minOppRank, topRank);
  }
  return minOppRank >= c.rank - 1;
}

function runSafeAutoMoves(st: FCState): number {
  let moved = 0;
  let changed = true;
  while (changed && moved < 52) {
    changed = false;
    for (let i = 0; i < 4; i++) {
      const c = st.free[i];
      if (!c || !isSafeAutoMove(st, c)) continue;
      const fi = st.foundations.findIndex((_, idx) => canGoFoundation(st, c, idx));
      if (fi >= 0) {
        st.free[i] = null;
        st.foundations[fi].push(c);
        moved++;
        changed = true;
      }
    }
    for (let col = 0; col < 8; col++) {
      const pile = st.tableau[col];
      if (pile.length === 0) continue;
      const c = pile[pile.length - 1];
      if (!isSafeAutoMove(st, c)) continue;
      const fi = st.foundations.findIndex((_, idx) => canGoFoundation(st, c, idx));
      if (fi >= 0) {
        pile.pop();
        st.foundations[fi].push(c);
        moved++;
        changed = true;
      }
    }
  }
  return moved;
}

/** Iconic little Windows 98 FreeCell King icon between Free Cells and Foundations */
const FreeCellKing: React.FC<{ look: 'left' | 'right' | 'win' }> = ({ look }) => (
  <svg width="28" height="28" viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true">
    {/* Crown */}
    <polygon points="8,10 9,3 13,7 16,2 19,7 23,3 24,10" fill="#ffd700" stroke="#000" strokeWidth="1.2" />
    {/* Hair */}
    <rect x="7" y="10" width="18" height="4" fill="#c08020" />
    {/* Face */}
    <rect x="8" y="11" width="16" height="11" fill="#f7d7b8" stroke="#000" strokeWidth="1.2" />
    {/* Eyes shift based on direction */}
    {look === 'left' && (
      <>
        <rect x="10" y="14" width="2" height="2" fill="#000" />
        <rect x="16" y="14" width="2" height="2" fill="#000" />
      </>
    )}
    {look === 'right' && (
      <>
        <rect x="14" y="14" width="2" height="2" fill="#000" />
        <rect x="20" y="14" width="2" height="2" fill="#000" />
      </>
    )}
    {look === 'win' && (
      <>
        <path d="M10 15 Q12 13 14 15" stroke="#000" strokeWidth="1.2" fill="none" />
        <path d="M18 15 Q20 13 22 15" stroke="#000" strokeWidth="1.2" fill="none" />
      </>
    )}
    {/* Mustache / smile */}
    {look === 'win' ? (
      <path d="M11 18 Q16 22 21 18" stroke="#000" strokeWidth="1.3" fill="none" />
    ) : (
      <rect x="12" y="18" width="8" height="1.5" fill="#905010" />
    )}
    {/* Collar & Robe */}
    <rect x="6" y="22" width="20" height="8" fill="#cc1111" stroke="#000" strokeWidth="1.2" />
    <rect x="13" y="22" width="6" height="8" fill="#ffd700" stroke="#000" strokeWidth="0.8" />
  </svg>
);

type FCSel = { type: 'free'; idx: number } | { type: 'col'; col: number; idx: number };

export const FreeCellApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const boardRef = useRef<HTMLDivElement>(null);
  const cardSize = useContainerCardSize(boardRef, 8, { maxWidth: 66, minWidth: 36, gap: 6, paddingX: 12 });

  const [gameNumber, setGameNumber] = useState(() => Math.floor(Math.random() * 32000) + 1);
  const [state, setState] = useState<FCState>(() => microsoftDeal(gameNumber));
  const [history, setHistory] = useState<FCState[]>([]);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<FCSel | null>(null);
  const [won, setWon] = useState(false);
  const [kingLook, setKingLook] = useState<'left' | 'right'>('left');
  const [autoSafe, setAutoSafe] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerVal, setPickerVal] = useState(String(gameNumber));
  const [statsOpen, setStatsOpen] = useState(false);
  const [stats, setStats] = useState<FCStats>(loadFCStats);

  const commit = (next: FCState, incMoves = 1) => {
    setHistory((h) => [...h.slice(-50), cloneFC(state)]);
    const autoMoved = autoSafe ? runSafeAutoMoves(next) : 0;
    const totalMoves = moves + incMoves + autoMoved;
    setState(next);
    setMoves(totalMoves);
    setSel(null);
    setStatusMsg(autoMoved > 0 ? `Auto-moved ${autoMoved} card${autoMoved > 1 ? 's' : ''} to foundation.` : '');

    if (next.foundations.every((f) => f.length === 13)) {
      setWon(true);
      recordFreeCellWin(totalMoves);
      const nextStats: FCStats = {
        wins: stats.wins + 1,
        losses: stats.losses,
        curStreak: stats.curStreak + 1,
        bestStreak: Math.max(stats.bestStreak, stats.curStreak + 1),
        bestMoves: stats.bestMoves === null ? totalMoves : Math.min(stats.bestMoves, totalMoves),
      };
      setStats(nextStats);
      saveFCStats(nextStats);
      soundEngine.play('card-win');
    }
  };

  const startGameNumber = useCallback(
    (num: number, countLoss = false) => {
      if (countLoss && !won && moves > 0) {
        const nextStats: FCStats = { ...stats, losses: stats.losses + 1, curStreak: 0 };
        setStats(nextStats);
        saveFCStats(nextStats);
      }
      const clean = Math.max(1, Math.min(32000, Math.floor(num) || 1));
      setGameNumber(clean);
      setPickerVal(String(clean));
      setState(microsoftDeal(clean));
      setHistory([]);
      setMoves(0);
      setSel(null);
      setWon(false);
      setPickerOpen(false);
      setStatusMsg('');
    },
    [won, moves, stats]
  );

  const newGame = useCallback(() => {
    startGameNumber(Math.floor(Math.random() * 32000) + 1, true);
  }, [startGameNumber]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    setState(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
    setSel(null);
    setStatusMsg('');
  }, [history]);

  // Classic keyboard shortcuts: F2, F3, F4, F10
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (e.key === 'F2') {
        e.preventDefault();
        newGame();
      } else if (e.key === 'F3') {
        e.preventDefault();
        setPickerVal(String(gameNumber));
        setPickerOpen(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        setStatsOpen(true);
      } else if (e.key === 'F10') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win.id, newGame, gameNumber, undo]);

  const isValidStack = (cards: Card[]) => {
    for (let i = 0; i < cards.length - 1; i++) {
      if (SUIT_COLOR(cards[i].suit) === SUIT_COLOR(cards[i + 1].suit) || cards[i].rank !== cards[i + 1].rank + 1) {
        return false;
      }
    }
    return true;
  };

  const canGoCol = (c: Card, col: number, tab = state.tableau) => {
    const p = tab[col];
    if (p.length === 0) return true;
    const top = p[p.length - 1];
    return SUIT_COLOR(top.suit) !== SUIT_COLOR(c.suit) && c.rank === top.rank - 1;
  };

  const moveToFree = (src: FCSel, fi: number) => {
    if (state.free[fi] !== null) return;
    const next = cloneFC(state);
    if (src.type === 'free') {
      if (src.idx === fi) { setSel(null); return; }
      next.free[fi] = next.free[src.idx];
      next.free[src.idx] = null;
    } else {
      if (src.idx !== next.tableau[src.col].length - 1) {
        setStatusMsg('Only the top card can move to a free cell.');
        setSel(null);
        return;
      }
      next.free[fi] = next.tableau[src.col].pop()!;
    }
    soundEngine.play('card-flip');
    commit(next);
  };

  const moveToFoundation = (src: FCSel, fi: number) => {
    const next = cloneFC(state);
    const card =
      src.type === 'free'
        ? next.free[src.idx]
        : src.idx === next.tableau[src.col].length - 1
          ? next.tableau[src.col][src.idx]
          : null;
    if (!card || !canGoFoundation(next, card, fi)) { setSel(null); return; }
    if (src.type === 'free') next.free[src.idx] = null;
    else next.tableau[src.col].pop();
    next.foundations[fi].push(card);
    soundEngine.play('card-flip');
    commit(next);
  };

  const autoFoundationOrFree = (s: FCSel) => {
    const next = cloneFC(state);
    const card =
      s.type === 'free'
        ? next.free[s.idx]
        : s.idx === next.tableau[s.col].length - 1
          ? next.tableau[s.col][s.idx]
          : null;
    if (!card) return;
    for (let fi = 0; fi < 4; fi++) {
      if (canGoFoundation(next, card, fi)) {
        if (s.type === 'free') next.free[s.idx] = null;
        else next.tableau[s.col].pop();
        next.foundations[fi].push(card);
        soundEngine.play('card-flip');
        commit(next);
        return;
      }
    }
    if (s.type === 'col') {
      const openFree = next.free.findIndex((f) => f === null);
      if (openFree >= 0) {
        next.free[openFree] = next.tableau[s.col].pop()!;
        soundEngine.play('card-flip');
        commit(next);
      }
    }
  };

  const moveToCol = (src: FCSel, destCol: number) => {
    const next = cloneFC(state);
    if (src.type === 'free') {
      const c = next.free[src.idx];
      if (!c || !canGoCol(c, destCol, next.tableau)) { setSel(null); return; }
      next.free[src.idx] = null;
      next.tableau[destCol].push(c);
      soundEngine.play('card-flip');
      commit(next);
      return;
    }
    if (src.col === destCol) { setSel(null); return; }
    const moving = next.tableau[src.col].slice(src.idx);
    if (!isValidStack(moving) || !canGoCol(moving[0], destCol, next.tableau)) {
      setStatusMsg('That move is not allowed.');
      setSel(null);
      return;
    }
    const emptyFree = next.free.filter((f) => f === null).length;
    const emptyCols = next.tableau.filter((p, idx) => p.length === 0 && idx !== destCol).length;
    const maxMove = (emptyFree + 1) * Math.pow(2, emptyCols);
    if (moving.length > maxMove) {
      soundEngine.play('warning');
      setStatusMsg(`That move requires moving ${moving.length} cards. You only have enough free space to move ${maxMove}.`);
      setSel(null);
      return;
    }
    next.tableau[src.col] = next.tableau[src.col].slice(0, src.idx);
    next.tableau[destCol].push(...moving);
    soundEngine.play('card-flip');
    commit(next);
  };

  const runAutoFinishAll = () => {
    const next = cloneFC(state);
    let movedAny = true;
    let total = 0;
    while (movedAny && total < 52) {
      movedAny = false;
      for (let i = 0; i < 4; i++) {
        const c = next.free[i];
        if (!c) continue;
        const fi = next.foundations.findIndex((_, idx) => canGoFoundation(next, c, idx));
        if (fi >= 0) {
          next.free[i] = null;
          next.foundations[fi].push(c);
          movedAny = true;
          total++;
        }
      }
      for (let col = 0; col < 8; col++) {
        const pile = next.tableau[col];
        if (pile.length === 0) continue;
        const c = pile[pile.length - 1];
        const fi = next.foundations.findIndex((_, idx) => canGoFoundation(next, c, idx));
        if (fi >= 0) {
          pile.pop();
          next.foundations[fi].push(c);
          movedAny = true;
          total++;
        }
      }
    }
    if (total > 0) {
      soundEngine.play('card-flip');
      commit(next, total);
    }
  };

  const onDragStart = (e: React.DragEvent, src: FCSel) => {
    e.dataTransfer.setData('text/win98-fc', JSON.stringify(src));
    setSel(src);
  };

  const readDropSrc = (e: React.DragEvent): FCSel | null => {
    try {
      const raw = e.dataTransfer.getData('text/win98-fc');
      if (raw) return JSON.parse(raw) as FCSel;
    } catch {}
    return sel;
  };

  const cardsLeft = 52 - state.foundations.reduce((s, f) => s + f.length, 0);
  const stackStep = Math.max(15, Math.round(cardSize.height * 0.25));
  const cellGap = Math.max(2, Math.min(4, Math.floor(cardSize.gap / 2)));

  return (
    <div className="flex-1 flex flex-col bg-[#008000] min-h-0 select-none relative">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Game', shortcut: 'F2', onClick: newGame },
              { label: 'Select Game...', shortcut: 'F3', onClick: () => { setPickerVal(String(gameNumber)); setPickerOpen(true); } },
              { label: 'Restart Game', onClick: () => startGameNumber(gameNumber, false) },
              { separator: true },
              { label: 'Statistics...', shortcut: 'F4', onClick: () => setStatsOpen(true) },
              { label: 'Auto-move safe cards', checked: autoSafe, onClick: () => setAutoSafe((v) => !v) },
              { label: 'Undo', shortcut: 'F10', disabled: history.length === 0, onClick: undo },
              { label: 'Auto-Finish', onClick: runAutoFinishAll },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
        ]}
      />

      <div ref={boardRef} className="flex-1 overflow-y-auto overflow-x-hidden p-1.5 sm:p-2">
        {won && (
          <div className="mb-2 bg-[#ffffe1] border border-black px-3 py-1.5 text-center text-[11px] font-bold flex flex-wrap items-center justify-center gap-2">
            <span>Congratulations, you win! FreeCell Game #{gameNumber} ({moves} moves).</span>
            <button type="button" className="win98-btn px-3 py-0.5" onClick={newGame}>New Game</button>
          </div>
        )}

        {/* Authentic Win98 FreeCell top row: 4 Free Cells | King | 4 Foundation Cells */}
        <div className="flex items-center justify-between gap-1 mb-3">
          <div className="flex" style={{ gap: cellGap }}>
            {state.free.map((c, i) => (
              <div
                key={i}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const src = readDropSrc(e);
                  if (src && !c) moveToFree(src, i);
                }}
                onClick={() => {
                  setKingLook('left');
                  if (c) setSel(sel?.type === 'free' && sel.idx === i ? null : { type: 'free', idx: i });
                  else if (sel) moveToFree(sel, i);
                }}
                onDoubleClick={() => c && autoFoundationOrFree({ type: 'free', idx: i })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (c) autoFoundationOrFree({ type: 'free', idx: i });
                }}
                style={{ width: cardSize.width, height: cardSize.height }}
                className="bg-[#006400] flex items-center justify-center shrink-0"
                title="Free Cell"
              >
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{
                    borderTop: '1px solid #000000',
                    borderLeft: '1px solid #000000',
                    borderRight: '1px solid #00cc00',
                    borderBottom: '1px solid #00cc00',
                  }}
                >
                  {c && (
                    <PlayingCard
                      card={c}
                      width={Math.max(32, cardSize.width - 2)}
                      height={Math.max(44, cardSize.height - 2)}
                      selected={sel?.type === 'free' && sel.idx === i}
                      draggable
                      onDragStart={(e) => onDragStart(e, { type: 'free', idx: i })}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={runAutoFinishAll}
            className="win98-btn p-[2px] flex items-center justify-center shrink-0"
            title="FreeCell King — Click to move ready cards to foundations"
          >
            <FreeCellKing look={won ? 'win' : kingLook} />
          </button>

          <div className="flex" style={{ gap: cellGap }}>
            {state.foundations.map((p, i) => (
              <div
                key={i}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const src = readDropSrc(e);
                  if (src) moveToFoundation(src, i);
                }}
                onClick={() => {
                  setKingLook('right');
                  if (sel) moveToFoundation(sel, i);
                }}
                style={{ width: cardSize.width, height: cardSize.height }}
                className="bg-[#006400] flex items-center justify-center shrink-0"
                title="Home Cell (Foundation)"
              >
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{
                    borderTop: '1px solid #000000',
                    borderLeft: '1px solid #000000',
                    borderRight: '1px solid #00cc00',
                    borderBottom: '1px solid #00cc00',
                  }}
                >
                  {p.length > 0 ? (
                    <PlayingCard
                      card={p[p.length - 1]}
                      width={Math.max(32, cardSize.width - 2)}
                      height={Math.max(44, cardSize.height - 2)}
                    />
                  ) : (
                    <SuitGlyph suit={SUITS[i]} size={Math.round(cardSize.width * 0.4)} color="rgba(0,0,0,0.28)" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 8 Cascade Columns */}
        <div className="grid grid-cols-8" style={{ gap: cardSize.gap }}>
          {state.tableau.map((pile, col) => {
            const colH = Math.max(240, (pile.length > 0 ? (pile.length - 1) * stackStep : 0) + cardSize.height + 16);
            return (
              <div
                key={col}
                className="relative"
                style={{ minHeight: colH }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const src = readDropSrc(e);
                  if (src) moveToCol(src, col);
                }}
                onClick={() => {
                  setKingLook(col < 4 ? 'left' : 'right');
                  if (pile.length === 0 && sel) moveToCol(sel, col);
                }}
              >
                {pile.length === 0 && (
                  <div
                    style={{ width: cardSize.width, height: cardSize.height }}
                    className="border border-white/25 rounded-[3px]"
                  />
                )}
                {pile.map((c, idx) => {
                  const subValid = isValidStack(pile.slice(idx));
                  return (
                    <div key={c.id} className="absolute left-0" style={{ top: idx * stackStep, zIndex: idx }}>
                      <PlayingCard
                        card={c}
                        width={cardSize.width}
                        height={cardSize.height}
                        selected={sel?.type === 'col' && sel.col === col && idx >= sel.idx}
                        draggable={subValid}
                        onDragStart={subValid ? (e) => onDragStart(e, { type: 'col', col, idx }) : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          setKingLook(col < 4 ? 'left' : 'right');
                          if (sel) {
                            if (sel.type === 'col' && sel.col === col && sel.idx === idx) setSel(null);
                            else if (idx === pile.length - 1) moveToCol(sel, col);
                            else if (subValid) setSel({ type: 'col', col, idx });
                          } else if (subValid) {
                            setSel({ type: 'col', col, idx });
                          } else {
                            setStatusMsg('Only alternating descending sequences can be moved together.');
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (idx === pile.length - 1) autoFoundationOrFree({ type: 'col', col, idx });
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (idx === pile.length - 1) autoFoundationOrFree({ type: 'col', col, idx });
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-[var(--win-face)] border-t border-[var(--win-highlight)] px-2 py-[2px] text-[11px] flex justify-between gap-2 shrink-0 tabular-nums">
        <span className="truncate">{statusMsg || `FreeCell Game #${gameNumber} · Moves: ${moves}`}</span>
        <span className="win98-sunken px-1.5 whitespace-nowrap">Cards Left: {cardsLeft}</span>
      </div>

      {/* Select Game Number Dialog */}
      {pickerOpen && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <form
            className="win98-window p-2 w-[240px] bg-[var(--win-face)] text-[11px]"
            onSubmit={(e) => {
              e.preventDefault();
              startGameNumber(parseInt(pickerVal, 10), true);
            }}
          >
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Game Number</div>
            <label className="block mb-2">Select a game number from 1 to 32000:</label>
            <input
              type="number"
              min={1}
              max={32000}
              value={pickerVal}
              onChange={(e) => setPickerVal(e.target.value)}
              className="win98-sunken bg-white px-1.5 py-0.5 w-full mb-2"
              autoFocus
            />
            <div className="text-[10px] text-[#444] mb-2">Tip: Classic deals #1, #617, or unsolvable #11982!</div>
            <div className="flex justify-end gap-1.5">
              <button type="submit" className="win98-btn px-3 py-0.5 font-bold">OK</button>
              <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setPickerOpen(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Statistics Dialog */}
      {statsOpen && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 w-[250px] bg-[var(--win-face)] text-[11px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">FreeCell Statistics</div>
            <div className="space-y-1 mb-3 tabular-nums">
              <div className="flex justify-between"><span>Games won:</span><span className="font-bold">{stats.wins}</span></div>
              <div className="flex justify-between"><span>Games lost:</span><span className="font-bold">{stats.losses}</span></div>
              <div className="flex justify-between">
                <span>Win percentage:</span>
                <span className="font-bold">
                  {stats.wins + stats.losses > 0
                    ? `${Math.round((stats.wins / (stats.wins + stats.losses)) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="flex justify-between"><span>Current streak:</span><span className="font-bold">{stats.curStreak}</span></div>
              <div className="flex justify-between"><span>Longest streak:</span><span className="font-bold">{stats.bestStreak}</span></div>
              <div className="flex justify-between"><span>Best moves:</span><span className="font-bold">{stats.bestMoves ?? '—'}</span></div>
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                className="win98-btn px-2 py-0.5"
                onClick={() => {
                  const empty: FCStats = { wins: 0, losses: 0, curStreak: 0, bestStreak: 0, bestMoves: null };
                  setStats(empty);
                  saveFCStats(empty);
                }}
              >
                Clear
              </button>
              <button type="button" className="win98-btn px-4 py-0.5 font-bold" onClick={() => setStatsOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FreeCellApp;
