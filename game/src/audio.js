// Tiny WebAudio synth: no audio files, every sound is two oscillators and
// an envelope. Created lazily on the first user gesture, as browsers demand.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export const isMuted = () => muted;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  draw: () => tone(620, { type: 'triangle', dur: 0.09, gain: 0.05, slide: 240 }),
  play: () => { tone(330, { type: 'triangle', dur: 0.14, gain: 0.1 }); tone(495, { type: 'triangle', dur: 0.18, gain: 0.08, delay: 0.06 }); },
  spell: () => tone(880, { type: 'sine', dur: 0.3, gain: 0.1, slide: -520 }),
  hit: () => tone(140, { type: 'square', dur: 0.12, gain: 0.09, slide: -70 }),
  hurt: () => tone(196, { type: 'sawtooth', dur: 0.22, gain: 0.08, slide: -90 }),
  lantern: () => [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, gain: 0.07, delay: i * 0.07 })),
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.4, gain: 0.1, delay: i * 0.11 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'sine', dur: 0.45, gain: 0.1, delay: i * 0.16 })),
  click: () => tone(740, { type: 'triangle', dur: 0.05, gain: 0.04 }),
};
