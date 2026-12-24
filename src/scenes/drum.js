// 6. The water solver again, but nailed down around a circle: a drum skin.
// Sand jumps when the skin drops away under it.
import { makePalette, ink, noise, fbm, clamp } from '../core.js';
import { Cam, tube, dot, draw as drawModel } from '../r3d.js';
import { Water, GW, GH } from '../water.js';
import { surface, ground, hit, orbit, cxOf, cyOf } from '../tank.js';

const HUES = [['#000000', '#000000'], ['#5a3c30', '#ffe6b8'], ['#4c0f20', '#f05a48'], ['#5c3c10', '#ffd468'], ['#20284c', '#5c9cd0'], ['#381c20', '#c07848'],
  ['#301820', '#a8643c'], ['#1c1418', '#7c5c58'], ['#8a5a20', '#fff0a8']];
const [, SKIN, RED, GOLD, BLUE, PLANK, PLANK2, DARK, SAND] = HUES.keys();
const R = 5.4, SCALE = 1 / 3000;

const body = [...tube(0, -3.6, 0, R * 0.93, R + 0.12, 0, 28, [RED, RED, RED, BLUE], null), ...tube(0, -3.7, 0, R + 0.15, R + 0.15, -3.2, 28, GOLD), ...tube(0, -0.6, 0, R + 0.3, R + 0.3, 0.16, 28, GOLD, null)];
for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * Math.PI; body.push(...tube(Math.cos(a) * (R + 0.35), -3.3, Math.sin(a) * (R + 0.35), 0.1, 0.1, 0, 4, DARK)); }

export default function drum() {
  const cam = new Cam({ f: 250, cy: 104 }), skin = new Water();
  skin.mask = new Uint8Array(skin.cur.length);
  const cr = R * 8;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) skin.mask[Water.at(x, y)] = Math.hypot(x - 63.5, y - 47.5) < cr ? 1 : 0;
  const spill = () => Array.from({ length: 900 }, () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.93; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0, vx: 0, vy: 0, vz: 0, last: 0, k: Math.random() * 3 }; });
  let sand = spill(), a = 0.4, spin = 0.003, drag = null, auto = true, t = 0;
  const strike = (x, z, k, self) => { skin.push(cxOf(x), cyOf(z), 11, -k); self?.sound?.(1 - Math.hypot(x, z) / R, k / 5200); };
  const inside = (x, z, m) => Math.hypot(x, z) < R + m;
  const on = p => { const h = hit(cam, p); return h && inside(h.x, h.z, -0.3) ? h : null; };
  const G = 0.012;
  return {
    palette: makePalette(HUES), hint: 'Hit the drum. Drag outside it to walk around.',
    actions: [{ label: 'Roll', on: () => auto, run: () => { auto = !auto; } }, { label: 'More sand', run: () => { sand = spill(); } }],
    tick(keys) {
      t++;
      if (keys.x) spin = keys.x * 0.03; else if (!drag) spin += (0.003 - spin) * 0.05;
      if (!drag || drag.skin) a += spin;
      if (auto && t % 45 === 1) { const b = t * 0.021; strike(Math.cos(b) * R * 0.45, Math.sin(b) * R * 0.45, 2600); }
      for (let s = 0; s < 4; s++) {
        skin.step();
        for (let i = 0; i < skin.cur.length; i++) skin.cur[i] -= ((skin.cur[i] - skin.old[i]) / 90) | 0;    // skin tires faster than water
      }
      for (const g of sand) {
        const cx = cxOf(g.x), cy = cyOf(g.z), h = skin.smooth(cx, cy) * SCALE, up = clamp(h - g.last, -0.2, 0.2);
        g.last = h; g.vy -= G; g.y += g.vy; g.x += g.vx; g.z += g.vz;
        if (g.y <= h) {
          g.y = h; const kick = Math.max(0, up) * 0.75;
          g.vy = kick > 0.012 ? kick : 0;
          const gx = skin.smooth(cx + 1, cy) - skin.smooth(cx - 1, cy), gz = skin.smooth(cx, cy + 1) - skin.smooth(cx, cy - 1);
          g.vx = g.vx * 0.5 - gx * 0.000022; g.vz = g.vz * 0.5 - gz * 0.000022;
        }
        const d = Math.hypot(g.x, g.z), m = R * 0.95;
        if (d > m) { g.x *= m / d; g.z *= m / d; g.vx *= -0.3; g.vz *= -0.3; }
      }
      orbit(cam, a, 14.5, 9.5, -1.3);
    },
    draw(T) {
      ground(T, cam, -3.7, (x, z, d, sx, sy) => {
        const r = Math.hypot(x, z), n = Math.floor(x / 1.4), seam = ((x / 1.4) % 1 + 1) % 1 < 0.06 || Math.abs(((z / 7 + noise(n, 3)) % 1 + 1) % 1) < 0.012;
        const shade = Math.hypot(x - 1.2, z - 1) < R + 0.9 ? 2.2 : 0;
        return ink(seam ? DARK : noise(n, 1) < 0.5 ? PLANK : PLANK2, 6.4 - r * 0.32 - shade + (fbm(x * 3, z * 0.6, 0, 3) - 0.45) * 2.5, sx, sy);
      });
      const sun = [-0.5, 0.7, -0.5];
      drawModel(T, cam, body, undefined, { sun });
      surface(T, cam, skin, SCALE, inside, (x, y, z, dx, dy, dz, sx, sz, px, py) => {
        const r = Math.hypot(x, z) / R;
        const stain = (fbm(x * 0.9 + 9, z * 0.9 + 9, 0, 4) - 0.47) * 3;
        const ring = Math.abs(r - 0.62) < 0.012 || Math.abs(r - 0.58) < 0.008;
        return ink(ring ? RED : SKIN, 5.4 - r * r * 0.9 + stain + (sx + sz) / 210, px, py);
      });
      for (const g of sand) {
        const c = ink(SAND, 3.5 + g.k, 0, 0);
        if (g.y > g.last + 0.12) dot(T, cam, [g.x, g.last + 0.02, g.z], 1, ink(DARK, 3, 0, 0), 1.004);
        dot(T, cam, [g.x, g.y + 0.04, g.z], 1, c, 1.01);
      }
    },
    cursor: p => on(p) ? 'pointer' : 'grab',
    down(p) { const h = on(p); drag = { skin: !!h, x: p.x }; if (h) { auto = false; strike(h.x, h.z, 5200, this); } },
    move(p) { if (drag.skin) return; a -= (p.x - drag.x) * 0.008; spin = 0; drag.x = p.x; },
    up() { drag = null; },
  };
}
