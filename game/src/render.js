// Rendering: builds the table DOM from engine state. Cards are real DOM so
// text stays crisp at any size; art is inline SVG drawn per suit, so the
// game ships no image files and loads nothing from the network.
import { SUITS, cardById } from './cards.js';
import { hasKeyword } from './engine.js';

const $ = (id) => document.getElementById(id);
export const els = {
  enemyHero: $('enemy-hero-row'), playerHero: $('player-hero-row'),
  enemyHand: $('enemy-hand'), playerHand: $('player-hand'),
  enemyBoard: $('enemy-board'), playerBoard: $('player-board'),
  message: $('message'), log: $('log'), deckCount: $('deck-count'),
  banner: $('turn-banner'), endTurn: $('end-turn'), overlay: $('overlay'),
  overlayTitle: $('overlay-title'), overlayText: $('overlay-text'),
  overlayStats: $('overlay-stats'), overlayMain: $('overlay-main'),
  overlayKicker: $('overlay-kicker'), floaters: $('floaters'),
};

// One simple silhouette per art key, drawn in the suit colour over a
// lantern-glow sky. Shapes, not text, tell the suits apart at a glance.
const ART_SHAPES = {
  imp: '<path d="M50 18 L62 44 L86 34 L70 58 L82 84 L50 70 L18 84 L30 58 L14 34 L38 44 Z"/>',
  fox: '<path d="M22 22 L44 40 L56 40 L78 22 L74 58 L50 84 L26 58 Z"/><circle cx="40" cy="54" r="4"/><circle cx="60" cy="54" r="4"/>',
  knight: '<path d="M50 12 L74 24 L74 52 L50 88 L26 52 L26 24 Z"/><rect x="44" y="34" width="12" height="30"/>',
  drake: '<path d="M14 66 Q34 20 58 30 L88 14 L76 42 Q92 62 66 74 L34 84 Q14 84 14 66Z"/>',
  flare: '<path d="M50 8 L60 38 L92 38 L66 56 L76 88 L50 68 L24 88 L34 56 L8 38 L40 38 Z"/>',
  wildfire: '<path d="M20 88 Q10 50 34 30 Q30 58 46 48 Q44 20 62 8 Q64 40 80 34 Q94 58 82 88 Z"/>',
  sprite: '<circle cx="50" cy="38" r="17"/><path d="M28 88 Q50 52 72 88 Z"/><path d="M20 34 Q6 20 16 8 Q30 16 34 30Z"/><path d="M80 34 Q94 20 84 8 Q70 16 66 30Z"/>',
  heron: '<path d="M30 88 L44 52 L30 30 Q52 8 76 22 L58 34 Q70 58 56 88 Z"/>',
  warden: '<rect x="26" y="26" width="48" height="58" rx="10"/><circle cx="50" cy="48" r="11"/><path d="M50 8 L62 26 L38 26 Z"/>',
  wave: '<path d="M6 62 Q26 30 48 52 Q66 70 94 40 L94 88 L6 88 Z"/><path d="M6 40 Q24 16 44 30" fill="none" stroke-width="7"/>',
  tidepool: '<circle cx="50" cy="52" r="30"/><circle cx="50" cy="52" r="18" opacity=".55"/><circle cx="50" cy="52" r="8" opacity=".8"/>',
  pup: '<circle cx="50" cy="54" r="26"/><path d="M28 40 L18 14 L42 28Z"/><path d="M72 40 L82 14 L58 28Z"/><circle cx="41" cy="50" r="4"/><circle cx="59" cy="50" r="4"/>',
  stag: '<path d="M50 88 L38 52 L20 30 L34 26 L30 8 L46 24 L54 24 L70 8 L66 26 L80 30 L62 52 Z"/>',
  oak: '<rect x="44" y="52" width="12" height="36"/><circle cx="50" cy="36" r="28"/><circle cx="28" cy="48" r="16"/><circle cx="72" cy="48" r="16"/>',
  keeper: '<path d="M50 10 L66 34 L66 88 L34 88 L34 34 Z"/><circle cx="50" cy="52" r="9"/>',
  vines: '<path d="M20 88 Q20 40 50 34 Q84 28 80 8" fill="none" stroke-width="8"/><circle cx="34" cy="52" r="11"/><circle cx="62" cy="34" r="9"/><circle cx="76" cy="64" r="10"/>',
  cat: '<circle cx="50" cy="56" r="24"/><path d="M30 44 L24 16 L46 32Z"/><path d="M70 44 L76 16 L54 32Z"/><path d="M74 74 Q96 66 92 40" fill="none" stroke-width="7"/>',
  duellist: '<path d="M28 88 L46 44 L24 16 L38 10 L54 36 L82 20 L88 30 L58 52 L66 88 Z"/>',
  serpent: '<path d="M16 78 Q44 84 44 58 Q44 34 70 34 L88 20 L84 44 Q58 50 60 70 Q60 92 30 90 Z"/>',
  starfall: '<path d="M64 8 L72 34 L98 34 L77 50 L85 76 L64 60 L43 76 L51 50 L30 34 L56 34 Z"/><path d="M20 88 L44 52" stroke-width="6"/>',
  wish: '<path d="M50 14 L58 40 L86 40 L63 56 L72 84 L50 66 L28 84 L37 56 L14 40 L42 40 Z"/>',
};

export function cardArt(card) {
  const suit = SUITS[card.suit];
  return `<svg viewBox="0 0 100 96" aria-hidden="true">
    <defs><radialGradient id="g-${card.id}" cx="50%" cy="38%">
      <stop offset="0%" stop-color="#fff3c4" stop-opacity="1"/>
      <stop offset="55%" stop-color="${suit.colour}" stop-opacity=".9"/><stop offset="100%" stop-color="#2a2050" stop-opacity="1"/>
    </radialGradient></defs>
    <rect width="100" height="96" fill="url(#g-${card.id})"/>
    <circle cx="50" cy="44" r="30" fill="#fff7d6" opacity=".22"/>
    <g fill="#17122e" stroke="#17122e" stroke-linecap="round">${ART_SHAPES[card.art] || ART_SHAPES.flare}</g>
    <text x="88" y="20" font-size="15" fill="${suit.colour}" text-anchor="middle">${suit.glyph}</text>
  </svg>`;
}

export function cardElement(card, { creature = null, playable = false, selected = false, ready = false, targetable = false, index = -1 } = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('article');
  el.className = 'card' + (playable ? ' playable' : '') + (selected ? ' selected' : '')
    + (ready ? ' ready' : '') + (targetable ? ' targetable' : '')
    + (creature?.frozen ? ' frozen' : '') + (creature?.justPlayed && !ready ? ' resting' : '');
  el.style.setProperty('--suit', suit.colour);
  if (index >= 0) el.dataset.index = index;
  if (creature) el.dataset.uid = creature.uid;
  const stats = card.kind === 'creature'
    ? `<span class="atk" title="Attack">⚔ ${creature ? creature.atk : card.atk}</span>
       <span class="hp${creature && creature.hp < creature.maxHp ? ' hurt' : ''}" title="Health">♥ ${creature ? creature.hp : card.hp}</span>`
    : `<span class="spell-tag">SPELL</span>`;
  const badges = creature
    ? ['guard', 'rush', 'drain', 'twin', 'frost'].filter((k) => hasKeyword(creature, k))
      .map((k) => `<span class="kw">${k}</span>`).join('')
    : '';
  el.innerHTML = `
    <div class="cost" title="Mana cost">${card.cost}</div>
    <div class="card-name">${card.name}</div>
    <div class="art">${cardArt(card)}</div>
    <div class="suit-line"><span class="glyph">${suit.glyph}</span> ${suit.name}${creature?.frozen ? ' · ❄ frozen' : ''}</div>
    <p class="card-text">${card.text}</p>
    <div class="kw-row">${badges}</div>
    <div class="card-stats">${stats}</div>`;
  return el;
}

function heroElement(state, who, targetable) {
  const side = state[who];
  const el = document.createElement('div');
  el.className = 'hero' + (who === 'foe' ? ' foe' : ' you') + (targetable ? ' targetable' : '');
  el.dataset.hero = who;
  const manaPips = Array.from({ length: 10 }, (_, i) =>
    `<i class="${i < side.mana ? 'full' : i < side.maxMana ? 'spent' : ''}"></i>`).join('');
  const lit = Object.entries(side.suitsPlayed).filter(([, n]) => n >= 2).map(([s]) => SUITS[s].glyph).join(' ');
  el.innerHTML = `
    <div class="hero-face">${who === 'foe' ? '♜' : '♞'}</div>
    <div class="hero-info">
      <div class="hero-name">${side.name} ${lit ? `<span class="lit">${lit} lantern lit</span>` : ''}</div>
      <div class="life-bar"><i style="width:${Math.max(0, (side.life / side.maxLife) * 100)}%"></i></div>
      <div class="hero-numbers"><b class="life">♥ ${Math.max(0, side.life)}</b> life
        · <span class="mana">◆ ${side.mana}/${side.maxMana} mana</span>
        · ${side.deck.length} in deck · ${side.hand.length} in hand</div>
      <div class="mana-pips">${manaPips}</div>
    </div>`;
  return el;
}

export function render(state, ui) {
  const myTurn = state.phase === 'player' && !state.winner;
  els.banner.textContent = state.winner
    ? (state.winner === 'player' ? 'Victory!' : 'Defeat')
    : myTurn ? `Turn ${state.turn} — your move` : 'The Keeper is thinking…';
  els.banner.className = myTurn ? 'mine' : 'theirs';
  els.endTurn.disabled = !myTurn || ui.busy;
  els.deckCount.textContent = state.player.deck.length;
  els.message.textContent = ui.message;

  els.enemyHero.replaceChildren(heroElement(state, 'foe', ui.targets?.some((t) => t.hero === 'foe')));
  els.playerHero.replaceChildren(heroElement(state, 'player', false));

  els.enemyHand.replaceChildren(...state.foe.hand.map(() => {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.innerHTML = '<span>✦</span>';
    return back;
  }));

  els.enemyBoard.replaceChildren(...state.foe.board.map((c) =>
    cardElement(cardById(c.cardId), { creature: c, targetable: ui.targets?.some((t) => t.creature === c) })));
  els.playerBoard.replaceChildren(...state.player.board.map((c) =>
    cardElement(cardById(c.cardId), {
      creature: c,
      ready: myTurn && c.attacksLeft > 0,
      selected: ui.selectedAttacker === c,
      targetable: ui.spellTargets?.some((t) => t.creature === c),
    })));

  els.playerHand.replaceChildren(...state.player.hand.map((held, i) => {
    const card = cardById(held.cardId);
    return cardElement(card, {
      index: i,
      playable: myTurn && card.cost <= state.player.mana && (card.kind !== 'creature' || state.player.board.length < 5),
      selected: ui.selectedHand === i,
    });
  }));

  els.log.replaceChildren(...state.log.slice(0, 14).map((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    return li;
  }));
}

export function showOverlay({ kicker, title, text, stats = '', main, showDifficulty = false, won = null }) {
  els.overlay.hidden = false;
  els.overlayKicker.textContent = kicker;
  els.overlayTitle.textContent = title;
  els.overlayTitle.className = won === null ? '' : won ? 'won' : 'lost';
  els.overlayText.textContent = text;
  els.overlayStats.innerHTML = stats;
  els.overlayMain.textContent = main;
  document.getElementById('difficulty-row').style.display = showDifficulty ? 'flex' : 'none';
  document.getElementById('overlay-foot').style.display = showDifficulty ? 'block' : 'none';
}

export function hideOverlay() { els.overlay.hidden = true; }

// Floating damage/heal numbers over the table.
export function floater(text, kind = 'damage') {
  const el = document.createElement('div');
  el.className = `floater ${kind}`;
  el.textContent = text;
  el.style.left = `${38 + Math.random() * 24}%`;
  el.style.top = kind === 'damage' ? '30%' : '62%';
  els.floaters.append(el);
  setTimeout(() => el.remove(), 1400);
}
