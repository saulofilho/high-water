// 5. The same water as the pool, in a tank you can walk around.
import { makePalette, GLINT, ink, noise, clamp, dither } from '../core.js';
import { Cam, box, tube, draw as drawModel } from '../r3d.js';
import { Water, GW, GH } from '../water.js';
import { surface, ground, hit, orbit, cxOf, cyOf } from '../tank.js';

const HUES = [['#000000', '#000000'], ['#0a3c50', '#8cf0dc'], ['#083048', '#66d0d0'], ['#062238', '#3c98ac'], ['#4c4a50', '#fff4dc'], ['#2c2c38', '#b8ac9c'],
  ['#38343c', '#c8b898'], ['#302c38', '#a89c88'], ['#54161c', '#ff7850'], ['#6a4410', '#ffd860'], ['#14181f', '#6c7480'], ['#ffd45e', '#fffbd0']];
const [, TILE, TILE2, GROUT, RIM, RIMD, SLAB, SLAB2, RED, YEL, IRON, LAMP] = HUES.keys();
const X = 8, Z = 6, DEEP = 3.4, TOP = 0.75, W = 0.55, SCALE = 1 / 2600;

const tank = [
  ...box(-X - W, -DEEP - 0.4, -Z - W, X + W, TOP, -Z, RIMD, RIM), ...box(-X - W, -DEEP - 0.4, Z, X + W, TOP, Z + W, RIMD, RIM),
  ...box(-X - W, -DEEP - 0.4, -Z, -X, TOP, Z, RIMD, RIM), ...box(X, -DEEP - 0.4, -Z, X + W, TOP, Z, RIMD, RIM)];
const float = [...tube(0, -0.35, 0, 0.6, 0.75, 0.3, 10, RED), ...tube(0, 0.3, 0, 0.5, 0.22, 1.3, 8, [YEL, RED]), ...tube(0, 1.3, 0, 0.2, 0.2, 1.65, 6, LAMP).map(f => ({ ...f, glow: 7 }))];

export default function basin() {
  const cam = new Cam({ f: 262, cy: 108 }), water = new Water(), buoy = { x: 76, y: 52, vx: 0, vy: 0 };
  let a = 0.6, spin = 0, drag = null, paddle = true, t = 0, arm = 0;
  const poke = (x, z, k) => { water.push(cxOf(x), cyOf(z), 6, -k); water.push(cxOf(x), cyOf(z), 9, k / 2.25); };
  poke(-3, 1, 3600);
  const inside = (x, z, m) => Math.abs(x) < X + m && Math.abs(z) < Z + m;
  const wet = p => { const h = hit(cam, p); return h && inside(h.x, h.z, 0) ? h : null; };
  return {
    palette: makePalette(HUES), hint: 'Touch the water. Drag outside the tank to walk around it.',
    actions: [{ label: 'Wave maker', on: () => paddle, run: () => { paddle = !paddle; } }],
    tick(keys) {
      t++;
      if (keys.x) spin = keys.x * 0.03; else if (!drag) spin += (0.004 - spin) * 0.05;
      if (!drag || drag.water) a += spin;
      const was = arm; arm += ((paddle ? Math.sin(t * 0.16) * 0.5 : 0) - arm) * 0.3;
      for (let s = 0; s < 3; s++) {
        // the board pushes a whole edge of the tank up and down
        for (let y = 1; y <= GH; y++) for (let x = 1; x <= 5; x++) water.cur[y * Water.stride + x] += (arm - was) * 3800;
        const [gx, gy] = water.slope(buoy.x, buoy.y, 5);
        buoy.vx = (buoy.vx - gx * 0.0003) * 0.98; buoy.vy = (buoy.vy - gy * 0.0003) * 0.98;
        buoy.x += buoy.vx; buoy.y += buoy.vy;
        if (buoy.x < 14 || buoy.x > GW - 8) { buoy.vx *= -0.6; buoy.x = clamp(buoy.x, 14, GW - 8); }
        if (buoy.y < 8 || buoy.y > GH - 8) { buoy.vy *= -0.6; buoy.y = clamp(buoy.y, 8, GH - 8); }
        water.step();
      }
      orbit(cam, a, 17.5, 13, -0.6);
    },
    draw(T) {
      ground(T, cam, -DEEP - 0.4, (x, z, d, sx, sy) => {
        const r = Math.hypot(x, z), id = (Math.floor(x / 3) + Math.floor(z / 3)) & 1, seam = ((x / 3) % 1 + 1) % 1 < 0.05 || ((z / 3) % 1 + 1) % 1 < 0.05;
        const shade = Math.abs(x - 1.4) < X + 1.2 && Math.abs(z - 1.2) < Z + 1.2 ? 2 : 0;
        return ink(id ? SLAB : SLAB2, 6.2 - r * 0.2 - shade - (seam ? 1.5 : 0), sx, sy);
      });
      const sun = [-0.45, 0.75, -0.5];
      drawModel(T, cam, tank, undefined, { sun });
      const px = -X + 0.35 + arm * 0.5;
      drawModel(T, cam, [...box(px - 0.1, -1.4, -Z + 0.1, px + 0.1, 1.5, Z - 0.1, YEL), ...box(-X - 0.5, 1.2, -0.3, px, 1.5, 0.3, IRON), ...box(-X - 0.6, 0.7, -0.7, -X, 1.7, 0.7, IRON)], undefined, { sun });
      const h = water.smooth(buoy.x, buoy.y) * SCALE, [gx, gy] = water.slope(buoy.x, buoy.y, 5);
      const bx = (buoy.x - 63.5) / 8, bz = (buoy.y - 47.5) / 8, tx = gx * 0.004, tz = gy * 0.004;
      drawModel(T, cam, float, ([x, y, z]) => [bx + x - y * tx, h + y + x * tx + z * tz, bz + z - y * tz], { sun });
      surface(T, cam, water, SCALE, inside, (x, y, z, dx, dy, dz, sx, sz, px, py) => {
        // bend the ray, then follow it to the floor or a side of the tank
        const rx = dx * 0.72 - sx * 0.0011, rz = dz * 0.72 - sz * 0.0011, ry = dy * 1.05;
        let k = (-DEEP - y) / ry, wall = 0;
        const kx = ((rx > 0 ? X : -X) - x) / rx, kz = ((rz > 0 ? Z : -Z) - z) / rz;
        if (kx < k) { k = kx; wall = 1; } if (kz < k) { k = kz; wall = 2; }
        const u = (wall === 1 ? z + rz * k : x + rx * k), v = wall ? y + ry * k : z + rz * k;
        const seam = ((u * 1.0) % 1 + 1) % 1 < 0.09 || ((v * 1.0) % 1 + 1) % 1 < 0.09;
        const id = noise(Math.floor(u), Math.floor(v) + wall * 50);
        const curve = (sx + sz) / 360, down = clamp(-(y + ry * k) / DEEP, 0, 1);
        // lamps in the ceiling show up on steep faces
        if (sx + sz > 760 + dither(px, py) * 700) return GLINT;
        return ink(seam ? GROUT : id < 0.5 ? TILE : TILE2, 5.6 - down * 1.5 - (wall ? 0.9 : 0) + id * 0.8 + curve, px, py);
      });
    },
    cursor: p => wet(p) ? 'crosshair' : 'grab',
    down(p) { const h = wet(p); drag = { water: !!h, x: p.x }; if (h) poke(h.x, h.z, 3200); },
    move(p) {
      if (drag.water) { const h = wet(p); if (h) poke(h.x, h.z, 500); return; }
      a -= (p.x - drag.x) * 0.008; spin = 0; drag.x = p.x;
    },
    up() { drag = null; },
  };
}
