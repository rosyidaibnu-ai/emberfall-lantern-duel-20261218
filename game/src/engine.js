// Emberfall rules engine: pure state transitions, no DOM. The renderer
// reads state; the AI and the player both act through the same functions,
// so a rule can never differ between the two sides of the table.
import { cardById, shuffledDeck, mulberry32 } from './cards.js';

let uid = 1;
const instance = (id) => ({ uid: uid++, cardId: id });

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;

export function newDuel({ seed = 1, difficulty = 'keeper' } = {}) {
  const rng = mulberry32(seed);
  const foeLife = difficulty === 'casual' ? 20 : difficulty === 'grand' ? 28 : 24;
  const state = {
    rng, difficulty, turn: 1, phase: 'player', winner: null,
    log: [], stats: { played: 0, damage: 0, taken: 0, turns: 1 },
    player: makeSide('You', 24, shuffledDeck(rng)),
    foe: makeSide('The Keeper', foeLife, shuffledDeck(rng)),
  };
  drawCards(state, 'player', 4);
  drawCards(state, 'foe', difficulty === 'grand' ? 5 : 4);
  startTurn(state, 'player');
  logLine(state, 'The four lanterns are lit. Your move.');
  return state;
}

function makeSide(name, life, deck) {
  return {
    name, life, maxLife: life, deck, hand: [], board: [],
    mana: 0, maxMana: 0, bonusMana: 0, suitsPlayed: {},
  };
}

export function logLine(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 30);
}

export function drawCards(state, who, n) {
  const side = state[who];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) { hurtHero(state, who, 1, 'an empty deck'); continue; }
    if (side.hand.length < HAND_LIMIT) side.hand.push(instance(side.deck.pop()));
  }
}

export function startTurn(state, who) {
  const side = state[who];
  side.maxMana = Math.min(10, side.maxMana + 1);
  side.mana = Math.min(10, side.maxMana + side.bonusMana);
  side.bonusMana = 0;
  side.suitsPlayed = {};
  for (const c of side.board) {
    c.attacksLeft = c.frozen ? 0 : (hasKeyword(c, 'twin') ? 2 : 1);
    c.frozen = false;
    c.justPlayed = false;
  }
  if (state.turn > 1 || who === 'foe') drawCards(state, who, 1);
}

export const hasKeyword = (creature, kw) => cardById(creature.cardId).keywords?.includes(kw);
export const other = (who) => (who === 'player' ? 'foe' : 'player');

export function canPlay(state, who, handIndex) {
  const side = state[who];
  const held = side.hand[handIndex];
  if (!held || state.winner) return false;
  const card = cardById(held.cardId);
  if (card.cost > side.mana) return false;
  if (card.kind === 'creature' && side.board.length >= BOARD_LIMIT) return false;
  return true;
}

// Spells that need a chosen target return 'needs-target' and wait; the
// caller then calls resolveSpell with the target it picked.
export function needsTarget(card) {
  return card.kind === 'spell' && ['damage', 'freeze-draw', 'buff'].includes(card.effect);
}

export function playCard(state, who, handIndex, target = null) {
  if (!canPlay(state, who, handIndex)) return { ok: false, why: 'cannot play' };
  const side = state[who];
  const held = side.hand[handIndex];
  const card = cardById(held.cardId);
  if (needsTarget(card) && !target) return { ok: false, why: 'needs-target', card };
  side.hand.splice(handIndex, 1);
  side.mana -= card.cost;
  if (who === 'player') state.stats.played++;
  lightLantern(state, who, card.suit);
  if (card.kind === 'creature') {
    const creature = {
      ...held, atk: card.atk, hp: card.hp, maxHp: card.hp,
      attacksLeft: hasKeyword(held, 'rush') ? (hasKeyword(held, 'twin') ? 2 : 1) : 0,
      frozen: false, justPlayed: true,
    };
    side.board.push(creature);
    logLine(state, `${side.name} play${who === 'player' ? '' : 's'} ${card.name} (${card.atk}/${card.hp}).`);
    return { ok: true, creature };
  }
  logLine(state, `${side.name} cast${who === 'player' ? '' : 's'} ${card.name}.`);
  resolveSpell(state, who, card, target);
  return { ok: true };
}

// Two cards of one suit in a turn light that lantern: +1 mana next turn.
function lightLantern(state, who, suit) {
  const side = state[who];
  side.suitsPlayed[suit] = (side.suitsPlayed[suit] || 0) + 1;
  if (side.suitsPlayed[suit] === 2) {
    side.bonusMana += 1;
    logLine(state, `${side.name} light${who === 'player' ? '' : 's'} the ${suit} lantern: +1 mana next turn.`);
  }
}

function resolveSpell(state, who, card, target) {
  const foe = other(who);
  if (card.effect === 'damage' && target) damageTarget(state, who, target, card.amount);
  else if (card.effect === 'all-enemies') {
    for (const c of [...state[foe].board]) damageCreature(state, who, foe, c, card.amount);
  } else if (card.effect === 'freeze-draw' && target?.creature) {
    target.creature.frozen = true;
    target.creature.attacksLeft = 0;
    logLine(state, `${cardById(target.creature.cardId).name} is frozen solid.`);
    drawCards(state, who, 1);
  } else if (card.effect === 'draw') drawCards(state, who, card.amount);
  else if (card.effect === 'buff' && target?.creature) {
    target.creature.atk += card.amount;
    target.creature.hp += card.amount;
    target.creature.maxHp += card.amount;
    logLine(state, `${cardById(target.creature.cardId).name} grows to ${target.creature.atk}/${target.creature.hp}.`);
  } else if (card.effect === 'heal-draw') {
    healHero(state, who, card.amount);
    drawCards(state, who, 1);
  }
  sweepDead(state);
}

export function damageTarget(state, who, target, amount) {
  if (target.hero) hurtHero(state, target.hero, amount, 'a spell');
  else if (target.creature) damageCreature(state, who, target.owner, target.creature, amount);
  sweepDead(state);
}

export function damageCreature(state, fromWho, owner, creature, amount) {
  creature.hp -= amount;
  if (fromWho === 'player' && owner === 'foe') state.stats.damage += amount;
  if (hasKeyword(creature, 'frost')) { /* frost bites back only in combat */ }
}

export function hurtHero(state, who, amount, source) {
  const side = state[who];
  side.life -= amount;
  if (who === 'foe') state.stats.damage += amount;
  if (who === 'player') state.stats.taken += amount;
  logLine(state, `${side.name} take${who === 'player' ? '' : 's'} ${amount} from ${source} (${Math.max(0, side.life)} life left).`);
  checkWinner(state);
}

export function healHero(state, who, amount) {
  const side = state[who];
  side.life = Math.min(side.maxLife, side.life + amount);
}

export function sweepDead(state) {
  for (const who of ['player', 'foe']) {
    const dead = state[who].board.filter((c) => c.hp <= 0);
    for (const c of dead) logLine(state, `${cardById(c.cardId).name} is snuffed out.`);
    state[who].board = state[who].board.filter((c) => c.hp > 0);
  }
  checkWinner(state);
}

function checkWinner(state) {
  if (state.winner) return;
  if (state.foe.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'foe';
}

// Legal attack targets: guard creatures shield everything behind them.
export function legalTargets(state, attackerWho) {
  const foe = other(attackerWho);
  const guards = state[foe].board.filter((c) => hasKeyword(c, 'guard'));
  if (guards.length) return guards.map((creature) => ({ creature, owner: foe }));
  return [
    ...state[foe].board.map((creature) => ({ creature, owner: foe })),
    { hero: foe },
  ];
}

export function attack(state, who, attacker, target) {
  if (state.winner || attacker.attacksLeft <= 0) return { ok: false };
  const legal = legalTargets(state, who);
  const ok = legal.some((t) => (t.hero && target.hero === t.hero) || t.creature === target.creature);
  if (!ok) return { ok: false, why: 'guarded' };
  attacker.attacksLeft--;
  const foe = other(who);
  if (target.hero) {
    hurtHero(state, foe, attacker.atk, cardById(attacker.cardId).name);
  } else {
    const defender = target.creature;
    damageCreature(state, who, foe, defender, attacker.atk);
    damageCreature(state, foe, who, attacker, defender.atk);
    if (hasKeyword(attacker, 'frost') && defender.hp > 0) defender.frozen = true;
    if (hasKeyword(defender, 'frost') && attacker.hp > 0) attacker.frozen = true;
    logLine(state, `${cardById(attacker.cardId).name} strikes ${cardById(defender.cardId).name}.`);
  }
  if (hasKeyword(attacker, 'drain') && attacker.atk > 0) healHero(state, who, attacker.atk);
  sweepDead(state);
  return { ok: true };
}

export function endTurn(state, who) {
  if (who === 'player') {
    state.phase = 'foe';
    startTurn(state, 'foe');
  } else {
    state.turn++;
    state.stats.turns = state.turn;
    state.phase = 'player';
    startTurn(state, 'player');
    logLine(state, `Turn ${state.turn}. Your move.`);
  }
}

// --- The Keeper: a readable opponent. It plays its biggest affordable
// cards, removes your most dangerous creature with spells, trades up where
// it can, and goes for the face when the race favours it.
export function keeperStep(state) {
  const foe = state.foe;
  // 1. Play cards, most expensive first; spells only with a worthwhile target.
  const playable = foe.hand
    .map((held, i) => ({ i, card: cardById(held.cardId) }))
    .filter(({ i }) => canPlay(state, 'foe', i))
    .sort((a, b) => b.card.cost - a.card.cost);
  for (const { card } of playable) {
    const idx = foe.hand.findIndex((h) => h.cardId === card.id);
    if (idx < 0 || !canPlay(state, 'foe', idx)) continue;
    if (card.kind === 'creature') { playCard(state, 'foe', idx); return 'played'; }
    const target = spellTargetFor(state, card);
    if (target !== undefined) { playCard(state, 'foe', idx, target); return 'cast'; }
  }
  // 2. Attack with anything ready.
  const ready = foe.board.find((c) => c.attacksLeft > 0);
  if (ready) {
    attack(state, 'foe', ready, chooseAttackTarget(state, ready));
    return 'attacked';
  }
  return 'done';
}

function spellTargetFor(state, card) {
  const mine = state.player.board;
  if (card.effect === 'damage') {
    if (state.player.life <= card.amount) return { hero: 'player' };
    const kill = mine.filter((c) => c.hp <= card.amount).sort((a, b) => b.atk - a.atk)[0];
    return kill ? { creature: kill, owner: 'player' } : undefined;
  }
  if (card.effect === 'all-enemies') {
    return mine.length >= 2 ? null : undefined;
  }
  if (card.effect === 'freeze-draw') {
    const big = mine.filter((c) => c.atk >= 3).sort((a, b) => b.atk - a.atk)[0];
    return big ? { creature: big, owner: 'player' } : undefined;
  }
  if (card.effect === 'buff') {
    const best = [...state.foe.board].sort((a, b) => b.atk - a.atk)[0];
    return best ? { creature: best, owner: 'foe' } : undefined;
  }
  return null; // draw / heal-draw always worth it
}

function chooseAttackTarget(state, attacker) {
  const targets = legalTargets(state, 'foe');
  const creatures = targets.filter((t) => t.creature);
  const lethal = state.player.life <= attacker.atk && targets.some((t) => t.hero);
  if (lethal) return { hero: 'player' };
  // Trade up: kill something bigger than us and survive, or remove a guard.
  const goodTrade = creatures
    .filter((t) => t.creature.hp <= attacker.atk && (t.creature.atk >= attacker.atk || hasKeyword(t.creature, 'guard')))
    .sort((a, b) => b.creature.atk - a.creature.atk)[0];
  if (goodTrade) return goodTrade;
  if (creatures.length && creatures.every((t) => hasKeyword(t.creature, 'guard'))) {
    return creatures.sort((a, b) => a.creature.hp - b.creature.hp)[0];
  }
  if (targets.some((t) => t.hero)) return { hero: 'player' };
  return creatures[0];
}
