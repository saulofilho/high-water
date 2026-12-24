// All sound: short effects, and the music with its on and off switch.
import { notesAt, play, STEP, STEPS } from './music.js';

let ac, out, wet;
function wake() {
  if (!navigator.userActivation?.hasBeenActive && !ac) return false;   // browsers want a click first
  if (!ac) {
    ac = new AudioContext(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    wet = ac.createBiquadFilter(); wet.frequency.value = 9000; wet.connect(out);
  }
  if (ac.state !== 'running') ac.resume();
  return true;
}

// ---- music ----
let timer = 0, step = 0, next = 0, bus = null;
export const playing = () => !!timer;
export function music(on) {
  if (timer) { clearInterval(timer); timer = 0; bus.gain.setTargetAtTime(0, ac.currentTime, 0.08); const old = bus; setTimeout(() => old.disconnect(), 800); }
  if (!on || !wake()) return;
  bus = ac.createGain(); bus.gain.value = 0.55; bus.connect(wet); next = ac.currentTime + 0.1;
  timer = setInterval(() => {
    if (next < ac.currentTime) next = ac.currentTime + 0.05;             // the tab was asleep
    while (next < ac.currentTime + 1.2) { for (const n of notesAt(step)) play(ac, bus, n, next); step = (step + 1) % STEPS; next += STEP; }
  }, 200);
}
// Under water the music goes dull.
export const muffle = m => { if (ac) wet.frequency.setTargetAtTime(m ? 480 : 9000, ac.currentTime, 0.25); };

// ---- effects ----
function tone(f0, f1, len, vol, type = 'sine', at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
// One drum. Hits near the middle are low and long, near the edge high and short.
export function thump(centre, force) {
  if (!wake()) return;
  const f = 82 + (1 - centre) * 90, len = 0.35 + centre * 0.5, v = 0.4 * Math.min(1, force);
  [1, 1.594, 2.136, 2.296].forEach((m, i) => tone(f * m * 1.25, f * m, len, v * (i ? (1.1 - centre) * 0.35 / i : 0.8)));   // the first four modes of a round skin
}
export function effect(name, v = 1) {
  if (!wake()) return;
  if (name === 'hit') tone(620, 380, 0.09, Math.min(0.3, 0.1 + v * 0.12), 'triangle');
  else if (name === 'wall') tone(300, 210, 0.07, Math.min(0.2, v * 0.1), 'triangle');
  else if (name === 'splash') { tone(180, 60, 0.35, 0.3); tone(900, 200, 0.22, 0.05, 'square'); }
  else if (name === 'gift') [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.16, 0.09, 'square', i * 0.06));
  else if (name === 'goal') (v ? [7, 3, 0] : [0, 4, 7, 12, 16]).forEach((n, i) => tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.22, 0.1, 'square', i * 0.09));
}
