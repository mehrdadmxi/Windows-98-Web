import React, { useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Card, PlayingCard, Suit, shuffleDeck, useContainerCardSize } from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { getProfileStorageKey } from '../../utils/userProfiles';

type Difficulty = 1 | 2 | 4;

interface SpiderState {
  columns: Card[][];
  stock: Card[];
  completed: Suit[];
  score: number;
  moves: number;
}

const SPIDER_BEST_KEY = 'win98_spider_best_v1';

function loadBestScore(): number {
  try {
    const raw = Number(localStorage.getItem(getProfileStorageKey(SPIDER_BEST_KEY)));
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    const best = loadBestScore();
    if (score > best) {
      localStorage.setItem(getProfileStorageKey(SPIDER_BEST_KEY), String(score));
    }
  } catch {
    // ignore
  }
}

function createSpiderDeck(diff: Difficulty): Card[] {
  const suits: Suit[] =
    diff === 1
      ? ['spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades']
      : diff === 2
        ? ['spades', 'spades', 'spades', 'spades', 'hearts', 'hearts', 'hearts', 'hearts']
        : ['spades', 'hearts', 'diamonds', 'clubs', 'spades', 'hearts', 'diamonds', 'clubs'];

  const deck: Card[] = [];
  suits.forEach((suit, deckIdx) => {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `sp-${deckIdx}-${suit}-${rank}`, suit, rank, faceUp: false });
    }
  });
  return shuffleDeck(deck);
}

function dealNewGame(diff: Difficulty): SpiderState {
  const deck = createSpiderDeck(diff);
  const columns: Card[][] = Array.from({ length: 10 }, () => []);
  let cursor = 0;
  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const card = { ...deck[cursor++], faceUp: i === count - 1 };
      columns[col].push(card);
    }
  }
  return {
    columns,
    stock: deck.slice(cursor),
    completed: [],
    score: 500,
    moves: 0,
  };
}

function isMovableRun(col: Card[], startIdx: number): boolean {
  if (startIdx < 0 || startIdx >= col.length) return false;
  if (!col[startIdx].faceUp) return false;
  for (let i = startIdx; i < col.length - 1; i++) {
    const cur = col[i];
    const nxt = col[i + 1];
    if (!nxt.faceUp || cur.suit !== nxt.suit || cur.rank !== nxt.rank + 1) {
      return false;
    }
  }
  return true;
}

function checkAndRemoveCompletedRuns(columns: Card[][], completed: Suit[]): { columns: Card[][]; completed: Suit[]; cleared: number } {
  const nextCols = columns.map((c) => [...c]);
  const nextDone = [...completed];
  let cleared = 0;

  for (let colIdx = 0; colIdx < nextCols.length; colIdx++) {
    const col = nextCols[colIdx];
    if (col.length < 13) continue;
    const tail = col.slice(-13);
    const suit = tail[0].suit;
    const complete =
      tail[0].faceUp &&
      tail[0].rank === 13 &&
      tail.every((c, idx) => c.faceUp && c.suit === suit && c.rank === 13 - idx);
    if (complete) {
      nextCols[colIdx] = col.slice(0, -13);
      if (nextCols[colIdx].length > 0 && !nextCols[colIdx][nextCols[colIdx].length - 1].faceUp) {
        nextCols[colIdx][nextCols[colIdx].length - 1] = {
          ...nextCols[colIdx][nextCols[colIdx].length - 1],
          faceUp: true,
        };
      }
      nextDone.push(suit);
      cleared += 1;
    }
  }

  return { columns: nextCols, completed: nextDone, cleared };
}

export const SpiderSolitaireApp: React.FC<{ win: WindowInstance }> = () => {
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [state, setState] = useState<SpiderState>(() => dealNewGame(1));
  const [undoStack, setUndoStack] = useState<SpiderState[]>([]);
  const [selected, setSelected] = useState<{ col: number; cardIdx: number } | null>(null);
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [statusMsg, setStatusMsg] = useState<string>('Select a sequence to move, or click the stock to deal 10 cards.');

  const boardRef = useRef<HTMLDivElement>(null);
  const cardSize = useContainerCardSize(boardRef, 10, { maxWidth: 68, minWidth: 34, gap: 6, paddingX: 16 });

  const won = state.completed.length === 8;

  useEffect(() => {
    if (won) {
      soundEngine.play('mine-win');
      saveBestScore(state.score);
      setBestScore(loadBestScore());
      setStatusMsg(`You won Spider Solitaire! Final Score: ${state.score}`);
    }
  }, [won, state.score]);

  const startNewGame = (diff: Difficulty = difficulty) => {
    setDifficulty(diff);
    setState(dealNewGame(diff));
    setUndoStack([]);
    setSelected(null);
    setStatusMsg(`Started new ${diff}-Suit Spider Solitaire game.`);
  };

  const pushUndo = (snap: SpiderState) => {
    setUndoStack((prev) => [
      ...prev.slice(-25),
      {
        columns: snap.columns.map((c) => c.map((card) => ({ ...card }))),
        stock: snap.stock.map((card) => ({ ...card })),
        completed: [...snap.completed],
        score: snap.score,
        moves: snap.moves,
      },
    ]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setState(prev);
    setSelected(null);
    soundEngine.play('click');
  };

  const tryMove = (fromCol: number, startIdx: number, toCol: number): boolean => {
    if (fromCol === toCol) return false;
    const srcCol = state.columns[fromCol];
    const dstCol = state.columns[toCol];
    if (!isMovableRun(srcCol, startIdx)) return false;

    const moving = srcCol.slice(startIdx);
    const dstTop = dstCol[dstCol.length - 1];
    if (dstTop && dstTop.rank !== moving[0].rank + 1) return false;

    pushUndo(state);
    const nextCols = state.columns.map((c) => [...c]);
    nextCols[fromCol] = srcCol.slice(0, startIdx);
    if (nextCols[fromCol].length > 0 && !nextCols[fromCol][nextCols[fromCol].length - 1].faceUp) {
      nextCols[fromCol][nextCols[fromCol].length - 1] = {
        ...nextCols[fromCol][nextCols[fromCol].length - 1],
        faceUp: true,
      };
    }
    nextCols[toCol] = [...dstCol, ...moving];

    const cleaned = checkAndRemoveCompletedRuns(nextCols, state.completed);
    const nextScore = Math.max(0, state.score - 1 + cleaned.cleared * 100);
    setState({
      columns: cleaned.columns,
      stock: state.stock,
      completed: cleaned.completed,
      score: nextScore,
      moves: state.moves + 1,
    });
    setSelected(null);
    soundEngine.play(cleaned.cleared > 0 ? 'mine-win' : 'click');
    if (cleaned.cleared > 0) {
      setStatusMsg(`Completed a K→A run! +${cleaned.cleared * 100} points`);
    }
    return true;
  };

  const handleCardClick = (colIdx: number, cardIdx: number) => {
    const col = state.columns[colIdx];
    const card = col[cardIdx];
    if (!card?.faceUp) return;

    if (selected) {
      if (selected.col === colIdx && selected.cardIdx === cardIdx) {
        setSelected(null);
        return;
      }
      if (tryMove(selected.col, selected.cardIdx, colIdx)) {
        return;
      }
    }

    if (isMovableRun(col, cardIdx)) {
      setSelected({ col: colIdx, cardIdx });
    } else {
      setSelected(null);
      setStatusMsg('Only same-suit descending runs can be moved together.');
    }
  };

  const handleCardDoubleClick = (colIdx: number, cardIdx: number) => {
    if (!isMovableRun(state.columns[colIdx], cardIdx)) return;
    const movingRank = state.columns[colIdx][cardIdx].rank;
    const movingSuit = state.columns[colIdx][cardIdx].suit;

    // Prefer same-suit target first, then any rank+1, then empty column
    let bestTarget = -1;
    let emptyTarget = -1;
    for (let t = 0; t < 10; t++) {
      if (t === colIdx) continue;
      const top = state.columns[t][state.columns[t].length - 1];
      if (!top) {
        if (emptyTarget === -1) emptyTarget = t;
      } else if (top.rank === movingRank + 1) {
        if (top.suit === movingSuit) {
          bestTarget = t;
          break;
        }
        if (bestTarget === -1) bestTarget = t;
      }
    }
    const target = bestTarget >= 0 ? bestTarget : emptyTarget;
    if (target >= 0) {
      tryMove(colIdx, cardIdx, target);
    }
  };

  const handleDealRow = () => {
    if (state.stock.length < 10) return;
    if (state.columns.some((c) => c.length === 0)) {
      setStatusMsg('Fill all empty columns before dealing a new row.');
      soundEngine.play('error');
      return;
    }
    pushUndo(state);
    const deal = state.stock.slice(0, 10).map((c) => ({ ...c, faceUp: true }));
    const nextCols = state.columns.map((c, idx) => [...c, deal[idx]]);
    const cleaned = checkAndRemoveCompletedRuns(nextCols, state.completed);
    setState({
      columns: cleaned.columns,
      stock: state.stock.slice(10),
      completed: cleaned.completed,
      score: Math.max(0, state.score + cleaned.cleared * 100),
      moves: state.moves + 1,
    });
    setSelected(null);
    soundEngine.play('click');
  };

  const dealsLeft = Math.floor(state.stock.length / 10);

  return (
    <div className="flex-1 flex flex-col bg-[#008040] min-h-0 select-none">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Deal', onClick: () => startNewGame(difficulty) },
              { label: 'Undo', disabled: undoStack.length === 0, onClick: handleUndo },
              { label: 'Easy (1 Suit)', checked: difficulty === 1, onClick: () => startNewGame(1) },
              { label: 'Medium (2 Suits)', checked: difficulty === 2, onClick: () => startNewGame(2) },
              { label: 'Hard (4 Suits)', checked: difficulty === 4, onClick: () => startNewGame(4) },
            ],
          },
        ]}
      />

      {/* Top Info Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#006633] text-white text-[11px] border-b border-black/30 shrink-0 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span>Score: <strong>{state.score}</strong></span>
          <span>Moves: <strong>{state.moves}</strong></span>
          <span>Runs: <strong>{state.completed.length}/8</strong></span>
          {bestScore > 0 && <span className="text-[#fde047]">Best: {bestScore}</span>}
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="win98-btn px-2 py-0.5 text-black text-[10.5px]" onClick={handleUndo} disabled={undoStack.length === 0}>
            Undo
          </button>
          <button type="button" className="win98-btn px-2 py-0.5 text-black text-[10.5px]" onClick={() => startNewGame(difficulty)}>
            New Deal
          </button>
          <button
            type="button"
            className="win98-btn px-2.5 py-0.5 text-black text-[10.5px] font-bold"
            onClick={handleDealRow}
            disabled={dealsLeft === 0}
          >
            Deal Row ({dealsLeft})
          </button>
        </div>
      </div>

      {/* Tableau */}
      <div ref={boardRef} className="flex-1 overflow-auto p-2 flex flex-col gap-3">
        <div className="flex justify-center" style={{ gap: cardSize.gap }}>
          {state.columns.map((col, colIdx) => (
            <div
              key={colIdx}
              style={{ width: cardSize.width, minHeight: cardSize.height + 160 }}
              className="relative rounded-[4px]"
              onClick={() => {
                if (col.length === 0 && selected) {
                  tryMove(selected.col, selected.cardIdx, colIdx);
                }
              }}
            >
              {col.length === 0 && (
                <div
                  style={{ width: cardSize.width, height: cardSize.height }}
                  className="border-2 border-dashed border-white/40 rounded-[4px] bg-black/10"
                />
              )}
              {col.map((card, cardIdx) => {
                const topOffset = col.slice(0, cardIdx).reduce((acc, prev) => acc + (prev.faceUp ? Math.max(16, Math.round(cardSize.height * 0.24)) : 8), 0);
                const isSelected = selected?.col === colIdx && cardIdx >= selected.cardIdx;
                return (
                  <div
                    key={card.id}
                    style={{ position: 'absolute', top: topOffset, left: 0, zIndex: cardIdx }}
                  >
                    <PlayingCard
                      card={card}
                      width={cardSize.width}
                      height={cardSize.height}
                      selected={isSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCardClick(colIdx, cardIdx);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleCardDoubleClick(colIdx, cardIdx);
                      }}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {won && (
        <div className="bg-[#fef08a] text-black px-3 py-2 text-center font-bold text-[12px] border-t-2 border-[#ca8a04]">
          🎉 Congratulations! All 8 sequences cleared — Score: {state.score}{' '}
          <button type="button" className="win98-btn px-3 py-0.5 ml-2" onClick={() => startNewGame(difficulty)}>
            Play Again
          </button>
        </div>
      )}

      <div className="bg-[var(--win-face)] text-black px-2 py-0.5 text-[10.5px] border-t border-[var(--win-shadow)] shrink-0 truncate">
        {statusMsg}
      </div>
    </div>
  );
};

export default SpiderSolitaireApp;
