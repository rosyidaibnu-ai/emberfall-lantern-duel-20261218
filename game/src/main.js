// Emberfall boot and input: mouse and keyboard drive the same actions.
// The Keeper acts one step at a time on a timer so its choices are readable.
import { cardById } from './cards.js';
import {
  newDuel, playCard, attack, endTurn, keeperStep, legalTargets,
  needsTarget, canPlay, logLine, drawCards,
} from './engine.js';
import { render, showOverlay, hideOverlay, floater, els } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let difficulty = 'keeper';
let state = null;
let ui = freshUi();
let aiTimer = null;

function freshUi() {
  return {
    message: 'Choose a card to play.', selectedHand: -1, selectedAttacker: null,
    targets: null, spellTargets: null, pendingSpell: -1, busy: false,
  };
}

function draw() { render(state, ui); }

function startDuel(seed = (Math.random() * 1e9) | 0) {
  clearTimeout(aiTimer);
  state = newDuel({ seed, difficulty });
  ui = freshUi();
  hideOverlay();
  draw();
}

function showTitle() {
  state = newDuel({ seed: 7, difficulty });
  ui = freshUi();
  stageShowcase();
  draw();
  showOverlay({
    kicker: '▲ Ember · ● Tide · ◆ Grove · ★ Star',
    title: 'EMBERFALL',
    text: 'A card duel against the Keeper of the four lanterns. Play creatures, '
      + 'guard your flame, freeze their giants, and strike twice under the star.',
    main: 'Light the lanterns — play',
    showDifficulty: true,
  });
}

function endOfDuel() {
  const won = state.winner === 'player';
  if (won) sfx.win(); else sfx.lose();
  showOverlay({
    kicker: won ? 'All four lanterns burn for you' : 'Your flame gutters out',
    title: won ? 'VICTORY' : 'DEFEAT',
    text: won
      ? `The Keeper bows over a darkened table. You finished on ${Math.max(0, state.player.life)} life in ${state.stats.turns} turns.`
      : `The Keeper keeps the lanterns — this time. You dealt ${state.stats.damage} damage before the light went out.`,
    stats: `<div><b>${state.stats.turns}</b>turns</div>
      <div><b>${state.stats.played}</b>cards played</div>
      <div><b>${state.stats.damage}</b>damage dealt</div>
      <div><b>${Math.max(0, state.player.life)}</b>life left</div>`,
    main: 'Duel again',
    won,
  });
}

function afterAction() {
  ui.selectedHand = -1; ui.selectedAttacker = null;
  ui.targets = null; ui.spellTargets = null; ui.pendingSpell = -1;
  if (state.winner) { draw(); endOfDuel(); return; }
  ui.message = state.phase === 'player'
    ? 'Play a card, attack with a glowing ally, or end your turn.'
    : 'The Keeper is thinking…';
  draw();
}

function tryPlayHand(index) {
  if (state.phase !== 'player' || ui.busy || state.winner) return;
  const held = state.player.hand[index];
  if (!held) return;
  const card = cardById(held.cardId);
  if (!canPlay(state, 'player', index)) {
    ui.message = card.cost > state.player.mana
      ? `${card.name} costs ${card.cost} mana — you have ${state.player.mana}.`
      : 'Your board is full (5 creatures).';
    draw();
    return;
  }
  if (needsTarget(card)) {
    ui.selectedHand = index;
    ui.pendingSpell = index;
    ui.selectedAttacker = null;
    ui.targets = card.effect === 'buff' ? null : legalTargets(state, 'player');
    ui.spellTargets = card.effect === 'buff'
      ? state.player.board.map((creature) => ({ creature, owner: 'player' }))
      : state.foe.board.map((creature) => ({ creature, owner: 'foe' }));
    ui.message = card.effect === 'buff'
      ? `Choose a friendly creature for ${card.name}.`
      : `Choose a target for ${card.name}.`;
    draw();
    return;
  }
  const before = state.foe.life;
  playCard(state, 'player', index);
  if (card.kind === 'spell') sfx.spell(); else sfx.play();
  if (state.foe.life < before) floater(`-${before - state.foe.life}`);
  afterAction();
}

function resolvePendingSpell(target) {
  const index = ui.pendingSpell;
  const card = cardById(state.player.hand[index].cardId);
  const foeBefore = state.foe.life;
  playCard(state, 'player', index, target);
  sfx.spell();
  if (state.foe.life < foeBefore) floater(`-${foeBefore - state.foe.life}`);
  if (card.effect === 'buff') floater('+2/+2', 'heal');
  afterAction();
}

function clickCreature(owner, creature) {
  if (state.phase !== 'player' || ui.busy || state.winner) return;
  if (ui.pendingSpell >= 0) {
    const pool = [...(ui.spellTargets || [])];
    const hit = pool.find((t) => t.creature === creature);
    if (hit) resolvePendingSpell(hit);
    return;
  }
  if (owner === 'player') {
    if (creature.attacksLeft > 0) {
      ui.selectedAttacker = creature;
      ui.selectedHand = -1;
      ui.targets = legalTargets(state, 'player');
      ui.message = `${cardById(creature.cardId).name} is ready — choose a target.`;
      sfx.click();
      draw();
    } else {
      ui.message = creature.frozen
        ? `${cardById(creature.cardId).name} is frozen and cannot attack.`
        : `${cardById(creature.cardId).name} must wait a turn before attacking.`;
      draw();
    }
    return;
  }
  if (ui.selectedAttacker) {
    const foeBefore = state.foe.life;
    const result = attack(state, 'player', ui.selectedAttacker, { creature, owner: 'foe' });
    if (result.ok) {
      sfx.hit();
      if (state.foe.life < foeBefore) floater(`-${foeBefore - state.foe.life}`);
      afterAction();
    } else {
      ui.message = 'A Guard creature blocks that attack.';
      draw();
    }
  }
}

function clickHero(who) {
  if (state.phase !== 'player' || ui.busy || state.winner || who !== 'foe') return;
  if (ui.pendingSpell >= 0 && ui.targets?.some((t) => t.hero === 'foe')) {
    resolvePendingSpell({ hero: 'foe' });
    return;
  }
  if (ui.selectedAttacker) {
    const before = state.foe.life;
    const result = attack(state, 'player', ui.selectedAttacker, { hero: 'foe' });
    if (result.ok) {
      sfx.hurt();
      floater(`-${before - state.foe.life}`);
      document.getElementById('table').classList.add('shake');
      setTimeout(() => document.getElementById('table').classList.remove('shake'), 450);
      afterAction();
    } else {
      ui.message = 'A Guard creature shields the Keeper — deal with it first.';
      draw();
    }
  }
}

function runKeeper() {
  if (state.winner) { afterAction(); return; }
  ui.busy = true;
  draw();
  const step = () => {
    if (state.winner) { ui.busy = false; afterAction(); return; }
    const action = keeperStep(state);
    if (action === 'played') sfx.play();
    if (action === 'cast') sfx.spell();
    if (action === 'attacked') sfx.hit();
    draw();
    if (action === 'done' || state.winner) {
      ui.busy = false;
      if (!state.winner) {
        endTurn(state, 'foe');
        sfx.draw();
        ui.message = `Turn ${state.turn}. You drew a card — ${state.player.mana} mana to spend.`;
      }
      afterAction();
      return;
    }
    aiTimer = setTimeout(step, 780);
  };
  aiTimer = setTimeout(step, 650);
}

function playerEndsTurn() {
  if (state.phase !== 'player' || ui.busy || state.winner) return;
  ui.selectedHand = -1; ui.selectedAttacker = null; ui.targets = null;
  ui.spellTargets = null; ui.pendingSpell = -1;
  endTurn(state, 'player');
  logLine(state, 'You pass the flame to the Keeper.');
  ui.message = 'The Keeper is thinking…';
  draw();
  runKeeper();
}

// --- wiring -------------------------------------------------------------
els.playerHand.addEventListener('click', (e) => {
  const el = e.target.closest('.card');
  if (el) tryPlayHand(Number(el.dataset.index));
});
for (const [board, owner] of [[els.playerBoard, 'player'], [els.enemyBoard, 'foe']]) {
  board.addEventListener('click', (e) => {
    const el = e.target.closest('.card');
    if (!el) return;
    const creature = state[owner].board.find((c) => c.uid === Number(el.dataset.uid));
    if (creature) clickCreature(owner, creature);
  });
}
els.enemyHero.addEventListener('click', () => clickHero('foe'));
els.endTurn.addEventListener('click', playerEndsTurn);
document.getElementById('restart-btn').addEventListener('click', () => startDuel());
document.getElementById('sound-btn').addEventListener('click', (e) => {
  setMuted(!isMuted());
  e.target.textContent = isMuted() ? 'Sound off' : 'Sound on';
});
document.getElementById('help-btn').addEventListener('click', showTitle);
els.overlayMain.addEventListener('click', () => { sfx.lantern(); startDuel(); });
document.querySelectorAll('#difficulty-row button').forEach((btn) => {
  btn.addEventListener('click', () => {
    difficulty = btn.dataset.diff;
    document.querySelectorAll('#difficulty-row button').forEach((b) => b.classList.toggle('chosen', b === btn));
    sfx.click();
  });
});

document.addEventListener('keydown', (e) => {
  if (!els.overlay.hidden) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startDuel(); }
    return;
  }
  if (e.key >= '1' && e.key <= '8') tryPlayHand(Number(e.key) - 1);
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); playerEndsTurn(); }
  else if (e.key === 'Escape') { ui = freshUi(); draw(); }
  else if (e.key.toLowerCase() === 'm') document.getElementById('sound-btn').click();
  else if (e.key.toLowerCase() === 'r') startDuel();
  else if (e.key.toLowerCase() === 'h') showTitle();
});

// --- screenshot staging: a rich mid-duel table, rendered by the real game --
function stageShowcase() {
  const give = (who, ids) => {
    state[who].hand = ids.map((cardId, i) => ({ uid: 9000 + i + (who === 'foe' ? 500 : 0), cardId }));
  };
  const put = (who, id, atk, hp, extra = {}) => {
    const card = cardById(id);
    state[who].board.push({
      uid: 8000 + state[who].board.length + (who === 'foe' ? 400 : 0),
      cardId: id, atk: atk ?? card.atk, hp: hp ?? card.hp, maxHp: card.hp,
      attacksLeft: who === 'player' ? 1 : 0, frozen: false, justPlayed: false, ...extra,
    });
  };
  state.turn = 6; state.stats.turns = 6; state.stats.played = 9; state.stats.damage = 17;
  state.player.life = 18; state.player.mana = 6; state.player.maxMana = 7;
  state.foe.life = 14; state.foe.mana = 5; state.foe.maxMana = 6;
  state.player.board = []; state.foe.board = [];
  put('foe', 'ash-knight'); put('foe', 'river-heron', 3, 2); put('foe', 'comet-cat');
  put('player', 'briar-stag', 3, 3); put('player', 'lantern-fox'); put('player', 'astral-duellist', 3, 4);
  give('player', ['pyre-drake', 'flare', 'seed-keeper', 'second-tide', 'wish', 'moss-pup']);
  give('foe', ['wildfire', 'deep-warden', 'cinder-imp', 'undertow']);
  state.log = [
    'Turn 6. Your move.',
    'The Keeper plays Comet Cat (2/2).',
    'Astral Duellist strikes River Heron.',
    'You light the ember lantern: +1 mana next turn.',
    'The Keeper takes 3 from Lantern Fox (14 life left).',
  ];
  ui.message = 'Turn 6 — 6 mana. The Pyre Drake is ready, and the Keeper is at 14 life.';
}

function bootShot() {
  state = newDuel({ seed: 11, difficulty: 'keeper' });
  ui = freshUi();
  stageShowcase();
  if (shot === 'title') { showTitle(); return; }
  if (shot === 'win' || shot === 'lose') {
    state.winner = shot === 'win' ? 'player' : 'foe';
    state.foe.life = shot === 'win' ? 0 : 9;
    state.player.life = shot === 'win' ? 11 : 0;
    draw();
    endOfDuel();
    return;
  }
  draw();
}

if (shot) bootShot();
else showTitle();

// Exposed for the local playtest harness only.
window.__emberfall = { get state() { return state; }, startDuel, tryPlayHand, playerEndsTurn, drawCards };
