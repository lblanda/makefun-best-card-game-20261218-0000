// state.js — match state and the rules of Ember & Tide.
// Pure logic: no DOM here. render.js draws what this file decides,
// ai.js chooses the Keeper's moves through the same playCard/attack calls.

import { buildDeck, counterBonus } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function duelist(name, deck) {
  return {
    name, hp: 30, maxHp: 30, energy: 0, maxEnergy: 0,
    deck, hand: [], board: [], discard: [], shield: 0,
  };
}

export function newMatch(seed = 7, level = 1) {
  const rng = makeRng(seed);
  const state = {
    rng, level, turn: 1, active: 'you', phase: 'title',
    you: duelist('You', buildDeck(rng)),
    foe: duelist('The Keeper', buildDeck(rng)),
    log: [], playedThisTurn: [], resonanceUsed: false,
    intent: '', winner: null, stats: { played: 0, combos: 0, damage: 0 },
  };
  draw(state.you, 4);
  draw(state.foe, 4);
  return state;
}

export function draw(side, n) {
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) { side.hp -= 2; continue; } // fatigue
    if (side.hand.length < 7) side.hand.push(side.deck.pop());
  }
}

export function startTurn(state, who) {
  const side = state[who];
  state.active = who;
  state.playedThisTurn = [];
  state.resonanceUsed = false;
  side.maxEnergy = Math.min(8, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  for (const ally of side.board) ally.ready = true;
  draw(side, 1);
  if (who === 'you') state.turn += 0; // turn counts your turns, bumped in endTurn
}

export function legalTargets(state, who, card) {
  const foe = who === 'you' ? state.foe : state.you;
  const mine = state[who];
  if (card.kind === 'ally') return mine.board.length < 4 ? [{ type: 'board' }] : [];
  if (card.dmg) return [...foe.board.map((a) => ({ type: 'ally', uid: a.uid })), { type: 'face' }];
  if (card.buff || card.buffHp) return mine.board.map((a) => ({ type: 'ally', uid: a.uid }));
  return [{ type: 'self' }];
}

function hurtDuelist(state, side, amount, events) {
  const blocked = Math.min(side.shield, amount);
  side.shield -= blocked;
  side.hp -= amount - blocked;
  events.push({ fx: 'hit-face', side: side === state.you ? 'you' : 'foe', amount });
  checkEnd(state);
}

function hurtAlly(state, owner, ally, amount, events) {
  ally.hp -= amount;
  events.push({ fx: 'hit-ally', uid: ally.uid, amount });
  if (ally.hp <= 0) {
    owner.board = owner.board.filter((a) => a !== ally);
    owner.discard.push(ally);
    events.push({ fx: 'fall', uid: ally.uid, name: ally.name });
  }
}

export function checkEnd(state) {
  if (state.foe.hp <= 0 && !state.winner) { state.winner = 'you'; state.phase = 'over'; }
  if (state.you.hp <= 0 && !state.winner) { state.winner = 'foe'; state.phase = 'over'; }
}

// Play hand[handIndex] for `who` at target ({type:'board'|'face'|'ally'|'self', uid}).
// Returns a list of effect events for render/fx, or null if illegal.
export function playCard(state, who, handIndex, target) {
  const side = state[who];
  const foe = who === 'you' ? state.foe : state.you;
  const card = side.hand[handIndex];
  if (!card || card.cost > side.energy || state.winner) return null;
  if (card.kind === 'ally' && side.board.length >= 4) return null;
  if ((card.buff || card.buffHp) && side.board.length === 0) return null;

  side.energy -= card.cost;
  side.hand.splice(handIndex, 1);
  const events = [{ fx: 'play', uid: card.uid, name: card.name, who }];
  if (who === 'you') state.stats.played += 1;

  // Resonance: the second card of the same Current in one turn surges —
  // +2 damage to the foe, or a card drawn if the spell had no damage.
  const sameCurrent = state.playedThisTurn.includes(card.current);
  state.playedThisTurn.push(card.current);

  if (card.kind === 'ally') {
    const ally = { ...card, maxHp: card.hp, ready: !!card.swift, justPlayed: true };
    side.board.push(ally);
    if (card.draw) draw(side, card.draw);
    if (card.aoe) for (const a of [...foe.board]) hurtAlly(state, foe, a, card.aoe, events);
  } else {
    if (card.dmg) {
      if (target?.type === 'ally') {
        const a = foe.board.find((x) => x.uid === target.uid);
        if (a) hurtAlly(state, foe, a, card.dmg + counterBonus(card.current, a.current), events);
      } else hurtDuelist(state, foe, card.dmg, events);
      if (who === 'you') state.stats.damage += card.dmg;
    }
    if (card.buff || card.buffHp) {
      const a = side.board.find((x) => x.uid === target?.uid) || side.board[0];
      if (a) { a.atk += card.buff || 0; a.hp += card.buffHp || 0; a.maxHp += card.buffHp || 0; events.push({ fx: 'buff', uid: a.uid }); }
    }
    if (card.heal) { side.hp = Math.min(side.maxHp, side.hp + card.heal); events.push({ fx: 'heal', who, amount: card.heal }); }
    if (card.draw) draw(side, card.draw);
    side.discard.push(card);
  }

  if (sameCurrent && !state.resonanceUsed) {
    state.resonanceUsed = true;
    if (who === 'you') state.stats.combos += 1;
    events.push({ fx: 'resonance', current: card.current, who });
    hurtDuelist(state, foe, 2, events);
    draw(side, 1);
  }
  state.log.unshift(`${side.name} played ${card.name}${sameCurrent && state.resonanceUsed ? ' — Resonance!' : ''}`);
  state.log = state.log.slice(0, 6);
  checkEnd(state);
  return events;
}

// A ready ally attacks a foe ally or the foe's face (guards block the face).
export function attack(state, who, allyUid, target) {
  const side = state[who];
  const foe = who === 'you' ? state.foe : state.you;
  const ally = side.board.find((a) => a.uid === allyUid);
  if (!ally || !ally.ready || state.winner) return null;
  const guards = foe.board.filter((a) => a.guard);
  const events = [{ fx: 'attack', uid: ally.uid, who }];
  if (target?.type === 'ally') {
    const a = foe.board.find((x) => x.uid === target.uid);
    if (!a) return null;
    if (guards.length && !a.guard) return null;
    hurtAlly(state, foe, a, ally.atk + counterBonus(ally.current, a.current), events);
    if (a.hp > 0 || foe.board.includes(a)) hurtAlly(state, side, ally, a.atk + counterBonus(a.current, ally.current), events);
  } else {
    if (guards.length) return null;
    hurtDuelist(state, foe, ally.atk, events);
    if (who === 'you') state.stats.damage += ally.atk;
  }
  ally.ready = false;
  state.log.unshift(`${ally.name} struck for ${ally.atk}`);
  state.log = state.log.slice(0, 6);
  checkEnd(state);
  return events;
}

export function endTurn(state) {
  if (state.active === 'you') state.turn += 1;
  for (const ally of [...state.you.board, ...state.foe.board]) ally.justPlayed = false;
}
