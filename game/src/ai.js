// ai.js — The Keeper: a readable opponent.
// Its intent is announced before your turn ("The Keeper will strike
// your weakest ally"), so you can counter it — hold a Guard, save a
// removal spell, or race. It plays on curve, chases Resonance pairs,
// removes your biggest threat when it can, and trades into Guards.

import { playCard, attack, legalTargets } from './state.js';
import { CURRENTS } from './cards.js';

export function keeperIntent(state) {
  const foe = state.foe;
  const ready = foe.board.filter((a) => a.ready).reduce((s, a) => s + a.atk, 0);
  const guard = state.you.board.find((a) => a.guard);
  if (ready >= state.you.hp && !guard) return '⚠ The Keeper means to finish you — block or heal!';
  if (guard) return `The Keeper will batter your Guard, ${guard.name}.`;
  if (ready > 0) return `The Keeper's allies will strike you for ${ready}.`;
  if (foe.hand.some((c) => c.cost <= foe.maxEnergy + 1)) return 'The Keeper is gathering a new ally or spell.';
  return 'The Keeper watches, and waits.';
}

function bestTarget(state, card) {
  const targets = legalTargets(state, 'foe', card);
  if (!targets.length) return null;
  if (card.dmg) {
    const killable = state.you.board
      .filter((a) => a.hp <= card.dmg + (CURRENTS[card.current].beats === a.current ? 2 : 0))
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable) return { type: 'ally', uid: killable.uid };
    if (state.you.hp <= card.dmg + 2) return { type: 'face' };
    const biggest = [...state.you.board].sort((a, b) => b.atk - a.atk)[0];
    return biggest ? { type: 'ally', uid: biggest.uid } : { type: 'face' };
  }
  if (card.buff || card.buffHp) {
    const a = [...state.foe.board].sort((x, y) => y.atk - x.atk)[0];
    return a ? { type: 'ally', uid: a.uid } : null;
  }
  return targets[0];
}

// Plays the Keeper's whole turn, returning the effect events in order.
export function keeperTurn(state) {
  const events = [];
  // Play cards: prefer a same-Current pair for Resonance, then biggest first.
  for (let guard = 0; guard < 8; guard++) {
    const foe = state.foe;
    const playable = foe.hand
      .map((card, i) => ({ card, i }))
      .filter(({ card }) => card.cost <= foe.energy && bestTarget(state, card));
    if (!playable.length) break;
    playable.sort((a, b) => {
      const pairA = state.playedThisTurn.includes(a.card.current) ? 10 : 0;
      const pairB = state.playedThisTurn.includes(b.card.current) ? 10 : 0;
      return (pairB + b.card.cost) - (pairA + a.card.cost);
    });
    const pick = playable[0];
    const ev = playCard(state, 'foe', pick.i, bestTarget(state, pick.card));
    if (!ev) break;
    events.push(...ev);
    if (state.winner) return events;
  }
  // Attack: clear Guards, trade up where possible, otherwise go face.
  for (const ally of [...state.foe.board]) {
    if (!ally.ready || state.winner) continue;
    const guards = state.you.board.filter((a) => a.guard);
    let target = { type: 'face' };
    if (guards.length) target = { type: 'ally', uid: guards.sort((a, b) => a.hp - b.hp)[0].uid };
    else {
      const trade = state.you.board.find((a) => a.hp <= ally.atk && a.atk >= 3);
      if (trade && state.you.hp > 12) target = { type: 'ally', uid: trade.uid };
    }
    const ev = attack(state, 'foe', ally.uid, target);
    if (ev) events.push(...ev);
  }
  return events;
}
