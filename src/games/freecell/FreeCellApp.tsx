import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Card, PlayingCard, SUIT_COLOR, SUIT_SYMBOL, SUITS, createDeck } from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { recordFreeCellWin } from '../../utils/userProfiles';

interface FCState {
  free: Array<Card | null>;
  foundations: Card[][];
  tableau: Card[][];
}

// Seeded shuffle for reproducible FreeCell game numbers
function seededDeal(seedNum: number): FCState {
  const deck = createDeck(true);
  let s = seedNum || 1;
  const rand = () => {
    s = (s * 214013 + 2531011) & 0x7fffffff;
    return (s >> 16) / 32768;
  };
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau: Card[][] = Array.from({ length: 8 }, () => []);
  deck.forEach((c, i) => tableau[i % 8].push(c));
  return { free: [null, null, null, null], foundations: [[], [], [], []], tableau };
}

function cloneFC(s: FCState): FCState {
  return {
    free: s.free.map((c) => (c ? { ...c } : null)),
    foundations: s.foundations.map((p) => p.map((c) => ({ ...c }))),
    tableau: s.tableau.map((p) => p.map((c) => ({ ...c }))),
  };
}

type FCSel = { type: 'free'; idx: number } | { type: 'col'; col: number; idx: number };

export const FreeCellApp: React.FC<{ win: WindowInstance }> = () => {
  const [gameNumber, setGameNumber] = useState(() => Math.floor(Math.random() * 32000) + 1);
  const [state, setState] = useState<FCState>(() => seededDeal(gameNumber));
  const [history, setHistory] = useState<FCState[]>([]);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<FCSel | null>(null);
  const [won, setWon] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerVal, setPickerVal] = useState(String(gameNumber));

  const commit = (next: FCState, incMoves = 1) => {
    setHistory((h) => [...h.slice(-40), state]);
    setState(next);
    setMoves((m) => m + incMoves);
    setSel(null);
    if (next.foundations.every((f) => f.length === 13)) {
      setWon(true);
      recordFreeCellWin(moves + incMoves);
      soundEngine.play('card-win');
    }
  };

  const startGameNumber = (num: number) => {
    const clean = Math.max(1, Math.min(32000, Math.floor(num) || 1));
    setGameNumber(clean);
    setPickerVal(String(clean));
    setState(seededDeal(clean));
    setHistory([]);
    setMoves(0);
    setSel(null);
    setWon(false);
    setPickerOpen(false);
  };

  const newGame = () => startGameNumber(Math.floor(Math.random() * 32000) + 1);

  const undo = () => {
    if (history.length === 0) return;
    setState(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setMoves((m) => Math.max(0, m - 1));
    setSel(null);
  };

  const isValidStack = (cards: Card[]) => {
    for (let i = 0; i < cards.length - 1; i++) {
      if (SUIT_COLOR(cards[i].suit) === SUIT_COLOR(cards[i + 1].suit) || cards[i].rank !== cards[i + 1].rank + 1) {
        return false;
      }
    }
    return true;
  };

  const canGoFoundation = (st: FCState, c: Card, fi: number) => {
    const p = st.foundations[fi];
    if (p.length === 0) return c.rank === 1;
    return p[p.length - 1].suit === c.suit && c.rank === p[p.length - 1].rank + 1;
  };

  const canGoCol = (c: Card, col: number) => {
    const p = state.tableau[col];
    if (p.length === 0) return true;
    const top = p[p.length - 1];
    return SUIT_COLOR(top.suit) !== SUIT_COLOR(c.suit) && c.rank === top.rank - 1;
  };

  const moveToFree = (fi: number) => {
    if (!sel || state.free[fi] !== null) return;
    const next = cloneFC(state);
    if (sel.type === 'free') {
      next.free[fi] = next.free[sel.idx];
      next.free[sel.idx] = null;
    } else {
      if (sel.idx !== next.tableau[sel.col].length - 1) return;
      next.free[fi] = next.tableau[sel.col].pop()!;
    }
    soundEngine.play('card-flip');
    commit(next);
  };

  const moveToFoundation = (fi: number) => {
    if (!sel) return;
    const next = cloneFC(state);
    const card =
      sel.type === 'free'
        ? next.free[sel.idx]
        : sel.idx === next.tableau[sel.col].length - 1
          ? next.tableau[sel.col][sel.idx]
          : null;
    if (!card || !canGoFoundation(next, card, fi)) { setSel(null); return; }
    if (sel.type === 'free') next.free[sel.idx] = null;
    else next.tableau[sel.col].pop();
    next.foundations[fi].push(card);
    soundEngine.play('card-flip');
    commit(next);
  };

  const autoFoundation = (s: FCSel) => {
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
  };

  const runAutoComplete = () => {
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

  const moveToCol = (destCol: number) => {
    if (!sel) return;
    const next = cloneFC(state);
    if (sel.type === 'free') {
      const c = next.free[sel.idx];
      if (!c || !canGoCol(c, destCol)) { setSel(null); return; }
      next.free[sel.idx] = null;
      next.tableau[destCol].push(c);
      soundEngine.play('card-flip');
      commit(next);
    } else {
      if (sel.col === destCol) { setSel(null); return; }
      const moving = next.tableau[sel.col].slice(sel.idx);
      const emptyFree = next.free.filter((f) => f === null).length;
      const emptyCols = next.tableau.filter((p, idx) => p.length === 0 && idx !== destCol).length;
      const maxMove = (emptyFree + 1) * Math.pow(2, emptyCols);
      if (!isValidStack(moving) || moving.length > maxMove || !canGoCol(moving[0], destCol)) {
        setSel(null);
        return;
      }
      next.tableau[sel.col] = next.tableau[sel.col].slice(0, sel.idx);
      next.tableau[destCol].push(...moving);
      soundEngine.play('card-flip');
      commit(next);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#007a00] min-h-0 select-none">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Game', shortcut: 'F2', onClick: newGame },
              { label: 'Select Game #...', onClick: () => setPickerOpen(!pickerOpen) },
              { label: 'Restart This Deal', onClick: () => startGameNumber(gameNumber) },
              { separator: true },
              { label: 'Undo', disabled: history.length === 0, onClick: undo },
              { label: 'Auto-Complete to Foundations', onClick: runAutoComplete },
            ],
          },
        ]}
      />

      {pickerOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            startGameNumber(parseInt(pickerVal, 10));
          }}
          className="bg-[var(--win-face)] px-2 py-1 border-b border-[var(--win-shadow)] flex items-center gap-2 text-[11px]"
        >
          <label>Select a game number (1 to 32000):</label>
          <input
            type="number"
            min={1}
            max={32000}
            value={pickerVal}
            onChange={(e) => setPickerVal(e.target.value)}
            className="win98-sunken bg-white px-1 py-0.5 w-24"
            autoFocus
          />
          <button type="submit" className="win98-btn px-3 py-0.5">OK</button>
          <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setPickerOpen(false)}>Cancel</button>
        </form>
      )}

      <div className="flex-1 p-2 overflow-auto">
        {won && (
          <div className="mb-2 bg-[#ffffe1] border border-black px-3 py-1.5 text-center font-bold">
            Congratulations! You beat FreeCell Game #{gameNumber} in {moves} moves!{' '}
            <button type="button" className="win98-btn px-3 py-0.5 ml-2" onClick={newGame}>New Game</button>
          </div>
        )}

        <div className="flex items-start justify-between gap-2 mb-4 min-w-[560px]">
          <div className="flex gap-1">
            {state.free.map((c, i) => (
              <div
                key={i}
                onClick={() => (c ? setSel({ type: 'free', idx: i }) : moveToFree(i))}
                onDoubleClick={() => c && autoFoundation({ type: 'free', idx: i })}
                className="w-[62px] h-[86px] border border-white/60 bg-[#005e00] flex items-center justify-center"
              >
                {c && <PlayingCard card={c} width={60} height={84} selected={sel?.type === 'free' && sel.idx === i} />}
              </div>
            ))}
          </div>

          <button type="button" onClick={runAutoComplete} className="win98-btn px-2 py-1 text-[10px] self-center" title="Move all eligible cards to foundation">
            Auto-Finish
          </button>

          <div className="flex gap-1">
            {state.foundations.map((p, i) => (
              <div
                key={i}
                onClick={() => moveToFoundation(i)}
                className="w-[62px] h-[86px] border border-white/60 bg-[#005e00] flex items-center justify-center text-white/40 text-[24px]"
              >
                {p.length > 0 ? <PlayingCard card={p[p.length - 1]} width={60} height={84} /> : SUIT_SYMBOL[SUITS[i]]}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-8 gap-1.5 min-w-[560px] min-h-[260px]">
          {state.tableau.map((pile, col) => (
            <div key={col} className="relative min-h-[260px]" onClick={() => pile.length === 0 && moveToCol(col)}>
              {pile.length === 0 && <div className="w-[60px] h-[84px] border border-white/30" />}
              {pile.map((c, idx) => (
                <div key={c.id} className="absolute left-0" style={{ top: idx * 22 }}>
                  <PlayingCard
                    card={c}
                    width={60}
                    height={84}
                    selected={sel?.type === 'col' && sel.col === col && idx >= sel.idx}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (sel) {
                        if (sel.type === 'col' && sel.col === col && sel.idx === idx) setSel(null);
                        else if (idx === pile.length - 1) moveToCol(col);
                        else setSel({ type: 'col', col, idx });
                      } else {
                        setSel({ type: 'col', col, idx });
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (idx === pile.length - 1) autoFoundation({ type: 'col', col, idx });
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[var(--win-face)] px-2 py-[2px] text-[11px] flex justify-between shrink-0 tabular-nums">
        <span>FreeCell Game #{gameNumber}</span>
        <span>Moves: {moves} · Cards Remaining: {52 - state.foundations.reduce((s, f) => s + f.length, 0)}</span>
      </div>
    </div>
  );
};

export default FreeCellApp;
