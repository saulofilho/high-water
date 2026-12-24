// 4. A painted scene over live water. The lake shows the painting upside down,
// and every ripple shifts the spot it reads from.
import { SW, SH, GLINT, makePalette, makeTarget, ink, dither, clamp, noise, fbm, vnoise } from '../core.js';
import { Cam, box, draw as drawModel } from '../r3d.js';
import { Water, GW, GH } from '../water.js';

const HOR = 104, EYE = 6, F = 200;
const HUES = [['#000000', '#000000'], ['#2a3060', '#8f7fb0'], ['#6a5a90', '#e09a9a'], ['#c07a80', '#ffe0a0'], ['#a86a80', '#ffe8c0'], ['#4a4274', '#a87a98'],
  ['#4a4a7c', '#a48cb0'], ['#2c3358', '#7c7096'], ['#141f34', '#4c6468'], ['#0c1624', '#33503e'], ['#2a1a28', '#c08860'], ['#5c4c60', '#fff2d8'],
  ['#5a1c24', '#ff8a4e'], ['#ffc850', '#fff8c8'], ['#0c1c38', '#5a86a0']];
const [, SKY1, SKY2, SKY3, CLOUD, SHADE, FAR, MID, PINE, NEAR, WOOD, SAIL, RED, LAMP, DEEP] = HUES.keys();
const SUN = { x: 206, y: 62 };

function paint() {
  const p = new Uint8Array(SW * HOR);
  const ridge = (x, base, amp, freq, seed) => base - Math.abs(fbm(x / freq, seed, 0, 5) - 0.5) * 2 * amp + vnoise(x / 9, seed) * 3;
  const dens = (x, y) => fbm(x / 70, y / 22 + 5, 0, 6);
  for (let y = 0; y < HOR; y++) for (let x = 0; x < SW; x++) {
    const sd = Math.hypot(x - SUN.x, (y - SUN.y)), glow = Math.max(0, 1 - sd / 90);
    const g = y / HOR * 2.3 + glow * 0.8 + dither(x, y) * 0.5;
    let c = ink(g < 0.9 ? SKY1 : g < 1.8 ? SKY2 : SKY3, 1 + y / HOR * 4.5 + glow * 2, x, y);
    if (sd < 9) c = GLINT;
    const d = dens(x, y);
    if (d > 0.5 && (d - 0.5) * 14 > dither(x, y) && sd > 7) {
      const lit = (d - dens(x + (SUN.x - x) * 0.04, y + 5)) * 20;
      c = lit < -0.2 ? ink(SHADE, 5 + lit, x, y) : ink(CLOUD, 3.5 + lit + glow * 2, x, y);
    }
    const m1 = ridge(x, 88, 44, 90, 3), m2 = ridge(x, 97, 26, 60, 11);
    if (y > m1) { const s = ridge(x + 3, 88, 44, 90, 3) - m1; c = ink(FAR, 3.6 + s * 0.8 + (y - m1) * 0.05 + (fbm(x / 8, y / 5) - 0.5) * 3, x, y); }
    if (y > m2) { const s = ridge(x + 3, 97, 26, 60, 11) - m2; c = ink(MID, 3 + s * 0.7 + (fbm(x / 6, y / 4) - 0.5) * 3, x, y); }
    p[y * SW + x] = c;
  }
  // pines along the shore, back row first
  for (let k = 0; k < 2; k++) for (let i = -2; i < 70; i++) {
    const cx = i * 5 + noise(i, k) * 5, open = Math.abs(cx - 150) / 100, h = (k ? 8 : 6) + noise(i, k + 5) * 12 * clamp(open, 0.25, 1.6);
    for (let y = 0; y < h; y++) {
      const w = (y / h) * (2.5 + h * 0.13) * (0.7 + 0.45 * ((y % 4) / 3)), yy = Math.round(HOR - 1 - h + y);
      for (let x = Math.ceil(cx - w); x <= cx + w; x++) if (x >= 0 && x < SW && yy >= 0) p[yy * SW + x] = ink(k ? NEAR : PINE, 2.6 + (x - cx) / (w + 1) * 2.2, x, yy);
    }
  }
  // a cabin with its lights on
  for (let y = 0; y < 13; y++) for (let x = -9; x <= 9; x++) {
    const X = 62 + x, Y = HOR - 1 - y, roof = y > 6;
    if (roof && Math.abs(x) > (13 - y) * 1.6) continue;
    if (!roof && Math.abs(x) > 7) continue;
    const win = !roof && y > 1 && y < 5 && (Math.abs(x + 3) < 2 || Math.abs(x - 3) < 2);
    p[Y * SW + X] = win ? ink(LAMP, 5, X, Y) : ink(roof ? RED : WOOD, (roof ? 2 : 3) + x * 0.15, X, Y);
  }
  for (let x = 0; x < SW; x++) p[(HOR - 1) * SW + x] = ink(NEAR, 1.5 + vnoise(x / 6, 2) * 2, x, 0);
  return p;
}

function sailboat(hue) {
  const o = [], s = [[-3, 0.7, 0.9], [-1, 1.05, 0.8], [1.5, 0.9, 0.9], [3.6, 0.04, 1.3]];
  for (let i = 0; i < 3; i++) {
    const [x0, w0, h0] = s[i], [x1, w1, h1] = s[i + 1];
    for (const k of [-1, 1]) o.push({ p: [[x0, h0, k * w0], [x1, h1, k * w1], [x1 * 0.85, -0.3, k * w1 * 0.4], [x0 * 0.9, -0.3, k * w0 * 0.5]], hue: WOOD });
    o.push({ p: [[x0, h0, -w0], [x0, h0, w0], [x1, h1, w1], [x1, h1, -w1]], hue: SAIL });
  }
  o.push({ p: [[-3, 0.9, -0.7], [-3, 0.9, 0.7], [-2.7, -0.3, 0.35], [-2.7, -0.3, -0.35]], hue: WOOD });
  o.push(...box(0.35, 0.8, -0.06, 0.47, 9, 0.06, WOOD));
  o.push({ p: [[0.3, 8.7, 0], [0.3, 1.6, 0], [-3.2, 1.7, 0.5]], hue }, { p: [[0.55, 7.8, 0], [0.55, 1.5, 0], [3.4, 1.5, 0.3]], hue: SAIL });
  return o;
}

export default function lake() {
  const bg = paint(), cam = new Cam({ y: EYE, f: F, cy: HOR }), mirror = makeTarget(), water = new Water();
  const boats = [{ x: -8, z: 38, v: 0.018, m: sailboat(RED) }, { x: 15, z: 60, v: -0.012, m: sailboat(SAIL) }];
  let t = 0, last = null, wind = 1;
  // the ripple solver covers the nearest 36 metres of the lake
  const toCell = (x, z) => [64 + x * 3.2, (z - 9) * 2.6];
  const poke = (p, a) => {
    if (p.y < HOR + 12) return;
    const z = EYE * F / (p.y - HOR), x = (p.x - 160) * z / F, [cx, cy] = toCell(x, z);
    if (cy < GH + 3) { water.push(cx, cy, 4, -a); water.push(cx, cy, 6, a / 2.25); }
  };
  const air = (label, w) => ({ label, on: () => wind === w, run: () => { wind = w; } });
  return {
    palette: makePalette(HUES), hint: 'Touch the lake.', actions: [air('Still', 0.25), air('Breeze', 1)],
    tick() {
      t++; water.step(); water.step();
      for (const b of boats) { b.x += b.v * (0.4 + wind); const edge = b.z * 0.9 + 5; if (Math.abs(b.x) > edge) b.x = -Math.sign(b.x) * edge; }
      if (t % 100 === 1) poke({ x: 30 + Math.random() * 260, y: 150 + Math.random() * 60 }, 1300);   // a fish
    },
    draw(T) {
      T.px.set(bg); T.iz.fill(0);
      mirror.iz.fill(0);
      for (let y = HOR; y < SH; y++) mirror.px.set(bg.subarray(Math.max(0, 2 * HOR - 1 - y) * SW, (Math.max(0, 2 * HOR - 1 - y) + 1) * SW), y * SW);
      const at = b => { const r = Math.sin(t / 40 + b.z) * 0.05 * (0.4 + wind), dir = Math.sign(b.v); return ([x, y, z]) => [b.x + x * dir, y + Math.sin(t / 30 + b.x) * 0.06, b.z + z + y * r]; };
      const sun = [0.3, 0.55, -0.75];
      for (const b of boats) drawModel(mirror, cam, b.m, at(b), { sun, mirror: true });
      for (let y = HOR; y < SH; y++) {
        const z = EYE * F / (y - HOR + 0.7), rough = wind * (0.6 + (y - HOR) * 0.035);
        const w1 = Math.sin(z * 1.7 + t * 0.09), near = z < 46;
        for (let x = 0; x < SW; x++) {
          const wx = (x - 160) * z / F;
          let sx = (w1 + Math.sin(wx * 1.1 + z * 2.9 - t * 0.13) + Math.sin(wx * 2.7 - z * 1.3 + t * 0.17) * 0.7) * rough;
          let sz = Math.sin(wx * 0.9 + z * 3.3 + t * 0.11) * rough * 1.1;
          if (near) {
            const [cx, cy] = toCell(wx, z);
            if (cx > 1 && cx < GW - 2 && cy < GH - 2) {
              const h = water.smooth(cx, cy);
              sx += (water.smooth(cx + 1, cy) - h) * 0.045; sz += (water.smooth(cx, cy + 1) - h) * 0.06;
            }
          }
          const q = dither(x, y), ry = clamp(Math.round(y + sz * 1.3 + q - 0.5), HOR, SH - 1), rx = clamp(Math.round(x + sx + q - 0.5), 0, SW - 1);
          const c = mirror.px[ry * SW + rx], deep = (y - HOR) / 120;
          let l = (c & 7) - 0.8 - deep * 1.6 + sz * 0.28;
          // the sun's path: facets that happen to tilt the right way
          const lane = Math.abs(x - SUN.x + sx * 3) / (7 + (y - HOR) * 0.28);
          let out = c === GLINT ? GLINT : ink(deep > q * 1.7 ? DEEP : c >> 3, l + (deep > q * 1.7 ? 1 : 0), x, y);
          const fine = Math.sin(wx * 9 + t * 0.21 + y) + Math.sin(wx * 4.3 - z * 21 - t * 0.17);
          if (lane < 1 && sz / (0.4 + rough * 0.6) + fine * 0.55 + noise(x >> 1, y + (t >> 2) * 31) * 0.7 > 1.1 + lane * 1.3) out = fine > 0.5 || y < 130 ? GLINT : ink(LAMP, 5, x, y);
          T.px[y * SW + x] = out;
        }
      }
      for (const b of [...boats].reverse()) drawModel(T, cam, b.m, at(b), { sun });
    },
    cursor: p => p.y > HOR + 12 ? 'crosshair' : '',
    down(p) { last = p; poke(p, 3000); },
    move(p) { if (Math.hypot(p.x - last.x, p.y - last.y) > 4) { last = p; poke(p, 1000); } }, up() {},
  };
}
