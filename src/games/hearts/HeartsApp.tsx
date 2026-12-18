import React, { useState } from 'react';
import { WindowInstance } from '../../types/os';
import { AppMenuBar } from '../../components/windows/AppMenuBar';
import { Card, PlayingCard, createDeck, shuffleDeck } from '../shared/PlayingCard';
import { soundEngine } from '../../utils/sounds';
import { recordHeartsHand } from '../../utils/userProfiles';

const NAMES = ['You', 'West', 'North', 'East'];
const PASS_CYCLE: Array<{ offset: number; label: string }> = [
  { offset: 1, label: 'Pass 3 cards to the West (Left).' },
  { offset: 3, label: 'Pass 3 cards to the East (Right).' },
  { offset: 2, label: 'Pass 3 cards to North (Across).' },
  { offset: 0, label: 'Hold hand — no passing this round!' },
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

export const HeartsApp: React.FC<{ win: WindowInstance }> = () => {
  const deal = () => {
    const deck = shuffleDeck(createDeck(true));
    return [0, 1, 2, 3].map((p) => sortHand(deck.slice(p * 13, p * 13 + 13)));
  };

  const [hands, setHands] = useState<Card[][]>(deal);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [roundPts, setRoundPts] = useState<number[]>([0, 0, 0, 0]);
  const [handNum, setHandNum] = useState(0);
  const [trick, setTrick] = useState<Array<{ player: number; card: Card }>>([]);
  const [turn, setTurn] = useState<number>(0);
  const [heartsBroken, setHeartsBroken] = useState(false);
  const [phase, setPhase] = useState<'pass' | 'play' | 'round-over'>('pass');
  const [passSel, setPassSel] = useState<string[]>([]);
  const [msg, setMsg] = useState(PASS_CYCLE[0].label);

  const passInfo = PASS_CYCLE[handNum % PASS_CYCLE.length];

  const findTwoOfClubs = (h: Card[][]) =>
    h.findIndex((hand) => hand.some((c) => c.suit === 'clubs' && c.rank === 2));

  const beginPlayPhase = (h: Card[][]) => {
    const starter = findTwoOfClubs(h);
    setHands(h);
    setPassSel([]);
    setPhase('play');
    setTurn(starter >= 0 ? starter : 0);
    setMsg(starter === 0 ? 'Play the 2♣ to lead.' : `${NAMES[starter]} leads the 2♣.`);
    if (starter > 0) setTimeout(() => runBots(h, [], starter, false, [0, 0, 0, 0]), 400);
  };

  const newHand = (keepScores = true) => {
    const nextHandNum = keepScores ? handNum + 1 : 0;
    const dealt = deal();
    setHandNum(nextHandNum);
    setRoundPts([0, 0, 0, 0]);
    setTrick([]);
    setHeartsBroken(false);
    setPassSel([]);
    if (!keepScores) setScores([0, 0, 0, 0]);
    const info = PASS_CYCLE[nextHandNum % PASS_CYCLE.length];
    if (info.offset === 0) {
      beginPlayPhase(dealt);
    } else {
      setHands(dealt);
      setPhase('pass');
      setMsg(info.label);
      setTurn(0);
    }
  };

  const confirmPass = () => {
    if (passSel.length !== 3) return;
    const next = hands.map((h) => [...h]);
    const passed = next[0].filter((c) => passSel.includes(c.id));
    next[0] = next[0].filter((c) => !passSel.includes(c.id));
    // Smarter bot pass: ditch Q♠ first, then highest hearts/spades/clubs
    const botPass: Card[][] = [passed];
    for (let p = 1; p < 4; p++) {
      const sorted = [...next[p]]
        .sort((a, b) => {
          const score = (c: Card) => (c.suit === 'spades' && c.rank === 12 ? 100 : c.suit === 'hearts' ? 20 + c.rank : c.rank);
          return score(b) - score(a);
        })
        .slice(0, 3);
      botPass.push(sorted);
      next[p] = next[p].filter((c) => !sorted.some((s) => s.id === c.id));
    }
    for (let p = 0; p < 4; p++) {
      const dst = (p + passInfo.offset) % 4;
      next[dst] = sortHand([...next[dst], ...botPass[p]]);
    }
    beginPlayPhase(next);
  };

  const isLegalPlay = (hand: Card[], card: Card, currentTrick: Array<{ player: number; card: Card }>, broken: boolean) => {
    if (currentTrick.length === 0) {
      if (hand.length === 13) {
        const twoC = hand.find((c) => c.suit === 'clubs' && c.rank === 2);
        if (twoC) return card.id === twoC.id;
      }
      if (card.suit === 'hearts' && !broken && hand.some((c) => c.suit !== 'hearts')) return false;
      return true;
    }
    const leadSuit = currentTrick[0].card.suit;
    if (hand.some((c) => c.suit === leadSuit)) return card.suit === leadSuit;
    // Avoid points on very first trick if possible
    if (hand.length === 13 && (card.suit === 'hearts' || (card.suit === 'spades' && card.rank === 12))) {
      if (hand.some((c) => c.suit !== 'hearts' && !(c.suit === 'spades' && c.rank === 12))) return false;
    }
    return true;
  };

  // Smarter AI card selector
  const chooseBotCard = (legal: Card[], currentTrick: Array<{ player: number; card: Card }>) => {
    if (legal.length === 1) return legal[0];
    if (currentTrick.length === 0) {
      // Lead lowest non-heart card
      const safe = legal.filter((c) => c.suit !== 'hearts');
      const pool = safe.length > 0 ? safe : legal;
      return [...pool].sort((a, b) => a.rank - b.rank)[0];
    }
    const leadSuit = currentTrick[0].card.suit;
    const highLead = Math.max(...currentTrick.filter((t) => t.card.suit === leadSuit).map((t) => t.card.rank));
    if (legal[0].suit === leadSuit) {
      // Duck under the current winning card if possible
      const under = legal.filter((c) => c.rank < highLead).sort((a, b) => b.rank - a.rank);
      if (under.length > 0) return under[0];
      return [...legal].sort((a, b) => a.rank - b.rank)[0];
    }
    // Void in lead suit: dump Q♠, then highest Heart, then highest card
    const qs = legal.find((c) => c.suit === 'spades' && c.rank === 12);
    if (qs) return qs;
    const hearts = legal.filter((c) => c.suit === 'hearts').sort((a, b) => b.rank - a.rank);
    if (hearts.length > 0) return hearts[0];
    return [...legal].sort((a, b) => b.rank - a.rank)[0];
  };

  const finishTrick = (nextHands: Card[][], doneTrick: Array<{ player: number; card: Card }>, broken: boolean, rPts: number[]) => {
    const leadSuit = doneTrick[0].card.suit;
    let best = doneTrick[0];
    for (const play of doneTrick) {
      if (play.card.suit === leadSuit && play.card.rank > best.card.rank) best = play;
    }
    const pts = doneTrick.reduce((sum, x) => sum + cardPoints(x.card), 0);
    const nextRPts = [...rPts];
    nextRPts[best.player] += pts;
    setRoundPts(nextRPts);
    setTrick([]);
    setTurn(best.player);

    if (nextHands[0].length === 0) {
      const shooter = nextRPts.findIndex((p) => p === 26);
      const added = shooter >= 0 ? [0, 1, 2, 3].map((i) => (i === shooter ? 0 : 26)) : nextRPts;
      setScores((prev) => prev.map((s, i) => s + added[i]));
      const minPts = Math.min(...added);
      recordHeartsHand(added[0], added[0] === minPts);
      setPhase('round-over');
      setMsg(shooter >= 0 ? `${NAMES[shooter]} shot the moon!` : `Hand complete! ${NAMES[best.player]} took last trick.`);
      soundEngine.play('card-win');
      return;
    }

    setMsg(`${NAMES[best.player]} won the trick (+${pts} pts).`);
    if (best.player !== 0) {
      setTimeout(() => runBots(nextHands, [], best.player, broken, nextRPts), 550);
    }
  };

  const runBots = (
    curHands: Card[][],
    curTrick: Array<{ player: number; card: Card }>,
    curTurn: number,
    broken: boolean,
    rPts: number[]
  ) => {
    const h = curHands.map((x) => [...x]);
    const t = [...curTrick];
    let p = curTurn;
    let br = broken;

    while (p !== 0 && t.length < 4) {
      const legal = h[p].filter((c) => isLegalPlay(h[p], c, t, br));
      const choice = chooseBotCard(legal.length ? legal : h[p], t);
      h[p] = h[p].filter((c) => c.id !== choice.id);
      if (choice.suit === 'hearts') br = true;
      t.push({ player: p, card: choice });
      p = (p + 1) % 4;
    }

    setHands(h);
    setTrick(t);
    setHeartsBroken(br);
    setTurn(p);
    soundEngine.play('card-flip');

    if (t.length === 4) {
      setTimeout(() => finishTrick(h, t, br, rPts), 700);
    }
  };

  const playUserCard = (card: Card) => {
    if (phase === 'pass') {
      setPassSel((prev) =>
        prev.includes(card.id) ? prev.filter((id) => id !== card.id) : prev.length < 3 ? [...prev, card.id] : prev
      );
      return;
    }
    if (phase !== 'play' || turn !== 0 || trick.length >= 4) return;
    if (!isLegalPlay(hands[0], card, trick, heartsBroken)) {
      setMsg('Illegal play — follow suit (or play 2♣ on first lead).');
      return;
    }
    const nextHands = hands.map((x) => [...x]);
    nextHands[0] = nextHands[0].filter((c) => c.id !== card.id);
    const nextBroken = heartsBroken || card.suit === 'hearts';
    const nextTrick = [...trick, { player: 0, card }];
    setHands(nextHands);
    setTrick(nextTrick);
    setHeartsBroken(nextBroken);
    soundEngine.play('card-flip');

    if (nextTrick.length === 4) {
      setTimeout(() => finishTrick(nextHands, nextTrick, nextBroken, roundPts), 600);
    } else {
      setTurn(1);
      setTimeout(() => runBots(nextHands, nextTrick, 1, nextBroken, roundPts), 400);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#007d00] min-h-0 select-none">
      <AppMenuBar
        sections={[
          {
            label: 'Game',
            items: [
              { label: 'New Hand', onClick: () => newHand(true) },
              { label: 'Reset Match', onClick: () => newHand(false) },
            ],
          },
        ]}
      />

      <div className="flex-1 flex flex-col justify-between p-3 text-white min-h-0">
        <div className="flex justify-center gap-4 text-[11px] bg-black/25 px-3 py-1 self-center tabular-nums">
          <span>Hand #{handNum + 1}</span>
          {NAMES.map((n, i) => (
            <span key={n} className={turn === i && phase === 'play' ? 'text-[#ffff00] font-bold' : ''}>
              {n}: {scores[i]} (+{roundPts[i]})
            </span>
          ))}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div className="flex items-center gap-3 min-h-[100px]">
            {trick.map((play) => (
              <div key={play.card.id} className="flex flex-col items-center gap-1">
                <span className="text-[10px]">{NAMES[play.player]}</span>
                <PlayingCard card={play.card} width={58} height={80} />
              </div>
            ))}
          </div>
          <div className="bg-[#ffffe1] text-black border border-black px-3 py-1 text-[11px] flex items-center gap-2">
            <span>{msg}</span>
            {phase === 'pass' && (
              <button type="button" disabled={passSel.length !== 3} onClick={confirmPass} className="win98-btn px-2 py-0.5">
                Pass ({passSel.length}/3)
              </button>
            )}
            {phase === 'round-over' && (
              <button type="button" onClick={() => newHand(true)} className="win98-btn px-2 py-0.5">Next Hand</button>
            )}
          </div>
        </div>

        <div className="flex justify-center items-end overflow-x-auto pb-1">
          <div className="flex -space-x-6">
            {hands[0].map((c) => (
              <PlayingCard key={c.id} card={c} width={62} height={86} selected={passSel.includes(c.id)} onClick={() => playUserCard(c)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeartsApp;
