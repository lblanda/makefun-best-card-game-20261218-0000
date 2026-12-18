// cards.js — the four Currents and every card in Ember & Tide.
// Each Current has its own colour AND shape, so suits read at a glance:
// Ember is a red triangle, Tide a blue circle, Gale a teal diamond,
// Root a green square. The counter wheel: Ember burns Root, Root
// stills Gale, Gale scatters Tide, Tide douses Ember (+2 damage).

export const CURRENTS = {
  ember: { name: 'Ember', shape: '▲', color: '#ff5a3c', soft: '#ffd9cf', beats: 'root' },
  tide:  { name: 'Tide',  shape: '●', color: '#2e9bff', soft: '#cfe9ff', beats: 'ember' },
  gale:  { name: 'Gale',  shape: '◆', color: '#18c8b9', soft: '#c8f5f0', beats: 'tide' },
  root:  { name: 'Root',  shape: '■', color: '#58c94e', soft: '#dcf6d4', beats: 'gale' },
};

// kind: 'ally' stands on the table and attacks; 'spell' resolves at once.
// guard allies must be attacked before the duelist behind them.
// swift allies may attack the turn they are played.
export const CARD_POOL = [
  { id: 'cinder-imp',   name: 'Cinder Imp',   current: 'ember', cost: 1, kind: 'ally',  atk: 2, hp: 1, swift: true,  text: 'Swift. Strikes the turn it lands.' },
  { id: 'ash-warden',   name: 'Ash Warden',   current: 'ember', cost: 2, kind: 'ally',  atk: 2, hp: 4, guard: true,  text: 'Guard. Foes must face it first.' },
  { id: 'pyre-knight',  name: 'Pyre Knight',  current: 'ember', cost: 3, kind: 'ally',  atk: 4, hp: 3, text: 'A blade that remembers every fire.' },
  { id: 'flare-burst',  name: 'Flare Burst',  current: 'ember', cost: 2, kind: 'spell', dmg: 3, text: 'Deal 3 damage to any foe.' },
  { id: 'ember-heart',  name: 'Ember Heart',  current: 'ember', cost: 1, kind: 'spell', buff: 2, text: 'Give an ally +2 attack.' },
  { id: 'tide-sprite',  name: 'Tide Sprite',  current: 'tide',  cost: 1, kind: 'ally',  atk: 1, hp: 3, text: 'On play: draw a card.', draw: 1 },
  { id: 'reef-guardian',name: 'Reef Guardian',current: 'tide',  cost: 3, kind: 'ally',  atk: 2, hp: 6, guard: true, text: 'Guard. The reef does not move.' },
  { id: 'wave-rider',   name: 'Wave Rider',   current: 'tide',  cost: 2, kind: 'ally',  atk: 3, hp: 2, swift: true, text: 'Swift. Rides in on the swell.' },
  { id: ' undertow'.trim(), name: 'Undertow', current: 'tide',  cost: 2, kind: 'spell', dmg: 2, draw: 1, text: 'Deal 2 damage. Draw a card.' },
  { id: 'still-water',  name: 'Still Water',  current: 'tide',  cost: 1, kind: 'spell', heal: 4, text: 'Restore 4 life to you.' },
  { id: 'gale-dancer',  name: 'Gale Dancer',  current: 'gale',  cost: 2, kind: 'ally',  atk: 3, hp: 2, swift: true, text: 'Swift. Two steps ahead of you.' },
  { id: 'storm-herald', name: 'Storm Herald', current: 'gale',  cost: 4, kind: 'ally',  atk: 5, hp: 4, text: 'On play: 1 damage to all foes.', aoe: 1 },
  { id: 'sky-lookout',  name: 'Sky Lookout',  current: 'gale',  cost: 1, kind: 'ally',  atk: 1, hp: 2, text: 'On play: draw a card.', draw: 1 },
  { id: 'crosswind',    name: 'Crosswind',    current: 'gale',  cost: 1, kind: 'spell', dmg: 2, text: 'Deal 2 damage to any foe.' },
  { id: 'second-wind',  name: 'Second Wind',  current: 'gale',  cost: 2, kind: 'spell', draw: 2, text: 'Draw two cards.' },
  { id: 'moss-brute',   name: 'Moss Brute',   current: 'root',  cost: 3, kind: 'ally',  atk: 3, hp: 5, text: 'Slow, patient, immovable.' },
  { id: 'thorn-sentry', name: 'Thorn Sentry', current: 'root',  cost: 2, kind: 'ally',  atk: 1, hp: 5, guard: true, text: 'Guard. Thorns answer every touch.' },
  { id: 'seed-runner',  name: 'Seed Runner',  current: 'root',  cost: 1, kind: 'ally',  atk: 2, hp: 2, text: 'Carries spring in its pockets.' },
  { id: 'overgrowth',   name: 'Overgrowth',   current: 'root',  cost: 2, kind: 'spell', buffHp: 3, text: 'Give an ally +3 health.' },
  { id: 'root-snare',   name: 'Root Snare',   current: 'root',  cost: 3, kind: 'spell', dmg: 4, text: 'Deal 4 damage to any foe.' },
];

// A 24-card deck: the pool plus a second copy of the cheap, flexible cards.
export function buildDeck(rng) {
  const extra = ['cinder-imp', 'tide-sprite', 'crosswind', 'seed-runner'];
  const ids = [...CARD_POOL.map((c) => c.id), ...extra];
  const deck = ids.map((id, i) => ({ ...CARD_POOL.find((c) => c.id === id), uid: `${id}-${i}` }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function counterBonus(attackerCurrent, defenderCurrent) {
  return CURRENTS[attackerCurrent]?.beats === defenderCurrent ? 2 : 0;
}
