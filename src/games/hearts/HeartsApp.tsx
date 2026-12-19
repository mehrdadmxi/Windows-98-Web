import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Card, CardBackArt, PlayingCard, RANK_LABEL, SUIT_SYMBOL, createDeck, shuffleDeck } from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { recordHeartsHand } from '../../utils/userProfiles';
import { useOSStore } from '../../state/useOSStore';

const PASS_CYCLE: Array<{ offset: number; label: string; arrow: string }> = [
  { offset: 1, label: 'Pass 3 cards to the left', arrow: '←' },
  { offset: 3, label: 'Pass 3 cards to the right', arrow: '→' },
  { offset: 2, label: 'Pass 3 cards across', arrow: '↑' },
  { offset: 0, label: 'Hold hand (no passing)', arrow: '' },
];

function sortHand(hand: Card[]): Card[] {
  const order = { clubs: 0, diamonds: 1, spades: 2, hearts: 3 };
  return [...hand].sort((a, b) => order[a.suit] - order[b.suit] || a.rank - b.rank);
}

function cardPoints(c: Card): number {
  if (c.suit === 'hearts') return 1;
  if (c.suit === 'spades' && c.rank === 12) return 13;
  return 0;
}

function isLegalHeartsPlay(
  hand: Card[],
  card: Card,
  currentTrick: Array<{ player: number; card: Card }>,
  broken: boolean,
  isFirstTrick: boolean
): { ok: boolean; reason?: string } {
  if (currentTrick.length === 0) {
    if (isFirstTrick) {
      const twoC = hand.find((c) => c.suit === 'clubs' && c.rank === 2);
      if (twoC && card.id !== twoC.id) {
        return { ok: false, reason: 'You must play the 2 of Clubs.' };
      }
    }
    if (card.suit === 'hearts' && !broken && hand.some((c) => c.suit !== 'hearts')) {
      return { ok: false, reason: 'Hearts have not been broken.' };
    }
    return { ok: true };
  }

  const leadSuit = currentTrick[0].card.suit;
  if (hand.some((c) => c.suit === leadSuit)) {
    if (card.suit !== leadSuit) {
      return { ok: false, reason: `You must play a card of the suit led (${SUIT_SYMBOL[leadSuit]}).` };
    }
    return { ok: true };
  }

  if (isFirstTrick && cardPoints(card) > 0) {
    const hasNonPoint = hand.some((c) => cardPoints(c) === 0);
    if (hasNonPoint) {
      return { ok: false, reason: 'You cannot play a point card on the first trick.' };
    }
  }
  return { ok: true };
}

function chooseBotCard(
  hand: Card[],
  currentTrick: Array<{ player: number; card: Card }>,
  broken: boolean,
  isFirstTrick: boolean
): Card {
  const legal = hand.filter((c) => isLegalHeartsPlay(hand, c, currentTrick, broken, isFirstTrick).ok);
  const pool = legal.length > 0 ? legal : hand;
  if (pool.length === 1) return pool[0];

  if (currentTrick.length === 0) {
    // Avoid leading high spades when possible
    const safe = pool.filter((c) => !(c.suit === 'spades' && c.rank >= 12) && (broken || c.suit !== 'hearts'));
    const pickFrom = safe.length > 0 ? safe : pool;
    return [...pickFrom].sort((a, b) => a.rank - b.rank)[0];
  }

  const leadSuit = currentTrick[0].card.suit;
  const highLead = Math.max(...currentTrick.filter((t) => t.card.suit === leadSuit).map((t) => t.card.rank));
  const hasPointsInTrick = currentTrick.some((t) => cardPoints(t.card) > 0);

  if (pool[0].suit === leadSuit) {
    const under = pool.filter((c) => c.rank < highLead).sort((a, b) => b.rank - a.rank);
    if (under.length > 0) return under[0];
    if (!hasPointsInTrick && currentTrick.length < 3) {
      return [...pool].sort((a, b) => a.rank - b.rank)[0];
    }
    // Try shedding Q♠ if forced to follow spades above winning card? Only if it wins trick safely? No, avoid Q♠.
    const noQS = pool.filter((c) => !(c.suit === 'spades' && c.rank === 12));
    const finalPool = noQS.length > 0 ? noQS : pool;
    return [...finalPool].sort((a, b) => b.rank - a.rank)[0];
  }

  // Void in lead suit: dump Q♠, then highest Heart, then A♠/K♠, then highest card
  const qs = pool.find((c) => c.suit === 'spades' && c.rank === 12);
  if (qs) return qs;
  const hearts = pool.filter((c) => c.suit === 'hearts').sort((a, b) => b.rank - a.rank);
  if (hearts.length > 0) return hearts[0];
  const bigSpade = pool.filter((c) => c.suit === 'spades' && c.rank > 12).sort((a, b) => b.rank - a.rank);
  if (bigSpade.length > 0) return bigSpade[0];
  return [...pool].sort((a, b) => b.rank - a.rank)[0];
}

function chooseBotPass(hand: Card[]): Card[] {
  return [...hand]
    .sort((a, b) => {
      const threat = (c: Card) => {
        if (c.suit === 'spades' && c.rank === 12) return 100;
        if (c.suit === 'spades' && c.rank >= 13) return 80 + c.rank;
        if (c.suit === 'hearts') return 40 + c.rank;
        return c.rank;
      };
      return threat(b) - threat(a);
    })
    .slice(0, 3);
}

export const HeartsApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const closeWindow = useOSStore((s) => s.closeWindow);
  const userName = useOSStore((s) => s.preferences.userName || 'You');

  const deal = () => {
    const deck = shuffleDeck(createDeck(true));
    return [0, 1, 2, 3].map((p) => sortHand(deck.slice(p * 13, p * 13 + 13)));
  };

  const [botNames, setBotNames] = useState(['Pauline', 'Michele', 'Ben']);
  const names = [userName, botNames[0], botNames[1], botNames[2]];

  const [hands, setHands] = useState<Card[][]>(deal);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [roundPts, setRoundPts] = useState<number[]>([0, 0, 0, 0]);
  const [handHistory, setHandHistory] = useState<number[][]>([]);
  const [handNum, setHandNum] = useState(0);
  const [trick, setTrick] = useState<Array<{ player: number; card: Card }>>([]);
  const [trickWinner, setTrickWinner] = useState<number | null>(null);
  const [turn, setTurn] = useState<number>(0);
  const [heartsBroken, setHeartsBroken] = useState(false);
  const [phase, setPhase] = useState<'pass' | 'play' | 'round-over' | 'game-over'>('pass');
  const [passSel, setPassSel] = useState<string[]>([]);
  const [msg, setMsg] = useState(`${PASS_CYCLE[0].label} (${botNames[0]}).`);
  const [soundOn, setSoundOn] = useState(true);
  const [fastBots, setFastBots] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [namesDraft, setNamesDraft] = useState(['Pauline', 'Michele', 'Ben']);

  const timersRef = useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  const playSound = (ev: Parameters<typeof soundEngine.play>[0]) => {
    if (soundOn) soundEngine.play(ev);
  };

  const passInfo = PASS_CYCLE[handNum % PASS_CYCLE.length];
  const stepDelay = fastBots ? 130 : 280;

  const findTwoOfClubs = (h: Card[][]) =>
    h.findIndex((hand) => hand.some((c) => c.suit === 'clubs' && c.rank === 2));

  const finishTrick = (
    nextHands: Card[][],
    doneTrick: Array<{ player: number; card: Card }>,
    broken: boolean,
    rPts: number[],
    prevScores: number[]
  ) => {
    const leadSuit = doneTrick[0].card.suit;
    let best = doneTrick[0];
    for (const play of doneTrick) {
      if (play.card.suit === leadSuit && play.card.rank > best.card.rank) best = play;
    }
    const pts = doneTrick.reduce((sum, x) => sum + cardPoints(x.card), 0);
    const nextRPts = [...rPts];
    nextRPts[best.player] += pts;

    setTrickWinner(best.player);
    setRoundPts(nextRPts);
    setMsg(`${names[best.player]} takes the trick${pts > 0 ? ` (+${pts} pts)` : ''}.`);

    schedule(() => {
      setTrick([]);
      setTrickWinner(null);
      setTurn(best.player);

      if (nextHands[0].length === 0) {
        const shooter = nextRPts.findIndex((p) => p === 26);
        const added = shooter >= 0 ? [0, 1, 2, 3].map((i) => (i === shooter ? 0 : 26)) : nextRPts;
        const newScores = prevScores.map((s, i) => s + added[i]);
        setScores(newScores);
        setHandHistory((h) => [...h, added]);
        const minAdded = Math.min(...added);
        recordHeartsHand(added[0], added[0] === minAdded);

        const maxScore = Math.max(...newScores);
        if (maxScore >= 100) {
          const minTotal = Math.min(...newScores);
          const winners = newScores
            .map((s, i) => (s === minTotal ? names[i] : null))
            .filter(Boolean)
            .join(' & ');
          setPhase('game-over');
          setMsg(
            shooter >= 0
              ? `${names[shooter]} shot the moon! Game over — ${winners} win!`
              : `Game over! ${winners} win with ${minTotal} points!`
          );
          setScoreOpen(true);
        } else {
          setPhase('round-over');
          setMsg(
            shooter >= 0
              ? `${names[shooter]} shot the moon! Everybody else gets 26.`
              : `Hand complete! Click Next Hand to continue.`
          );
        }
        playSound('card-win');
        return;
      }

      if (best.player !== 0) {
        stepBotTurn(nextHands, [], best.player, broken, nextRPts, prevScores);
      } else {
        setMsg('Your turn to lead.');
      }
    }, fastBots ? 420 : 850);
  };

  const stepBotTurn = (
    curHands: Card[][],
    curTrick: Array<{ player: number; card: Card }>,
    curTurn: number,
    broken: boolean,
    rPts: number[],
    curScores: number[]
  ) => {
    if (curTurn === 0 || curTrick.length >= 4) return;
    setTurn(curTurn);

    schedule(() => {
      const h = curHands.map((x) => [...x]);
      const isFirstTrick = h[0].length === 13 && curTrick.every((t) => t.player !== 0) || h.some((x) => x.length === 13);
      const choice = chooseBotCard(h[curTurn], curTrick, broken, isFirstTrick);
      h[curTurn] = h[curTurn].filter((c) => c.id !== choice.id);
      const nextBroken = broken || choice.suit === 'hearts';
      const nextTrick = [...curTrick, { player: curTurn, card: choice }];

      setHands(h);
      setTrick(nextTrick);
      if (!broken && nextBroken) {
        setMsg('Hearts have been broken!');
      }
      setHeartsBroken(nextBroken);
      playSound('card-flip');

      if (nextTrick.length === 4) {
        finishTrick(h, nextTrick, nextBroken, rPts, curScores);
      } else {
        const nextPlayer = (curTurn + 1) % 4;
        setTurn(nextPlayer);
        if (nextPlayer !== 0) {
          stepBotTurn(h, nextTrick, nextPlayer, nextBroken, rPts, curScores);
        } else {
          setMsg('Your turn.');
        }
      }
    }, stepDelay);
  };

  const beginPlayPhase = (h: Card[][], curScores: number[], receivedLabel?: string) => {
    const starter = findTwoOfClubs(h);
    setHands(h);
    setPassSel([]);
    setPhase('play');
    setTrick([]);
    setTrickWinner(null);
    setTurn(starter >= 0 ? starter : 0);
    const leadMsg = starter === 0 ? 'Play the 2♣ to lead.' : `${names[starter]} leads the 2♣.`;
    setMsg(receivedLabel ? `${receivedLabel} ${leadMsg}` : leadMsg);
    if (starter > 0) {
      stepBotTurn(h, [], starter, false, [0, 0, 0, 0], curScores);
    }
  };

  const newHand = useCallback(
    (keepScores = true) => {
      clearTimers();
      const nextHandNum = keepScores ? handNum + 1 : 0;
      const dealt = deal();
      const nextScores = keepScores ? scores : [0, 0, 0, 0];
      setHandNum(nextHandNum);
      setRoundPts([0, 0, 0, 0]);
      setTrick([]);
      setTrickWinner(null);
      setHeartsBroken(false);
      setPassSel([]);
      if (!keepScores) {
        setScores([0, 0, 0, 0]);
        setHandHistory([]);
        setScoreOpen(false);
      }
      const info = PASS_CYCLE[nextHandNum % PASS_CYCLE.length];
      if (info.offset === 0) {
        beginPlayPhase(dealt, nextScores);
      } else {
        const target = names[info.offset];
        setHands(dealt);
        setPhase('pass');
        setMsg(`${info.label} (${target}).`);
        setTurn(0);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers, handNum, scores, names[1], names[2], names[3]]
  );

  // F2 new game, F4 score dialog
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useOSStore.getState().activeWindowId !== win.id) return;
      if (e.key === 'F2') {
        e.preventDefault();
        newHand(false);
      } else if (e.key === 'F4') {
        e.preventDefault();
        setScoreOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win.id, newHand]);

  const confirmPass = () => {
    if (passSel.length !== 3 || passInfo.offset === 0) return;
    const next = hands.map((h) => [...h]);
    const passed = next[0].filter((c) => passSel.includes(c.id));
    next[0] = next[0].filter((c) => !passSel.includes(c.id));

    const botPass: Card[][] = [passed];
    for (let p = 1; p < 4; p++) {
      const picked = chooseBotPass(next[p]);
      botPass.push(picked);
      next[p] = next[p].filter((c) => !picked.some((s) => s.id === c.id));
    }

    let receivedFrom = 0;
    for (let p = 0; p < 4; p++) {
      const dst = (p + passInfo.offset) % 4;
      if (dst === 0) receivedFrom = p;
      next[dst] = sortHand([...next[dst], ...botPass[p]]);
    }

    const recvText = botPass[receivedFrom].map((c) => `${RANK_LABEL(c.rank)}${SUIT_SYMBOL[c.suit]}`).join(' ');
    playSound('card-flip');
    beginPlayPhase(next, scores, `Received: ${recvText}.`);
  };

  const playUserCard = (card: Card) => {
    if (phase === 'pass') {
      playSound('click');
      setPassSel((prev) =>
        prev.includes(card.id) ? prev.filter((id) => id !== card.id) : prev.length < 3 ? [...prev, card.id] : prev
      );
      return;
    }
    if (phase !== 'play' || turn !== 0 || trick.length >= 4 || trickWinner !== null) return;
    const isFirstTrick = hands[0].length === 13;
    const check = isLegalHeartsPlay(hands[0], card, trick, heartsBroken, isFirstTrick);
    if (!check.ok) {
      playSound('warning');
      setMsg(check.reason || 'Illegal play.');
      return;
    }

    const nextHands = hands.map((x) => [...x]);
    nextHands[0] = nextHands[0].filter((c) => c.id !== card.id);
    const nextBroken = heartsBroken || card.suit === 'hearts';
    const nextTrick = [...trick, { player: 0, card }];
    setHands(nextHands);
    setTrick(nextTrick);
    setHeartsBroken(nextBroken);
    playSound('card-flip');

    if (nextTrick.length === 4) {
      finishTrick(nextHands, nextTrick, nextBroken, roundPts, scores);
    } else {
      setTurn(1);
      stepBotTurn(nextHands, nextTrick, 1, nextBroken, roundPts, scores);
    }
  };

  const seatCard = (playerIdx: number) => trick.find((t) => t.player === playerIdx)?.card;
  const userCardW = 54;
  const userCardH = 76;

  return (
    <div className="flex-1 flex flex-col bg-[#008000] min-h-0 select-none relative">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Game', shortcut: 'F2', onClick: () => newHand(false) },
              { label: 'Next Hand', disabled: phase !== 'round-over', onClick: () => newHand(true) },
              { separator: true },
              { label: 'Score...', shortcut: 'F4', onClick: () => setScoreOpen(true) },
              { label: 'Sound', checked: soundOn, onClick: () => setSoundOn((v) => !v) },
              { label: 'Options...', onClick: () => { setNamesDraft([...botNames]); setOptionsOpen(true); } },
              { separator: true },
              { label: 'Exit', onClick: () => closeWindow(win.id) },
            ],
          },
        ]}
      />

      <div className="flex-1 flex flex-col justify-between p-2 text-white min-h-0 overflow-hidden">
        {/* Top Seat: North (Michele) */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="flex items-center gap-2 text-[11px]">
            <span className={turn === 2 && phase === 'play' ? 'text-[#ffff00] font-bold underline' : ''}>
              {names[2]}
            </span>
            <span className="bg-black/30 px-1.5 py-[1px] tabular-nums text-[10px]">
              {scores[2]} (+{roundPts[2]})
            </span>
            {heartsBroken && (
              <span className="bg-[#990000] px-1.5 py-[1px] text-[10px]" title="Hearts have been broken">♥ Broken</span>
            )}
          </div>
          <div className="flex -space-x-5">
            {hands[2].slice(0, 13).map((c) => (
              <CardBackArt key={c.id} backId="red-weave" width={30} height={42} />
            ))}
          </div>
        </div>

        {/* Middle Row: West | Trick Compass Arena | East */}
        <div className="flex-1 flex items-center justify-between gap-2 min-h-0 my-1">
          {/* West Seat */}
          <div className="flex flex-col items-center gap-1 shrink-0 w-[62px]">
            <div className={`text-[10px] text-center truncate w-full ${turn === 1 && phase === 'play' ? 'text-[#ffff00] font-bold underline' : ''}`}>
              {names[1]}
            </div>
            <div className="text-[9px] bg-black/30 px-1 tabular-nums">{scores[1]} (+{roundPts[1]})</div>
            <div className="flex flex-col -space-y-9 mt-0.5">
              {hands[1].slice(0, 13).map((c) => (
                <div key={c.id} className="rotate-90">
                  <CardBackArt backId="red-weave" width={26} height={38} />
                </div>
              ))}
            </div>
          </div>

          {/* Center Compass Trick Area */}
          <div className="flex-1 flex flex-col items-center justify-center min-w-0">
            <div className="relative w-[210px] h-[180px] sm:w-[250px] sm:h-[205px] shrink-0">
              {/* North played card */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2">
                {seatCard(2) && (
                  <div className={trickWinner === 2 ? 'ring-2 ring-[#ffd700] rounded-[3px]' : ''}>
                    <PlayingCard card={seatCard(2)!} width={50} height={70} />
                  </div>
                )}
              </div>
              {/* West played card */}
              <div className="absolute left-2 top-1/2 -translate-y-1/2">
                {seatCard(1) && (
                  <div className={trickWinner === 1 ? 'ring-2 ring-[#ffd700] rounded-[3px]' : ''}>
                    <PlayingCard card={seatCard(1)!} width={50} height={70} />
                  </div>
                )}
              </div>
              {/* East played card */}
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                {seatCard(3) && (
                  <div className={trickWinner === 3 ? 'ring-2 ring-[#ffd700] rounded-[3px]' : ''}>
                    <PlayingCard card={seatCard(3)!} width={50} height={70} />
                  </div>
                )}
              </div>
              {/* South played card */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                {seatCard(0) && (
                  <div className={trickWinner === 0 ? 'ring-2 ring-[#ffd700] rounded-[3px]' : ''}>
                    <PlayingCard card={seatCard(0)!} width={50} height={70} />
                  </div>
                )}
              </div>

              {/* Action prompt overlay during pass / round-over / game-over */}
              {phase === 'pass' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                  <div className="text-[24px] font-bold text-[#ffff00] drop-shadow">{passInfo.arrow}</div>
                  <button
                    type="button"
                    disabled={passSel.length !== 3}
                    onClick={confirmPass}
                    className="win98-btn px-3 py-1 text-[11px] font-bold text-black disabled:opacity-50"
                  >
                    Pass ({passSel.length}/3)
                  </button>
                </div>
              )}
              {phase === 'round-over' && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => newHand(true)}
                    className="win98-btn px-4 py-1 text-[11px] font-bold text-black"
                  >
                    Next Hand
                  </button>
                </div>
              )}
              {phase === 'game-over' && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => newHand(false)}
                    className="win98-btn px-4 py-1 text-[11px] font-bold text-black"
                  >
                    New Game
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* East Seat */}
          <div className="flex flex-col items-center gap-1 shrink-0 w-[62px]">
            <div className={`text-[10px] text-center truncate w-full ${turn === 3 && phase === 'play' ? 'text-[#ffff00] font-bold underline' : ''}`}>
              {names[3]}
            </div>
            <div className="text-[9px] bg-black/30 px-1 tabular-nums">{scores[3]} (+{roundPts[3]})</div>
            <div className="flex flex-col -space-y-9 mt-0.5">
              {hands[3].slice(0, 13).map((c) => (
                <div key={c.id} className="rotate-90">
                  <CardBackArt backId="red-weave" width={26} height={38} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Seat: You */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="flex items-center gap-2 text-[11px]">
            <span className={turn === 0 && phase === 'play' ? 'text-[#ffff00] font-bold underline' : ''}>
              {names[0]}
            </span>
            <span className="bg-black/30 px-1.5 py-[1px] tabular-nums text-[10px]">
              {scores[0]} (+{roundPts[0]})
            </span>
          </div>
          <div className="w-full overflow-x-auto flex justify-center pt-2 pb-0.5">
            <div className="flex -space-x-7 sm:-space-x-5">
              {hands[0].map((c) => {
                const isSel = passSel.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className="transition-transform"
                    style={{ transform: isSel ? 'translateY(-12px)' : undefined }}
                  >
                    <PlayingCard
                      card={c}
                      width={userCardW}
                      height={userCardH}
                      selected={isSel}
                      onClick={() => playUserCard(c)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-[var(--win-face)] border-t border-[var(--win-highlight)] px-2 py-[2px] flex justify-between items-center text-[11px] shrink-0 gap-2">
        <span className="truncate">{msg}</span>
        <span className="tabular-nums whitespace-nowrap">Hand #{handNum + 1}</span>
      </div>

      {/* Scoreboard Dialog */}
      {scoreOpen && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <div className="win98-window p-2 bg-[var(--win-face)] text-[11px] w-full max-w-[340px]">
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Score</div>
            <div className="win98-sunken bg-white max-h-[200px] overflow-auto mb-2">
              <table className="w-full text-center border-collapse tabular-nums">
                <thead className="bg-[#d4d0c8] sticky top-0">
                  <tr>
                    <th className="border-b border-[#808080] px-1 py-0.5">Hand</th>
                    {names.map((n) => (
                      <th key={n} className="border-b border-[#808080] px-1 py-0.5 truncate max-w-[66px]">{n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {handHistory.map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-1 py-0.5 border-b border-[#eee]">#{idx + 1}</td>
                      {row.map((pts, pi) => (
                        <td key={pi} className="px-1 py-0.5 border-b border-[#eee]">{pts}</td>
                      ))}
                    </tr>
                  ))}
                  {handHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-3 text-[#666]">No completed hands yet.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-[#ffffe1] font-bold">
                  <tr>
                    <td className="border-t border-black px-1 py-0.5">Total</td>
                    {scores.map((s, i) => (
                      <td key={i} className="border-t border-black px-1 py-0.5">{s}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="flex justify-between">
              <button type="button" className="win98-btn px-2 py-0.5" onClick={() => newHand(false)}>New Game</button>
              <button type="button" className="win98-btn px-4 py-0.5 font-bold" onClick={() => setScoreOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      )}

      {/* Options Dialog */}
      {optionsOpen && (
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center p-2 z-30">
          <form
            className="win98-window p-2 bg-[var(--win-face)] text-[11px] w-[250px]"
            onSubmit={(e) => {
              e.preventDefault();
              setBotNames([
                namesDraft[0].trim() || 'Pauline',
                namesDraft[1].trim() || 'Michele',
                namesDraft[2].trim() || 'Ben',
              ]);
              setOptionsOpen(false);
            }}
          >
            <div className="font-bold bg-[#000080] text-white px-1.5 py-0.5 mb-2">Hearts Options</div>
            <div className="space-y-1.5 mb-2">
              <label className="flex items-center justify-between gap-2">
                <span>West:</span>
                <input type="text" maxLength={16} value={namesDraft[0]} onChange={(e) => setNamesDraft([e.target.value, namesDraft[1], namesDraft[2]])} className="win98-sunken bg-white px-1 py-0.5 w-32" />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>North:</span>
                <input type="text" maxLength={16} value={namesDraft[1]} onChange={(e) => setNamesDraft([namesDraft[0], e.target.value, namesDraft[2]])} className="win98-sunken bg-white px-1 py-0.5 w-32" />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>East:</span>
                <input type="text" maxLength={16} value={namesDraft[2]} onChange={(e) => setNamesDraft([namesDraft[0], namesDraft[1], e.target.value])} className="win98-sunken bg-white px-1 py-0.5 w-32" />
              </label>
            </div>
            <label className="flex items-center gap-1.5 mb-3">
              <input type="checkbox" checked={fastBots} onChange={(e) => setFastBots(e.target.checked)} />
              Fast animation
            </label>
            <div className="flex justify-end gap-1.5">
              <button type="submit" className="win98-btn px-3 py-0.5 font-bold">OK</button>
              <button type="button" className="win98-btn px-2 py-0.5" onClick={() => setOptionsOpen(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default HeartsApp;
