// One drum. Hits near the middle are low and long, near the edge high and short.
let ac;
export function thump(centre, force) {
  ac ??= new AudioContext(); ac.resume();
  const t = ac.currentTime, f = 82 + (1 - centre) * 90, len = 0.35 + centre * 0.5, vol = ac.createGain();
  vol.gain.setValueAtTime(0.5 * Math.min(1, force), t); vol.gain.exponentialRampToValueAtTime(0.001, t + len); vol.connect(ac.destination);
  // the first four modes of a round skin
  [1, 1.594, 2.136, 2.296].forEach((m, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f * m * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.06);
    g.gain.value = i ? (1.1 - centre) * 0.35 / i : 0.8; o.connect(g).connect(vol); o.start(t); o.stop(t + len);
  });
}
