// "Slack Tide", an original loop for a small imaginary sound chip:
// FM voices for bass, pads and lead, a square wave for the ripples, noise for the shaker.
export const BPM = 92, STEP = 60 / BPM / 4, STEPS = 16 * 16;       // 16 bars of sixteenths

const CHORDS = [ // bass note, then the chord, as MIDI numbers
  [38, 57, 61, 66], [35, 57, 62, 66], [43, 59, 62, 66], [45, 57, 59, 64],
  [38, 57, 61, 66], [42, 57, 61, 64], [43, 59, 62, 66], [45, 55, 59, 64],
  [40, 55, 59, 62], [45, 55, 61, 64], [42, 57, 61, 64], [35, 57, 62, 66],
  [43, 59, 62, 66], [42, 57, 61, 64], [40, 55, 59, 62], [45, 57, 62, 64]];
// lead: [step, note, length], two eight-bar halves
const LEAD = [[4, 78, 4], [8, 76, 2], [10, 73, 6], [18, 74, 4], [24, 73, 2], [26, 71, 6], [36, 71, 4], [40, 74, 4], [44, 78, 4], [48, 76, 12],
  [68, 78, 4], [72, 81, 2], [74, 78, 6], [84, 76, 4], [88, 73, 8], [100, 74, 4], [104, 71, 4], [108, 69, 4], [112, 71, 14],
  [130, 71, 2], [132, 74, 4], [136, 79, 8], [146, 76, 2], [148, 73, 4], [152, 69, 8], [162, 69, 2], [164, 73, 4], [168, 76, 8], [178, 74, 14],
  [194, 74, 2], [196, 78, 4], [200, 83, 8], [210, 81, 2], [212, 78, 4], [216, 76, 8], [226, 74, 2], [228, 71, 4], [232, 67, 8], [240, 69, 14]];
const ARP = [1, 2, 3, 2, 1, 3, 2, 3];

// Everything that starts on one step: [voice, midi note, length in steps, volume].
export function notesAt(i) {
  i %= STEPS;
  const bar = i >> 4, s = i & 15, c = CHORDS[bar], out = [];
  if (s === 0) { out.push(['bass', c[0], 7, 0.5]); for (const n of c.slice(1)) out.push(['pad', n, 16, 0.12]); }
  if (s === 7 || s === 10) out.push(['bass', c[0] + (s === 10 ? 7 : 12), 2.5, 0.32]);
  if (s === 14 && bar % 2) out.push(['bass', c[0] + 12, 2, 0.3]);
  if (s % 2 === 0) out.push(['ripple', c[ARP[s >> 1]] + 12 + (bar >= 8 && s % 8 === 6 ? 12 : 0), 1.6, s % 4 ? 0.045 : 0.065]);
  if (s % 4 === 2) out.push(['shaker', 0, 0.5, 0.05]); else if (s % 2 === 1 && bar % 4 === 3) out.push(['shaker', 0, 0.3, 0.025]);
  for (const [at, n, len] of LEAD) if (at === i) out.push(['lead', n, len, 0.17]);
  return out;
}
const hz = n => 440 * 2 ** ((n - 69) / 12);
const FM = { bass: [1, 2.2, 0.12, 0.008], pad: [2, 0.7, 0.9, 0.25], lead: [3, 1.1, 0.35, 0.02] };   // ratio, depth, how fast the bite fades, attack

let hiss = null;
export function play(ac, to, [voice, n, len, vol], t) {
  const end = t + len * STEP, g = ac.createGain(); g.connect(to); g.gain.setValueAtTime(0, t);
  if (voice === 'shaker') {
    if (hiss?.ac !== ac) { const b = ac.createBuffer(1, 4096, ac.sampleRate), d = b.getChannelData(0); let r = 1; for (let i = 0; i < d.length; i++) { r = r >> 1 ^ (r & 1 ? 0xb400 : 0) || 1; d[i] = r & 1 ? 1 : -1; } hiss = { ac, b }; }   // noise from a shift register
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = hiss.b; f.type = 'highpass'; f.frequency.value = 6000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06); s.connect(f).connect(g); s.start(t); s.stop(t + 0.08); return;
  }
  const o = ac.createOscillator(); o.frequency.value = hz(n); o.connect(g);
  if (voice === 'ripple') { o.type = 'square'; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, end); o.start(t); o.stop(end + 0.02); return; }
  const [ratio, depth, fade, attack] = FM[voice], m = ac.createOscillator(), mg = ac.createGain(), tail = end + (voice === 'pad' ? 0.5 : 0.15);
  m.frequency.value = hz(n) * ratio; mg.gain.setValueAtTime(hz(n) * ratio * depth, t); mg.gain.exponentialRampToValueAtTime(hz(n) * ratio * depth * 0.15, t + fade); m.connect(mg).connect(o.frequency);
  if (voice === 'lead' && len > 3) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(14, t + 0.5); v.connect(vg).connect(o.detune); v.start(t); v.stop(tail); }
  g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.linearRampToValueAtTime(vol * 0.65, Math.max(t + attack + 0.01, end)); g.gain.linearRampToValueAtTime(0, tail);
  o.start(t); m.start(t); o.stop(tail); m.stop(tail);
}
