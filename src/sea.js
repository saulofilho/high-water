// Open sea. The surface is two copies of one looping wave table sliding over
// each other. It is drawn like the land in Comanche: every screen column walks
// from near to far and only draws what rises above what is already there.
import { SW, SH, GLINT, dither, ink, clamp, fbm, noise } from './core.js';
import { Cam, box, tube, draw } from './r3d.js';

const N = 128;
const H = new Float32Array(N * N), SX = new Float32Array(N * N), SZ = new Float32Array(N * N);
{ // whole numbers of waves fit in the table, so it repeats without a seam
  const waves = [[1, 4, 0.55, 0], [-2, 5, 0.42, 1.3], [3, 3, 0.25, 4], [2, 9, 0.17, 2.1], [-5, 8, 0.13, 5], [9, 11, 0.07, 0.4], [-13, 9, 0.05, 3], [6, 19, 0.045, 1]];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    let h = 0;
    for (const [a, b, amp, ph] of waves) {
      const s = Math.sin((x * a + z * b) / N * 2 * Math.PI + ph);
      h += amp * (1 - Math.abs(s)) * 1.2 + amp * s * 0.5;     // 1-|sin| makes sharp crests
    }
    H[z * N + x] = h - 0.95;
  }
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    SX[z * N + x] = H[z * N + (x + 1) % N] - H[z * N + (x + N - 1) % N];
    SZ[z * N + x] = H[(z + 1) % N * N + x] - H[(z + N - 1) % N * N + x];
  }
}
function soft(x, z) {
  const fx = Math.floor(x), fz = Math.floor(z), u = x - fx, v = z - fz;
  const x0 = fx & 127, x1 = (fx + 1) & 127, r0 = (fz & 127) * N, r1 = ((fz + 1) & 127) * N;
  return (H[r0 + x0] * (1 - u) + H[r0 + x1] * u) * (1 - v) + (H[r1 + x0] * (1 - u) + H[r1 + x1] * u) * v;
}
// table coordinates of the second, turned and finer layer
const bx = (x, z) => x * 1.9 + z * 0.8, bz = (x, z) => z * 1.9 - x * 0.8;

export class Sea {
  constructor(amp = 1) { this.amp = amp; this.want = amp; this.t = 0; this.wet = new Int8Array(SW * SH); this.depth = new Float32Array(SW * SH); }
  tick() { this.t += 1 / 30; this.amp += (this.want - this.amp) * 0.03; }
  height(x, z) {
    const t = this.t;
    return this.amp * (soft(x + t * 0.8, z + t * 5) + 0.3 * soft(bx(x, z) - t * 3, bz(x, z) + t * 5));
  }

  draw(T, cam, hue, { sunX = 0.5, from = SH } = {}) {
    const { px, iz } = T, { wet, amp, t } = this, sin = cam.s, cos = cam.c;
    wet.fill(-128);
    for (let c = 0; c < SW; c++) {
      const k = (c + 0.5 - cam.cx) / cam.f, dx = sin + cos * k, dz = cos - sin * k;
      let low = from;
      for (let z = 2.5; z < 700 && low > 0; z *= 1.024) {
        const x = cam.x + dx * z, w = cam.z + dz * z, x2 = bx(x, w) - t * 3, z2 = bz(x, w) + t * 5;
        const j = (Math.floor(z2) & 127) * N + (Math.floor(x2) & 127);
        const h = amp * (soft(x + t * 0.8, w + t * 5) + 0.3 * H[j]);
        const y = Math.ceil(cam.cy + cam.f * (cam.y - h) / z);
        if (y >= low) continue;
        const i = (Math.floor(w + t * 5) & 127) * N + (Math.floor(x + t * 0.8) & 127);
        const fade = 1 / (1 + z * 0.012);
        const sx = SX[i] + SX[j] * 0.5, sz = SZ[i] + SZ[j] * 0.5;
        const tilt = (sx * sunX - sz * 0.8) * amp * fade;
        const light = 3 + tilt * 5 + h * 0.8 * fade, far = z / 55;
        const foam = h > 0.75 * amp + 0.12 && noise(i, j >> 1) < (h / amp - 0.7) * 1.3 && amp > 0.4 && z < 160;
        const wob = clamp(sx * 40 * amp, -100, 100) | 0, d = 1 / z;
        for (let r = Math.max(0, y); r < low; r++) {
          const o = r * SW + c, q = dither(c, r);
          px[o] = foam ? ink(hue.FOAM, 3 + light * 0.5, c, r)
            : ink(far + q > 2.4 ? hue.SEA3 : far + q > 1 ? hue.SEA2 : hue.SEA1, light, c, r);
          iz[o] = d; wet[o] = wob;
        }
        low = y;
      }
    }
    this.depth.set(iz);
  }

  // Lay a picture of the mirrored objects on the water, broken up by the waves.
  reflect(T, mirror) {
    for (let y = 0, i = 0; y < SH; y++) for (let x = 0; x < SW; x++, i++) {
      if (this.wet[i] === -128 || T.iz[i] !== this.depth[i]) continue;   // sky, or something in front
      const r = mirror.px[y * SW + clamp(x + (this.wet[i] >> 2), 0, SW - 1)];
      if (r && dither(x, y) < 0.8) T.px[i] = (r & ~7) | Math.max(0, (r & 7) - 2);
    }
  }
}

export const S = { SEA1: 1, SEA2: 2, SEA3: 3, FOAM: 4, SKY1: 5, SKY2: 6, SKY3: 7, CLOUD: 8, SHADE: 9, ROCK: 10, GRASS: 11, WHITE: 12, RED: 13, LAMP: 14, WOOD: 15, DARK: 16, YELLOW: 17, TEAL: 18 };

// A whole turn of sky, one pixel per pixel at f = 200.
export const PANO = 1256;
export function paintSky(rows, { clouds = 0.5, seed = 0, orb = null } = {}) {
  const s = new Uint8Array(PANO * rows);
  const P = 8, dens = (x, y) => {
    const k = 0.35 + 0.65 * y / rows;                                 // flatter near the horizon
    return fbm(x / PANO * P, y / 58 / (1.25 - k * 0.6) + seed, P, 6) + (y / rows - 0.6) * 0.12;
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < PANO; x++) {
    const g = y / rows * 2.2 + dither(x, y) * 0.5;
    let c = ink(g < 0.8 ? S.SKY1 : g < 1.6 ? S.SKY2 : S.SKY3, 1.5 + y / rows * 5, x, y);
    if (orb) {
      const d = Math.hypot(x - orb.x, y - orb.y);
      if (d < orb.r) c = orb.moon && fbm(x / 7, y / 7) > 0.56 ? ink(S.CLOUD, 5, x, y) : GLINT;
      else if (d < orb.r * 4) c = ink(c >> 3, (c & 7) + (1 - d / orb.r / 4) * 4, x, y);
    }
    const d = dens(x, y);
    if (d > clouds) {
      const lit = (d - dens(x + 5, y - 7)) * 22, thick = (d - clouds) * 14;
      if (thick > dither(x, y) * 0.8) c = lit < -0.3 && thick > 1 ? ink(S.SHADE, 4.5 + lit, x, y) : ink(S.CLOUD, 4 + lit * 1.2, x, y);
    }
    s[y * PANO + x] = c;
  }
  return s;
}
export function drawSky(T, sky, rows, yaw, horizon) {
  const x0 = Math.round(yaw / (2 * Math.PI) * PANO);
  for (let y = 0; y < SH; y++) {
    const r = clamp(y + rows - horizon, 0, rows - 1) * PANO;
    for (let x = 0; x < SW; x++) T.px[y * SW + x] = sky[r + (((x + x0 - 160) % PANO) + PANO) % PANO];
  }
  T.iz.fill(0);
}

// ---- things that stand or float in it ----
export function island(seed = 1, r = 16) {
  const out = [], rings = [[1, -2.5], [0.9, 0.8], [0.62, 3.4], [0.34, 5]], n = 11;
  const pt = (k, i) => { const [q, y] = rings[k], a = i % n / n * 2 * Math.PI, w = 0.8 + noise(i % n, seed + k) * 0.45; return [Math.cos(a) * r * q * w, y * (0.75 + noise(i % n + 9, seed) * 0.5), Math.sin(a) * r * q * w * 0.8]; };
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) {
    out.push({ p: [pt(k, i), pt(k, i + 1), pt(k + 1, i + 1)], hue: k === 2 ? S.GRASS : S.ROCK }, { p: [pt(k, i), pt(k + 1, i + 1), pt(k + 1, i)], hue: k ? S.GRASS : S.ROCK });
  }
  out.push({ p: Array.from({ length: n }, (_, i) => pt(3, i)), hue: S.GRASS });
  return out;
}
export const lighthouse = () => [
  ...tube(0, 4, 0, 2.3, 2, 8, 10, S.WHITE, null), ...tube(0, 8, 0, 2, 1.75, 12, 10, S.RED, null), ...tube(0, 12, 0, 1.75, 1.5, 16, 10, S.WHITE),
  ...tube(0, 16, 0, 2.2, 2.2, 16.6, 10, S.DARK), ...tube(0, 16.6, 0, 1.2, 1.2, 18.6, 8, S.LAMP).map(f => ({ ...f, glow: 7 })), ...tube(0, 18.6, 0, 1.7, 0, 20.4, 8, S.RED),
  ...box(3, 4, -2, 8, 6.5, 2, S.WHITE), { p: [[2.6, 6.5, -2.4], [8.4, 6.5, -2.4], [8.4, 8.3, 0], [2.6, 8.3, 0]], hue: S.RED }, { p: [[2.6, 6.5, 2.4], [8.4, 6.5, 2.4], [8.4, 8.3, 0], [2.6, 8.3, 0]], hue: S.RED },
];
export const buoy = hue => [...tube(0, -0.6, 0, 0.75, 0.95, 0.35, 8, S.DARK), ...tube(0, 0.35, 0, 0.7, 0.3, 1.9, 8, hue), ...tube(0, 1.9, 0, 0.28, 0.28, 2.4, 6, S.LAMP).map(f => ({ ...f, glow: 7 }))];

// Place a floating model: the water under four points sets its height and tilt.
export function float(sea, x, z, yaw, long, wide, sink = 0) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const bow = sea.height(x + s * long, z + c * long), stern = sea.height(x - s * long, z - c * long);
  const right = sea.height(x + c * wide, z - s * wide), left = sea.height(x - c * wide, z + s * wide);
  return { x, z, yaw, y: (bow + stern + left + right) / 4 - sink, pitch: Math.atan2(bow - stern, 2 * long), roll: Math.atan2(right - left, 2 * wide) };
}
export function placer({ x, y, z, yaw = 0, pitch = 0, roll = 0 }) {
  const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
  return ([a, b, d]) => {
    const X = a * cr - b * sr, Y1 = b * cr + a * sr, Y = Y1 * cp + d * sp, Z = d * cp - Y1 * sp;
    return [x + X * c + Z * s, y + Y, z + Z * c - X * s];
  };
}
export { Cam, draw as drawModel };
