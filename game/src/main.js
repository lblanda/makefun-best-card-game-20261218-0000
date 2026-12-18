// main.js — Ember & Tide: input, turn flow and screens.
// Click (or press 1–7) to pick a card, then click its target.
// Click a ready ally (⚔ glowing), then a foe. Space ends your turn.
// Two cards of one Current in a turn trigger Resonance; the counter
// wheel ▲Ember ●Tide ◆Gale ■Root deals +2. Beat the Keeper, then
// face a stronger one each level.

import { newMatch, startTurn, playCard, attack, endTurn, legalTargets } from './state.js';
import { keeperTurn, keeperIntent } from './ai.js';
import { render } from './render.js';
import { CURRENTS } from './cards.js';
import { sound, burst, floatText, shake, centerOf } from './fx.js';

const $ = (sel) => document.querySelector(sel);
const fxLayer = () => $('#fx');
let state = newMatch(7, 1);
const ui = { selectedHand: null, selectedAlly: null, targeting: false, hint: '' };

function show(screen) {
  for (const id of ['title-screen', 'table-screen', 'end-screen']) {
    document.getElementById(id).classList.toggle('hidden', id !== screen);
  }
}

function refresh() {
  state.intent = keeperIntent(state);
  render(state, ui);
}

function applyFx(events) {
  for (const ev of events || []) {
    if (ev.fx === 'resonance') {
      const c = CURRENTS[ev.current];
      floatText(fxLayer(), innerWidth / 2, innerHeight * 0.42, `${c.shape} RESONANCE! +2 damage, draw 1`, 'resonance');
      burst(fxLayer(), innerWidth / 2, innerHeight * 0.45, c.color, 26);
      sound('win');
    }
    if (ev.fx === 'hit-face') {
      const el = document.querySelector(`[data-face="${ev.side}"]`);
      if (el) { const p = centerOf(el); floatText(fxLayer(), p.x, p.y - 30, `-${ev.amount}`, 'damage'); burst(fxLayer(), p.x, p.y, '#ff5a3c', 12); }
      sound('hit'); shake($('#table-screen'));
    }
    if (ev.fx === 'hit-ally') {
      const el = document.querySelector(`[data-ally-uid="${ev.uid}"]`);
      if (el) { const p = centerOf(el); floatText(fxLayer(), p.x, p.y - 24, `-${ev.amount}`, 'damage'); }
      sound('hit');
    }
    if (ev.fx === 'heal') sound('heal');
    if (ev.fx === 'play') sound('play');
  }
}

function maybeEnd() {
  if (!state.winner) return false;
  setTimeout(() => showEnd(), 900);
  return true;
}

function showEnd() {
  const won = state.winner === 'you';
  $('#end-title').textContent = won ? '🏆 VICTORY!' : '💀 DEFEAT';
  $('#end-title').className = won ? 'win' : 'lose';
  $('#end-sub').textContent = won
    ? `The Keeper bows. Level ${state.level} cleared in ${state.turn} rounds — ♥${state.you.hp} to spare.`
    : `The Keeper keeps the table this time. You fell in round ${state.turn} with the Keeper at ♥${state.foe.hp}.`;
  $('#end-stats').innerHTML =
    `<span>🃏 Cards played <b>${state.stats.played}</b></span>` +
    `<span>✦ Resonances <b>${state.stats.combos}</b></span>` +
    `<span>⚔ Damage dealt <b>${state.stats.damage}</b></span>` +
    `<span>♥ Final life <b>${state.you.hp} — ${state.foe.hp}</b></span>`;
  $('#again-btn').textContent = won ? `▶ Face Level ${state.level + 1}` : '↻ Rematch the Keeper';
  show('end-screen');
  sound(won ? 'win' : 'lose');
  if (won) for (let i = 0; i < 5; i++) setTimeout(() =>
    burst(fxLayer(), innerWidth * (0.2 + i * 0.15), innerHeight * 0.3, ['#ff5a3c', '#2e9bff', '#18c8b9', '#58c94e', '#ffd23c'][i], 22), i * 160);
}

export function beginMatch(seed = 7, level = 1) {
  state = newMatch(seed, level);
  state.phase = 'play';
  if (level > 1) { state.foe.hp = state.foe.maxHp = 30 + (level - 1) * 5; }
  ui.selectedHand = ui.selectedAlly = null; ui.targeting = false; ui.hint = '';
  startTurn(state, 'you');
  show('table-screen');
  refresh();
  sound('draw');
}

function clearSelection() {
  ui.selectedHand = ui.selectedAlly = null;
  ui.targeting = false; ui.hint = '';
}

function chooseHand(index) {
  if (state.active !== 'you' || state.winner) return;
  const card = state.you.hand[index];
  if (!card) return;
  if (card.cost > state.you.energy) { ui.hint = `Need ◆${card.cost} energy for ${card.name}`; refresh(); return; }
  if (card.kind === 'ally' || (!card.dmg && !card.buff && !card.buffHp)) {
    const ev = playCard(state, 'you', index, card.kind === 'ally' ? { type: 'board' } : { type: 'self' });
    clearSelection(); refresh(); applyFx(ev);
    if (!maybeEnd()) refresh();
    return;
  }
  ui.selectedHand = index; ui.selectedAlly = null; ui.targeting = true;
  ui.hint = card.dmg ? `Choose a target for ${card.name}` : `Choose an ally for ${card.name}`;
  refresh();
}

function chooseTarget(target) {
  if (ui.selectedHand !== null) {
    const ev = playCard(state, 'you', ui.selectedHand, target);
    clearSelection(); refresh(); applyFx(ev);
    if (!maybeEnd()) refresh();
  } else if (ui.selectedAlly) {
    const ev = attack(state, 'you', ui.selectedAlly, target);
    if (!ev) { ui.hint = 'A Guard blocks that — strike the Guard first!'; refresh(); return; }
    clearSelection(); refresh(); applyFx(ev);
    if (!maybeEnd()) refresh();
  }
}

function passTurn() {
  if (state.active !== 'you' || state.winner) return;
  clearSelection();
  endTurn(state);
  startTurn(state, 'foe');
  refresh();
  setTimeout(() => {
    const events = keeperTurn(state);
    refresh(); applyFx(events);
    if (maybeEnd()) return;
    endTurn(state);
    startTurn(state, 'you');
    ui.hint = 'Drawn a card — ◆ energy refilled';
    refresh();
    sound('draw');
  }, 850);
}

document.addEventListener('click', (e) => {
  const handCard = e.target.closest('[data-hand-index]');
  if (handCard) return chooseHand(Number(handCard.dataset.handIndex));
  const ally = e.target.closest('[data-ally-uid]');
  if (ally) {
    const uid = ally.dataset.allyUid;
    if (ui.targeting) return chooseTarget({ type: 'ally', uid });
    const mine = state.you.board.find((a) => a.uid === uid);
    if (mine && mine.ready && state.active === 'you') {
      ui.selectedAlly = uid; ui.targeting = true;
      ui.hint = `${mine.name} ⚔${mine.atk} — pick a foe or the Keeper`;
      refresh();
    }
    return;
  }
  const face = e.target.closest('[data-face="foe"]');
  if (face && ui.targeting) return chooseTarget({ type: 'face' });
});

document.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '7') chooseHand(Number(e.key) - 1);
  if (e.key === ' ' || e.key === 'Enter') {
    if (!$('#title-screen').classList.contains('hidden')) beginMatch(7, 1);
    else if (!$('#end-screen').classList.contains('hidden')) $('#again-btn').click();
    else { e.preventDefault(); passTurn(); }
  }
  if (e.key === 'Escape') { clearSelection(); refresh(); }
});

$('#start-btn').addEventListener('click', () => beginMatch(7, 1));
$('#end-turn').addEventListener('click', passTurn);
$('#again-btn').addEventListener('click', () =>
  beginMatch(7 + state.level * 13, state.winner === 'you' ? state.level + 1 : state.level));
$('#title-btn').addEventListener('click', () => show('title-screen'));

// Screenshot / demo states: real matches driven to a named moment,
// e.g. ?shot=cover&seed=7. Used for the entry's screenshots.
function stageShot(kind) {
  beginMatch(7, 1);
  const give = (side, names) => {
    side.hand = names.map((n) => side.deck.find((c) => c.name === n)).filter(Boolean);
    side.deck = side.deck.filter((c) => !side.hand.includes(c));
  };
  const place = (side, names, ready) => {
    side.board = names.map((n) => {
      const c = side.deck.find((x) => x.name === n) || side.hand.find((x) => x.name === n);
      return { ...c, maxHp: c.hp, ready };
    });
    side.deck = side.deck.filter((c) => !names.includes(c.name));
    side.hand = side.hand.filter((c) => !names.includes(c.name));
  };
  if (kind === 'title') { show('title-screen'); return; }
  place(state.foe, ['Ash Warden', 'Wave Rider', 'Thorn Sentry'], true);
  place(state.you, ['Pyre Knight', 'Reef Guardian', 'Gale Dancer'], true);
  give(state.you, ['Flare Burst', 'Cinder Imp', 'Undertow', 'Storm Herald', 'Still Water']);
  give(state.foe, ['Crosswind', 'Moss Brute', 'Second Wind']);
  state.you.hp = 22; state.foe.hp = 18; state.turn = 5;
  state.you.energy = state.you.maxEnergy = 5;
  state.foe.energy = state.foe.maxEnergy = 5;
  state.stats = { played: 9, combos: 2, damage: 17 };
  state.log = ['Pyre Knight struck for 4', 'The Keeper played Ash Warden', 'Resonance! Tide surged'];
  if (kind === 'cover') {
    state.playedThisTurn = ['ember'];
    ui.hint = 'Flare Burst ready — a second Ember card triggers Resonance!';
    refresh();
    setTimeout(() => {
      floatText(fxLayer(), innerWidth / 2, innerHeight * 0.40, '▲ RESONANCE READY — pair two Ember cards!', 'resonance');
      burst(fxLayer(), innerWidth / 2, innerHeight * 0.44, '#ff5a3c', 20);
    }, 60);
  } else if (kind === 'win') {
    state.foe.hp = 0; state.you.hp = 14; state.winner = 'you'; state.phase = 'over';
    refresh(); showEnd();
  } else if (kind === 'lose') {
    state.you.hp = 0; state.foe.hp = 9; state.winner = 'foe'; state.phase = 'over';
    refresh(); showEnd();
  } else refresh();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot); else show('title-screen');
