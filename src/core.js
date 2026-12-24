// Shared by every scene: the 320 x 224 screen, 256 colours, dither and noise.
// A colour index is hue * 8 + light. Lighting a pixel only changes its index.
export const SW = 320, SH = 224, GLINT = 255;

export const makeTarget = () => ({ px: new Uint8Array(SW * SH), iz: new Float32Array(SW * SH) }); // iz = 1 / depth

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export const ink = (hue, light, x, y) => {
  const l = Math.floor(light + BAYER[(y & 3) * 4 + (x & 3)]);
  return hue * 8 + (l < 0 ? 0 : l > 7 ? 7 : l);
};

// Up to 31 pairs of [dark, light], squeezed to 15-bit colour.
export function makePalette(hues) {
  const pal = new Uint32Array(256).fill(0xff000000);
  const five = v => { const q = Math.round(v / 255 * 31); return (q << 3) | (q >> 2); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  hues.forEach(([a, b], h) => {
    const A = rgb(a), B = rgb(b);
    for (let l = 0; l < 8; l++) {
      const c = A.map((v, i) => five(v + (B[i] - v) * l / 7));
      pal[h * 8 + l] = 0xff000000 | c[2] << 16 | c[1] << 8 | c[0];
    }
  });
  pal[GLINT] = 0xffffffff;
  return pal;
}

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const noise = (x, y) => {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const ease = t => t * t * (3 - 2 * t);
// Smooth noise. With a period, it wraps around in x.
export function vnoise(x, y, period = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), u = ease(x - ix), v = ease(y - iy);
  const w = i => period ? ((i % period) + period) % period : i;
  const a = noise(w(ix), iy), b = noise(w(ix + 1), iy), c = noise(w(ix), iy + 1), d = noise(w(ix + 1), iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, period = 0, oct = 5) {
  let s = 0, a = 0.5;
  for (let o = 0; o < oct; o++) { s += a * vnoise(x, y + o * 17, period); x *= 2; y *= 2; period *= 2; a /= 2; }
  return s;
}
