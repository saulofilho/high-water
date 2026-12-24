// 1. The pool, seen from above.
import { Water, GW, GH } from '../water.js';
import { Ball, R } from '../ball.js';
import { SW, GLINT, ink, dither, makePalette } from '../core.js';
import { PX, PY, PW, PH, H, HUES, buildFloor, buildScene } from '../art.js';

const clamp = (v, m) => v < 0 ? 0 : v > m ? m : v;
const floor = buildFloor(), stone = buildScene();

// Bend and light a floor picture through the water. Shadows are circles on the floor.
export function paintWater(fb, water, floor, shadows, view) {
  const h = water.cur, S = Water.stride;
  for (let y = 0; y < PH; y++) {
    const cy = y >> 1;
    let out = (y + PY) * SW + PX;
    for (let x = 0; x < PW; x++, out++) {
      const i = Water.at(x >> 1, cy);
      // On odd pixels take the middle of two cells, so cells do not show.
      const e = x < PW - 1 ? x & 1 : 0, s = y & 1 && y < PH - 1 ? S : 0;
      const gx = h[i + 1 + e] - h[i - 1 + e] + h[i + 1 + s] - h[i - 1 + s] >> 5;
      const gy = h[i + S + e] - h[i - S + e] + h[i + S + s] - h[i - S + s] >> 5;

      if (view === 'height') {
        fb[out] = ink(H.TILE + 1, 3.5 + h[i] / 4160, x, y);
        continue;
      }
      // Refraction: a tilted surface shows a different spot of the floor.
      const tx = clamp(x + (gx >> 6), PW - 1), ty = clamp(y + (gy >> 6), PH - 1);
      const px = floor[ty * PW + tx];
      if (view === 'bent') { fb[out] = px; continue; }

      // Light: slopes facing the sun, plus crests acting as a lens (caustics).
      const curve = 4 * h[i] - h[i - 1] - h[i + 1] - h[i - S] - h[i + S];
      let add = (gx + gy) / 480 + curve / 3000;
      for (const s of shadows) if ((tx - s.x) ** 2 + (ty - s.y) ** 2 < s.r * s.r) { add -= 2; break; }
      const level = clamp((px & 7) + Math.floor(add + dither(x, y)), 7);
      fb[out] = gx + gy > 1300 + dither(x, y) * 1100 ? GLINT : (px & ~7) | level;
    }
  }
}
function drawPool(fb, water, ball, view) {
  const x = ball.x * 2, y = ball.y * 2, r = R * 2;
  paintWater(fb, water, floor, [{ x: x + 9, y: y + 12, r: r - 1 }], view);
  if (view !== 'height') drawBall(fb, ball, x, y, r);
}

const STRIPES = [H.RED, H.WHITE, H.BLUE, H.WHITE, H.YELLOW, H.WHITE];
function drawBall(fb, ball, bx, by, r) {
  const X = Math.round(bx), Y = Math.round(by);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = (x * x + y * y) / ((r + 0.3) ** 2);
    if (d > 1) continue;
    const sx = X + x, sy = Y + y;
    if (sx < 0 || sy < 0 || sx >= PW || sy >= PH) continue;
    const z = Math.sqrt(1 - d), u = x / r, v = y / r;
    // The stripes meet at a pole that leans up and to the left.
    const a = Math.atan2(v + 0.3, u + 0.25) + ball.turn;
    const cap = Math.hypot(v + 0.3, u + 0.25) < 0.16;
    const k = ((Math.floor(a / Math.PI * 3) % 6) + 6) % 6;
    const light = 1.2 + 5.6 * Math.max(0, z * 0.62 - u * 0.5 - v * 0.6);
    const shine = Math.hypot(u + 0.42, v + 0.5) < 0.13;
    fb[(sy + PY) * SW + sx + PX] = shine ? GLINT : ink(cap ? H.WHITE : STRIPES[k], light, sx, sy);
  }
}

export default function pool() {
  const water = new Water(), ball = new Ball(88, 34);
  let view = 'final', rain = false, finger = null;
  const cell = p => ({ x: (p.x - PX) / 2, y: (p.y - PY) / 2 });
  const wet = p => p.x >= 0 && p.y >= 0 && p.x < GW && p.y < GH;
  const onBall = p => Math.hypot(p.x - ball.x, p.y - ball.y) < R + 2;
  // A drop digs a dent and piles the same water up around it, so the level holds.
  const drop = (x, y, r = 6, a = -2600) => {
    water.push(x, y, r, a);
    water.push(x, y, r * 1.5, -a / 2.25);
  };
  const look = (label, v) => ({ label, on: () => view === v, run: () => { view = v; } });
  drop(40, 58, 9, -4200);
  return {
    palette: makePalette(HUES),
    hint: 'Touch the water. Drag the ball.',
    actions: [look('Pool', 'final'), look('Refraction only', 'bent'), look('Wave heights', 'height'),
      { label: 'Rain', on: () => rain, run: () => { rain = !rain; } }],
    tick() {
      if (rain && Math.random() < 0.4) drop(Math.random() * GW, Math.random() * GH, 4, -1900);
      for (let i = 0; i < 3; i++) { ball.step(water); water.step(); }
    },
    draw(t) { t.px.set(stone); drawPool(t.px, water, ball, view); },
    cursor: p => onBall(cell(p)) ? 'grab' : wet(cell(p)) ? 'crosshair' : '',
    down(p) { finger = cell(p); if (onBall(finger)) ball.held = finger; else if (wet(finger)) drop(finger.x, finger.y); },
    move(p) {
      const q = cell(p);
      if (ball.held) { ball.held = q; return; }
      // Drag a wake: one small dent per cell travelled.
      const n = Math.min(40, Math.floor(Math.hypot(q.x - finger.x, q.y - finger.y)));
      if (!n) return;
      for (let i = 1; i <= n; i++) {
        const c = { x: finger.x + (q.x - finger.x) * i / n, y: finger.y + (q.y - finger.y) * i / n };
        if (wet(c)) drop(c.x, c.y, 4, -600);
      }
      finger = q;
    },
    up() { finger = null; ball.held = null; },
  };
}
