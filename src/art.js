// The painted parts of the pool scene.
import { SW, SH, ink, noise } from './core.js';

export const PX = 32, PY = 16, PW = 256, PH = 192;   // the water on the screen

export const HUES = [
  // dark -> light
  ['#0a3a5c', '#7fe3e0'], ['#0c426a', '#90ece2'], ['#083252', '#6fd6dc'], ['#0a2c4a', '#55bccb'], // tiles
  ['#06203c', '#3f9db8'],                                                                    // grout
  ['#0a2460', '#5c9fe6'], ['#5a4a3a', '#ffe9a0'], ['#5c2c34', '#ffa884'],                      // mosaic
  ['#4a3a3c', '#f6e2bd'], ['#46363a', '#ecd3ab'], ['#4e3c3a', '#fdeccb'], ['#33262e', '#b8977c'], // deck
  ['#54505e', '#fffdf0'], ['#20283a', '#dfe9ee'],                                            // coping, steel
  ['#5c1420', '#ff7a5e'], ['#6a5a66', '#fffaf0'], ['#123a6a', '#6cc4f0'], ['#6a4410', '#ffd95e'], // ball
];
export const H = { TILE: 0, GROUT: 4, NAVY: 5, GOLD: 6, CORAL: 7, DECK: 8, GAP: 11, COPE: 12, STEEL: 13, RED: 14, WHITE: 15, BLUE: 16, YELLOW: 17 };

// The floor of the pool, in palette indexes. Mosaic pieces are 4 px.
function floor(x, y) {
  const mx = x >> 2, my = y >> 2, dx = mx - 31.5, dy = my - 23.5;
  const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const n = noise(mx, my);
  // an eight-pointed sun inside two rings
  const ray = Math.abs(((a / Math.PI * 4) % 1 + 1.5) % 1 - 0.5) * 2;
  let hue = H.TILE + (noise(x >> 4, y >> 4) * 4 | 0), big = true;
  if (d < 5) { hue = H.GOLD; big = false; }
  else if (d < 6.2) { hue = H.NAVY; big = false; }
  else if (d < 6 + 9 * (1 - ray)) { hue = ray < 0.35 ? H.GOLD : H.CORAL; big = false; }
  else if ((d > 16 && d < 17.3) || (d > 18.5 && d < 19.5)) { hue = H.NAVY; big = false; }
  if (mx === 3 || mx === 60 || my === 3 || my === 44) if (mx >= 3 && mx <= 60 && my >= 3 && my <= 44) { hue = (mx + my) & 1 ? H.NAVY : H.CORAL; big = false; }
  const seam = big ? !(x & 15) || !(y & 15) : !(x & 3) || !(y & 3);
  // it gets deeper, and darker, to the right
  let light = 5.1 - x / PW * 1.7 + (n - 0.5) * (big ? 0.3 : 0.8);
  const wall = Math.min(x, y * 1.0);
  if (wall < 10) light -= (10 - wall) * 0.28;           // shade under the near walls
  if (seam) { if (big) hue = H.GROUT; else light -= 1.2; }
  return ink(hue, light, x, y);
}

function deck(x, y) {
  const ox = Math.max(PX - x, x - (PX + PW - 1), 0), oy = Math.max(PY - y, y - (PY + PH - 1), 0);
  const o = Math.max(ox, oy);
  if (o <= 6) {                                              // the stone rim
    const lit = (x < PX || y < PY) ? (o === 1 ? 2.5 : o === 6 ? 6.5 : 5.6) : (o === 1 ? 6.8 : o === 6 ? 3 : 5.2);
    const along = ox >= oy ? y : x;
    return ink(H.COPE, along % 24 === 0 ? lit - 2 : lit, x, y);
  }
  const row = Math.floor(y / 12), sx = x + (row & 1) * 12;
  if (y % 12 === 0 || sx % 24 === 0) return ink(H.GAP, 3, x, y);
  const id = noise(Math.floor(sx / 24), row);
  let l = 4.6 + id * 1.2 + (noise(x, y) - 0.5) * 0.7;
  if (o === 7 || o === 8) l -= 1.6;
  return ink(H.DECK + (id * 3 | 0), l, x, y);
}

export function buildFloor() {
  const f = new Uint8Array(PW * PH);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) f[y * PW + x] = floor(x, y);
  return f;
}
export function buildScene() {
  const s = new Uint8Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) s[y * SW + x] = deck(x, y);
  return s;
}
