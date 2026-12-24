// 8. From the reef to the night sky in one move. The screen is cut along the
// waterline: the open sea above it, layers of painted reef below.
import { SW, SH, GLINT, makePalette, makeTarget, ink, dither, noise, fbm, vnoise, clamp } from '../core.js';
import { Sea, S, Cam, paintSky, drawSky, drawModel, island, lighthouse, placer } from '../sea.js';

const HUES = [['#000000', '#000000'], ['#040c24', '#4c78a0'], ['#0c1c3c', '#6c94b0'], ['#1c3050', '#88a8b8'], ['#44688c', '#f0f8ff'],
  ['#040818', '#1c3058'], ['#0c1c3c', '#34507c'], ['#1c3458', '#6484a0'], ['#4c6484', '#e8f0f0'], ['#101c38', '#4c6484'],
  ['#080c18', '#4c5868'], ['#0c1820', '#40605c'], ['#2c3850', '#d0dce0'], ['#2c1028', '#a85058'], ['#ffd45e', '#fffbd0'],
  ['#1c1828', '#706868'], ['#04060f', '#2c3444'], ['#5c4010', '#ffcc58'], ['#0c3448', '#48b0b0'],
  ['#0a4464', '#5cbcc4'], ['#0a3460', '#3c94b8'], ['#081c48', '#2c6ca0'], ['#04082c', '#183c74'],           // water, shallow to deep
  ['#3c1040', '#f078a8'], ['#4c1c1c', '#ff9c58'], ['#2c1850', '#a884ec'], ['#0c3830', '#70d088'], ['#1c2844', '#a8b0a0']];
const W1 = 19, W2 = 20, W3 = 21, W4 = 22, PINK = 23, CORAL = 24, VIOLET = 25, WEED = 26, BED = 27;
const LW = 512, LH = 190, FLOOR = 500;

function layer(seed, height, tall, dim) {
  const p = new Uint8Array(LW * LH), top = x => LH - height - (fbm(x / LW * 8, seed, 8, 4) - 0.45) * height * 1.6;
  const put = (x, y, c) => { y = Math.round(y); if (y >= 0 && y < LH) p[y * LW + ((Math.round(x) % LW) + LW) % LW] = c; };
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(noise(i, seed) * LW), y = top(x) + 4, kind = noise(i, seed + 1), hue = [PINK, CORAL, VIOLET, WEED][Math.floor(noise(i, seed + 2) * 4)], s = tall * (0.6 + noise(i, seed + 3) * 0.7);
    if (kind < 0.42) (function branch(x, y, a, len, w, n) {             // staghorn
      for (let k = 0; k < len; k++) { x += Math.cos(a); y += Math.sin(a); for (let j = -w; j <= w; j++) put(x + j, y, ink(hue, 4.6 - dim - j * 0.9 / (w || 1) + (n < 2 ? 1.2 : 0), Math.round(x) + j & 3, y & 3)); }
      if (n) { branch(x, y, a - 0.35 - noise(n, i) * 0.4, len * 0.74, Math.max(0, w - 1), n - 1); branch(x, y, a + 0.35 + noise(i, n) * 0.4, len * 0.74, Math.max(0, w - 1), n - 1); }
    })(x, y, -Math.PI / 2, s * 0.34, 2, 4);
    else if (kind < 0.72) { const r = s * 0.42; for (let yy = -r; yy <= 2; yy++) for (let xx = -r; xx <= r; xx++) { const d = (xx * xx + yy * yy) / r / r; if (d < 1) put(x + xx, y + yy, ink(hue, 5.6 - dim - d * 2 - xx / r * 1.6 + yy / r * -1 + (Math.sin(xx * 0.9 + Math.sin(yy * 0.7) * 2) > 0.4 ? -1.5 : 0), xx & 3, yy & 3)); } }
    else { const r = s * 0.6; for (let yy = -r; yy <= 0; yy++) for (let xx = -r; xx <= r; xx++) { const d = Math.hypot(xx, yy), a = Math.atan2(yy, xx); if (d < r * (0.85 + 0.15 * Math.sin(a * 9)) && (Math.sin(a * 26) > -0.3 || d % 6 < 1.5)) put(x + xx, y + yy, ink(hue, 3.4 - dim + d / r * 2, xx & 3, yy & 3)); } }
  }
  for (let x = 0; x < LW; x++) for (let y = Math.max(0, Math.round(top(x))); y < LH; y++) { const n = fbm(x / 9, y / 6, 0, 4); p[y * LW + x] = ink(BED, 4.6 - dim - (y - top(x)) * 0.05 + (n - 0.5) * 6, x, y); }
  return p;
}
const FISH = ['#  ##  ', '######o', ' ######', '##### #', '#  #   '];

export default function reef() {
  const sea = new Sea(0.55), cam = new Cam({ cy: 100, f: 200 }), mirror = makeTarget(), rows = 100;
  const sky = paintSky(rows, { clouds: 0.52, seed: 70, orb: { x: 172, y: 30, r: 13, moon: true } });
  // a few stars
  for (let i = 0; i < 420; i++) { const o = Math.floor(noise(i, 1) * rows * 0.8) * 1256 + Math.floor(noise(i, 2) * 1256); if (sky[o] >> 3 === S.SKY1 || sky[o] >> 3 === S.SKY2) sky[o] = S.CLOUD * 8 + 3 + (i & 3); }
  const land = [...island(4, 26), ...lighthouse()], isle = placer({ x: -42, y: 0, z: 120 });
  const layers = [{ p: layer(5, 60, 34, 2.2), k: 0.4 }, { p: layer(23, 40, 52, 0.9), k: 0.7 }, { p: layer(61, 14, 66, -0.4), k: 1 }];
  const kelp = Array.from({ length: 9 }, (_, i) => ({ x: i * 57 + noise(i, 7) * 40, h: 90 + noise(i, 8) * 120, k: 0.85 }));
  const fish = Array.from({ length: 34 }, (_, i) => ({ g: i % 3, x: noise(i, 11) * SW, y: 300 + noise(i, 12) * 120, vx: 1, vy: 0, hue: [CORAL, S.YELLOW, VIOLET][i % 3], ph: noise(i, 13) * 6 }));
  const bubbles = [];
  let depth = 470, want = null, t = 0, dir = -1, wait = 90, finger = null, grab = null;
  const MAX = FLOOR + 44;
  return {
    palette: makePalette(HUES), hint: 'Drag up and down to surface and dive.', actions: [], get under() { return depth > 190; }, get depth() { return depth; }, set depth(v) { depth = v; wait = 1e9; },
    tick(keys) {
      t++; sea.tick();
      if (keys.y) { depth -= keys.y * 3; wait = 240; }
      else if (want !== null) depth += (want - depth) * 0.2;
      else if (wait > 0) wait--;
      else { depth += dir * 1.5; if (depth <= 0 || depth >= MAX) { dir = depth <= 0 ? 1 : -1; wait = 150; } }
      depth = clamp(depth, 0, MAX);
      const line = SH + 24 - depth;
      for (const f of fish) {
        const gx = SW / 2 + Math.sin(t * 0.008 + f.g * 2.1) * 190, gy = 345 + f.g * 30 + Math.sin(t * 0.013 + f.g) * 40;
        let ax = (gx + Math.sin(f.ph + t * 0.02) * 46 - f.x) * 0.0016, ay = (gy + Math.cos(f.ph * 2 + t * 0.017) * 28 - f.y) * 0.0022;
        if (finger) { const dx = f.x - finger.x, dy = f.y + line - finger.y, d = Math.hypot(dx, dy) + 1; if (d < 60) { ax += dx / d * 0.35; ay += dy / d * 0.25; } }
        f.vx = clamp((f.vx + ax) * 0.975, -3, 3); f.vy = clamp((f.vy + ay) * 0.95, -1.5, 1.5); f.x += f.vx; f.y += f.vy;
      }
      if (t % 9 === 0) bubbles.push({ x: 90 + noise(t, 4) * 10 + (t % 400 > 200 ? 130 : 0), y: FLOOR - 40, s: 1 + (noise(t, 5) * 3 | 0) });
      for (const b of bubbles) { b.y -= 0.8 + b.s * 0.25; b.x += Math.sin(b.y * 0.09 + b.s) * 0.4; }
      while (bubbles.length && (bubbles[0].y < 0 || bubbles.length > 90)) bubbles.shift();
      cam.y = Math.max(1.1, 4.6 - depth / 60); cam.x = Math.sin(t * 0.002) * 3; cam.aim();
    },
    draw(T) {
      const line = SH + 24 - depth, wave = x => line + Math.sin(x * 0.021 + t * 0.06) * 7 + Math.sin(x * 0.053 - t * 0.09) * 3;
      if (line > -12) {
        drawSky(T, sky, rows, 0.35, cam.cy); sea.draw(T, cam, S);
        // moonlight on the water
        for (let y = cam.cy + 1; y < SH; y++) for (let x = 0; x < SW; x++) { const i = y * SW + x, w = sea.wet[i]; if (w !== -128 && Math.abs(x - 262 + w * 0.6 + 0) < 26 + (y - cam.cy) * 0.5 && w > 5 && noise(x >> 1, y + (t >> 1) * 7) > 0.55) T.px[i] = ink(S.FOAM, 6, x, y); }
        mirror.px.fill(0); mirror.iz.fill(0);
        drawModel(T, cam, land, isle, { dim: 0.6 }); drawModel(mirror, cam, land, isle, { mirror: true, dim: 0.6 }); sea.reflect(T, mirror);
      }
      if (line > SH + 12) return;
      const drift = t * 0.22, { px } = T, cut = Array.from({ length: SW }, (_, x) => Math.max(0, Math.ceil(wave(x))));
      for (let x = 0; x < SW; x++) for (let y = cut[x]; y < SH; y++) {
        const d = y - wave(x), q = dither(x, y);
        if (d < 1.5) { px[y * SW + x] = GLINT; continue; }
        const g = d / 150 + q * 0.6, lean = x + d * 0.45;
        const shaft = Math.max(0, vnoise(lean / 23 + t * 0.006, 3) + vnoise(lean / 9 - t * 0.011, 8) * 0.5 - 0.72) * 6 * Math.max(0, 1 - d / 420);
        const skin = d < 26 ? (1 - d / 26) * 2.5 * vnoise(x / 11 + t * 0.03, d / 4) : 0;
        px[y * SW + x] = ink(g < 0.7 ? W1 : g < 1.5 ? W2 : g < 2.6 ? W3 : W4, 4.6 - Math.max(0, d - 330) / 90 + shaft + skin, x, y);
      }
      const fit = (x, y, c) => { if (x >= 0 && x < SW && y >= 0 && y < SH && y > cut[x] + 1) px[y * SW + x] = c; };
      const stand = (l, i) => {
        const y0 = Math.round(line + FLOOR + 6 + (MAX - depth) * (l.k - 1) * 0.55) - LH;
        for (let y = Math.max(0, y0); y < Math.min(SH, y0 + LH); y++) for (let x = 0; x < SW; x++) { const c = l.p[(y - y0) * LW + ((x + Math.floor(drift * l.k) + i * 90) % LW)]; if (c) fit(x, y, c); }
      };
      stand(layers[0], 0); stand(layers[1], 1);
      for (const k of kelp) for (let h = 0; h < k.h; h++) {
        const y = Math.round(line + FLOOR - 14 - h), X = ((k.x - drift * k.k) % LW + LW) % LW - 40, sway = Math.sin(h * 0.035 - t * 0.035 + k.x) * h * 0.1;
        const w = h % 9 < 5 ? 2 + (h % 9) * 0.5 : 0, s = (Math.floor(h / 9) & 1) ? 1 : -1;
        for (let j = 0; j <= w; j++) fit(Math.round(X + sway + j * s), y, ink(WEED, 3 + h / k.h * 2.5 - j * 0.4, j, y));
      }
      for (const f of fish) FISH.forEach((r, j) => { for (let i = 0; i < 7; i++) {
        const c = r[f.vx < 0 ? 6 - i : i]; if (c === ' ') continue;
        const tail = (f.vx < 0 ? i > 4 : i < 2) ? Math.round(Math.sin(t * 0.4 + f.ph)) : 0;
        fit(Math.round(f.x) + i - 3, Math.round(f.y + line) + j - 2 + (j === 1 || j === 3 ? 0 : 0) + (tail && j !== 2 ? 0 : 0), c === 'o' ? S.DARK * 8 : ink(f.hue, 6.4 - j * 0.9 + tail * 0.8, i, j));
      } });
      for (const b of bubbles) { const x = Math.round(b.x), y = Math.round(b.y + line); if (b.s < 2) fit(x, y, W1 * 8 + 7); else for (const [i, j] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) fit(x + i * (b.s - 1), y + j * (b.s - 1), W1 * 8 + (j < 0 ? 7 : 5)); }
      stand(layers[2], 2);
    },
    cursor: () => 'ns-resize', hover(p) { finger = p; },
    down(p) { grab = { y: p.y, depth }; want = depth; }, move(p) { finger = p; want = clamp(grab.depth - (p.y - grab.y) * 2.4, 0, MAX); }, up() { want = null; grab = null; wait = 300; },
  };
}
