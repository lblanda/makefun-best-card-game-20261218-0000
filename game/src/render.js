// render.js — draws the table: portraits, life and energy, both boards,
// your fanned hand, the Keeper's face-down hand, intent and log.
// Cards carry a big cost gem, a coloured shape for their Current, and
// attack/health badges so values read even at thumbnail size.

import { CURRENTS } from './cards.js';

const $ = (sel) => document.querySelector(sel);

export function cardArt(card) {
  const c = CURRENTS[card.current];
  const glyph = { ember: '🔥', tide: '🌊', gale: '🌀', root: '🌿' }[card.current];
  return `<div class="art" style="background:radial-gradient(circle at 50% 35%, ${c.soft}, ${c.color} 78%)">
    <span class="art-shape" style="color:${c.color}">${c.shape}</span>
    <span class="art-glyph">${glyph}</span></div>`;
}

export function cardHTML(card, opts = {}) {
  const c = CURRENTS[card.current];
  const stats = card.kind === 'ally'
    ? `<span class="badge atk" title="Attack">⚔ ${card.atk}</span><span class="badge hp" title="Health">♥ ${card.hp}</span>`
    : card.dmg ? `<span class="badge dmg">✦ ${card.dmg} dmg</span>`
    : `<span class="badge spell">✦ spell</span>`;
  const tags = [card.guard ? '🛡 Guard' : '', card.swift ? '⚡ Swift' : ''].filter(Boolean).join(' · ');
  return `<div class="card ${opts.cls || ''}" data-uid="${card.uid}" style="--cur:${c.color};--soft:${c.soft}"
      ${opts.index !== undefined ? `data-hand-index="${opts.index}"` : ''} tabindex="0" role="button"
      aria-label="${card.name}, cost ${card.cost}, ${c.name}">
    <div class="cost" title="Energy cost">${card.cost}</div>
    <div class="card-name">${card.name}</div>
    ${cardArt(card)}
    <div class="current-line" style="color:${c.color}">${c.shape} ${c.name}${tags ? ` · ${tags}` : ''}</div>
    <div class="card-text">${card.text}</div>
    <div class="card-stats">${stats}</div>
  </div>`;
}

function allyHTML(ally, selectable) {
  const c = CURRENTS[ally.current];
  const hurt = ally.hp < ally.maxHp ? ' hurt' : '';
  return `<div class="ally ${ally.ready ? 'ready' : 'spent'} ${selectable ? 'targetable' : ''}" data-ally-uid="${ally.uid}"
      style="--cur:${c.color};--soft:${c.soft}" tabindex="0" role="button" aria-label="${ally.name} ${ally.atk} attack ${ally.hp} health">
    <div class="ally-shape" style="color:${c.color}">${c.shape}</div>
    <div class="ally-name">${ally.name}</div>
    ${ally.guard ? '<div class="ally-tag">🛡 GUARD</div>' : ally.swift ? '<div class="ally-tag">⚡ SWIFT</div>' : '<div class="ally-tag dim">&nbsp;</div>'}
    <div class="ally-stats"><span class="badge atk">⚔ ${ally.atk}</span><span class="badge hp${hurt}">♥ ${ally.hp}</span></div>
  </div>`;
}

function portraitHTML(side, who, isActive, targetable) {
  const pct = Math.max(0, (side.hp / side.maxHp) * 100);
  const pips = Array.from({ length: Math.max(side.maxEnergy, 1) }, (_, i) =>
    `<span class="pip ${i < side.energy ? 'full' : ''}"></span>`).join('');
  const face = who === 'foe' ? '🦉' : '🧙';
  return `<div class="portrait ${who} ${isActive ? 'active' : ''} ${targetable ? 'targetable' : ''}" data-face="${who}">
    <div class="face">${face}</div>
    <div class="portrait-main">
      <div class="portrait-name">${side.name} <span class="deck-count">🂠 ${side.deck.length} · hand ${side.hand.length}</span></div>
      <div class="life-bar"><div class="life-fill ${pct < 30 ? 'low' : ''}" style="width:${pct}%"></div>
        <span class="life-text">♥ ${side.hp} / ${side.maxHp}</span></div>
      <div class="energy" title="Energy">◆ ${side.energy}/${side.maxEnergy} ${pips}</div>
    </div>
  </div>`;
}

export function render(state, ui) {
  $('#foe-row').innerHTML = `
    ${portraitHTML(state.foe, 'foe', state.active === 'foe', ui.targeting)}
    <div class="foe-hand">${state.foe.hand.map(() => '<div class="card-back">▲●◆■</div>').join('')}</div>
    <div class="intent">👁 Intent: ${state.intent}</div>`;
  $('#foe-board').innerHTML = state.foe.board.length
    ? state.foe.board.map((a) => allyHTML(a, ui.targeting)).join('')
    : '<div class="empty-board">The Keeper\'s side of the table is empty</div>';
  $('#your-board').innerHTML = state.you.board.length
    ? state.you.board.map((a) => allyHTML(a, ui.selectedAlly === a.uid)).join('')
    : '<div class="empty-board">Your allies will stand here — play a card below</div>';
  $('#you-row').innerHTML = portraitHTML(state.you, 'you', state.active === 'you', false);
  $('#hand').innerHTML = state.you.hand.map((card, i) =>
    cardHTML(card, { index: i, cls: `${card.cost > state.you.energy ? 'unaffordable' : 'playable'} ${ui.selectedHand === i ? 'selected' : ''}` })).join('');
  $('#turn-banner').innerHTML = state.winner
    ? (state.winner === 'you' ? '🏆 Victory!' : '💀 Defeat')
    : state.active === 'you'
      ? `☀ Your turn · Round ${state.turn} · Level ${state.level}${ui.hint ? ` — ${ui.hint}` : ''}`
      : '🌙 The Keeper is thinking…';
  $('#log').innerHTML = state.log.map((l) => `<div>${l}</div>`).join('');
  $('#end-turn').disabled = state.active !== 'you' || !!state.winner;
  $('#score').textContent = `Score ♥${state.you.hp} — ♥${state.foe.hp} · Cards played ${state.stats.played} · Resonances ${state.stats.combos}`;
}
