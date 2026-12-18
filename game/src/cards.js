// The four lantern suits and every card in Emberfall. A card is data only:
// the engine reads `kind`, `atk`, `hp` and the keyword list, so new cards
// never need new rules code.
export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', colour: '#ff7a3c', motto: 'burns bright, burns fast' },
  tide: { name: 'Tide', glyph: '●', colour: '#35c4d8', motto: 'the river remembers' },
  grove: { name: 'Grove', glyph: '◆', colour: '#69c96b', motto: 'roots hold the road' },
  star: { name: 'Star', glyph: '★', colour: '#b78cff', motto: 'twice the light' },
};

// kind: 'creature' stays on the board; 'spell' resolves once and is gone.
// keywords: rush (attack the turn it is played), guard (enemies must attack
// it first), drain (heals your hero for the damage it deals), twin (attacks
// twice), frost (the creature it damages cannot attack next turn).
export const CARD_POOL = [
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', cost: 1, kind: 'creature', atk: 2, hp: 1, keywords: ['rush'], art: 'imp', text: 'Rush. A spark with opinions.' },
  { id: 'lantern-fox', name: 'Lantern Fox', suit: 'ember', cost: 2, kind: 'creature', atk: 3, hp: 2, keywords: [], art: 'fox', text: 'It carries the light ahead of you.' },
  { id: 'ash-knight', name: 'Ash Knight', suit: 'ember', cost: 4, kind: 'creature', atk: 4, hp: 4, keywords: ['guard'], art: 'knight', text: 'Guard. Armour of cooled embers.' },
  { id: 'pyre-drake', name: 'Pyre Drake', suit: 'ember', cost: 6, kind: 'creature', atk: 7, hp: 5, keywords: ['rush'], art: 'drake', text: 'Rush. The roof was never safe.' },
  { id: 'flare', name: 'Sudden Flare', suit: 'ember', cost: 2, kind: 'spell', effect: 'damage', amount: 3, art: 'flare', text: 'Deal 3 damage to any target.' },
  { id: 'wildfire', name: 'Wildfire Waltz', suit: 'ember', cost: 5, kind: 'spell', effect: 'all-enemies', amount: 2, art: 'wildfire', text: 'Deal 2 damage to every enemy creature.' },

  { id: 'pond-sprite', name: 'Pond Sprite', suit: 'tide', cost: 1, kind: 'creature', atk: 1, hp: 3, keywords: ['frost'], art: 'sprite', text: 'Frost. Cold hands, colder welcome.' },
  { id: 'river-heron', name: 'River Heron', suit: 'tide', cost: 3, kind: 'creature', atk: 3, hp: 3, keywords: ['frost'], art: 'heron', text: 'Frost. It waits. So will they.' },
  { id: 'deep-warden', name: 'Deep Warden', suit: 'tide', cost: 5, kind: 'creature', atk: 4, hp: 7, keywords: ['guard', 'frost'], art: 'warden', text: 'Guard, Frost. The gate under the lake.' },
  { id: 'undertow', name: 'Undertow', suit: 'tide', cost: 3, kind: 'spell', effect: 'freeze-draw', amount: 1, art: 'wave', text: 'Freeze an enemy creature. Draw a card.' },
  { id: 'second-tide', name: 'Second Tide', suit: 'tide', cost: 2, kind: 'spell', effect: 'draw', amount: 2, art: 'tidepool', text: 'Draw 2 cards.' },

  { id: 'moss-pup', name: 'Moss Pup', suit: 'grove', cost: 1, kind: 'creature', atk: 1, hp: 2, keywords: ['drain'], art: 'pup', text: 'Drain. Loyal to the last leaf.' },
  { id: 'briar-stag', name: 'Briar Stag', suit: 'grove', cost: 3, kind: 'creature', atk: 3, hp: 4, keywords: ['guard'], art: 'stag', text: 'Guard. Antlers like a fence.' },
  { id: 'old-oak', name: 'The Old Oak', suit: 'grove', cost: 6, kind: 'creature', atk: 5, hp: 9, keywords: ['guard', 'drain'], art: 'oak', text: 'Guard, Drain. Older than the duel.' },
  { id: 'seed-keeper', name: 'Seed Keeper', suit: 'grove', cost: 2, kind: 'creature', atk: 2, hp: 3, keywords: ['drain'], art: 'keeper', text: 'Drain. Every wound is a planting.' },
  { id: 'overgrow', name: 'Overgrow', suit: 'grove', cost: 2, kind: 'spell', effect: 'buff', amount: 2, art: 'vines', text: 'Give a friendly creature +2/+2.' },

  { id: 'comet-cat', name: 'Comet Cat', suit: 'star', cost: 2, kind: 'creature', atk: 2, hp: 2, keywords: ['twin'], art: 'cat', text: 'Twin strike. Nine lives, two claws.' },
  { id: 'astral-duellist', name: 'Astral Duellist', suit: 'star', cost: 4, kind: 'creature', atk: 3, hp: 4, keywords: ['twin'], art: 'duellist', text: 'Twin strike. En garde, twice.' },
  { id: 'nova-serpent', name: 'Nova Serpent', suit: 'star', cost: 7, kind: 'creature', atk: 8, hp: 6, keywords: ['twin'], art: 'serpent', text: 'Twin strike. It eats small suns.' },
  { id: 'starfall', name: 'Starfall', suit: 'star', cost: 4, kind: 'spell', effect: 'damage', amount: 5, art: 'starfall', text: 'Deal 5 damage to any target.' },
  { id: 'wish', name: 'A Small Wish', suit: 'star', cost: 1, kind: 'spell', effect: 'heal-draw', amount: 3, art: 'wish', text: 'Restore 3 life. Draw a card.' },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// A 30-card deck: two copies of the cheap cards, one of the giants, so a
// hand always holds a decision and never only dead weight.
export function buildDeckList() {
  const list = CARD_POOL.map((c) => c.id);
  for (const card of CARD_POOL) if (card.cost <= 3) list.push(card.id);
  return list;
}

export function shuffledDeck(rng) {
  const deck = buildDeckList();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deterministic PRNG so screenshot staging and playtests are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
