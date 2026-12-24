// 7. Two gates that open onto each other. The rooms are drawn one screen column
// at a time. When a column's ray reaches a gate it is carried to the other gate
// and keeps going, drawing only inside the opening. That is all the recursion.
import { SW, SH, GLINT, makePalette, ink, noise, clamp, dither, vnoise, text } from '../core.js';

// 0-3 rooms, 5 the vault, 4 the terrace, G a grille you can see through, D the shutter.
export const MAP = [
  '##################',
  '#0000#1111111#555#',
  '#0000#1111111G555#',
  '#0000011111#1#555#',
  '#0000#1111111#####',
  '###0##1111111#####',
  '#222####1#########',
  '#2222222233#3#444#',
  '#222####33333D444#',
  '#222# ##33#33#444#',
  '##### ##33333#####',
  '      ############'];
const HUES = [['#000000', '#000000'], ['#382028', '#d08a58'], ['#1c2c3c', '#6cb0a8'], ['#2c2440', '#a884b8'], ['#3c2c20', '#d8b070'], ['#24242e', '#a09a94'],
  ['#143c4c', '#a8f0d8'], ['#1c1018', '#7c5048'], ['#10386c', '#60d0ff'], ['#6c2408', '#ffa040'], ['#5c4a50', '#fff0d8'], ['#201a22', '#70606c'], ['#1c3c2c', '#8cc070']];
const [, BRICK, TEAL, PLUM, OCHRE, STONE, SKY, WOOD, BLUE, ORANGE, TRIM, DIM, LEAF] = HUES.keys();
const TOP = 0.85, EYE = 0.5, F = 185, CY = 112, WIDE = 0.4;       // heights are measured from the eye
const N = 64;

const cellAt = (x, y) => MAP[y]?.[x];
const wall = (x, y) => { const c = MAP[Math.floor(y)]?.[Math.floor(x)]; return c === undefined || c === '#' || c === ' '; };
const room = (x, y) => { const c = MAP[y][x]; return c === '5' ? 2 : +c; };

function texture(fn) { const t = new Float32Array(N * N * 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [h, l] = fn(x, y); t[(y * N + x) * 2] = h; t[(y * N + x) * 2 + 1] = l; } return t; }
const plain = main => texture((x, y) => {                         // y runs from ceiling to floor
  if (y < 5) return [TRIM, y === 4 ? 2 : 5];
  if (y > 43) { const p = x % 16; return y === 44 ? [WOOD, 7] : p === 0 ? [WOOD, 1] : p === 1 ? [WOOD, 5.5] : [WOOD, 3.4 + vnoise(x / 2, y / 9) * 1.4]; }
  if (x < 4 || x > 59) return [STONE, x === 3 || x === 60 ? 1.5 : 4 + noise(x, y >> 3) * 1.2 - (y % 13 === 0 ? 2 : 0)];
  const row = y >> 2, bx = (x + (row & 1) * 4) >> 3;
  if (main === BRICK && (y % 4 === 0 || (x + (row & 1) * 4) % 8 === 0)) return [main, 1.6];
  return [main, main === BRICK ? 3.4 + noise(bx, row) * 1.8 : 4 + (Math.abs((x % 14) - 7) + Math.abs((y % 14) - 7) === 6 ? -1.4 : 0) + noise(x, y) * 0.5];
});
const glass = main => { const base = plain(main); return texture((x, y) => {
  const cx = x - 31.5, top = 22 - Math.sqrt(Math.max(0, 16 * 16 - cx * cx)), i = (y * N + x) * 2;
  if (Math.abs(cx) < 16 && y > top && y < 42) {
    if (Math.abs(cx) > 14 || y < top + 2 || y > 40) return [TRIM, 5];
    if (Math.abs(cx) < 1 || y % 11 === 0) return [TRIM, 3.5];
    const sea = y > 32; return sea ? [TEAL, 4 + noise(x >> 1, y) * 3] : [SKY, 4.5 + (vnoise(x / 6, y / 3) > 0.55 ? 2.5 : 0) + (y - 20) * 0.05];
  }
  return [base[i], base[i + 1]];
}); };
// The niche that holds the seal, and the plate by the shutter that wants it.
const niche = (main, full, plate) => { const base = plain(main); return texture((x, y) => {
  const dx = x - 31.5, dy = y - 28, d = Math.hypot(dx, dy), i = (y * N + x) * 2;
  if (d < 11 && full) { const a = Math.atan2(dy, dx), wave = Math.abs(dy - Math.sin(dx * 0.6) * 2.2); return d > 9 ? [OCHRE, 7] : wave < 1.3 ? [TEAL, 6.5] : [OCHRE, 5 - (dx + dy) / 9 + Math.cos(a * 8) * 0.4]; }
  if (d < 13) return [d > 11 ? STONE : DIM, d > 11 ? 6 : 0.6 + (dx + dy) / 14];
  if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return [plate ? STONE : TRIM, 5 - (dx + dy) / 18 - (Math.abs(dx) > 14.5 || Math.abs(dy) > 14.5 ? 2 : 0)];
  return [base[i], base[i + 1]];
}); };
const NICHE = [niche(PLUM, false), niche(PLUM, true)], PLATE = [niche(OCHRE, false, true), niche(OCHRE, true, true)];
const SEAL = { cx: 16, cy: 2, nx: -1, ny: 0 }, LOCK = { cx: 12, cy: 7, nx: -1, ny: 0 };
const WALLS = [BRICK, TEAL, PLUM, OCHRE].map(plain), GLASS = [BRICK, TEAL, PLUM, OCHRE].map(glass);

// Walk the grid from (x, y) in the open cell (cx, cy) until a wall is hit.
// With see, it also stops at the grille and the shutter, which are only partly there.
const blocks = (c, see) => c === undefined || c === '#' || c === ' ' || (see && (c === 'G' || c === 'D'));
export function trace(x, y, dx, dy, cx, cy, see = true) {
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(1 / dx), ay = Math.abs(1 / dy);
  let tx = (dx > 0 ? cx + 1 - x : x - cx) * ax, ty = (dy > 0 ? cy + 1 - y : y - cy) * ay;
  for (let k = 0; k < 64; k++) {
    if (tx < ty) { if (blocks(cellAt(cx + sx, cy), see)) return { t: tx, cx, cy, nx: -sx, ny: 0, kind: cellAt(cx + sx, cy) }; cx += sx; tx += ax; }
    else { if (blocks(cellAt(cx, cy + sy), see)) return { t: ty, cx, cy, nx: 0, ny: -sy, kind: cellAt(cx, cy + sy) }; cy += sy; ty += ay; }
  }
  return { t: 64, cx, cy, nx: 1, ny: 0 };
}
// A gate hangs on the wall behind the open cell (cx, cy); n points into the room.
const mid = g => [g.cx + 0.5 - g.nx * 0.5, g.cy + 0.5 - g.ny * 0.5];
const same = (g, h) => g.cx === h.cx && g.cy === h.cy && g.nx === h.nx && g.ny === h.ny;
export const along = (g, x, y) => { const [mx, my] = mid(g); return (x - mx) * -g.ny + (y - my) * g.nx; };
// Going in through a comes out of b.
export function carry(a, b, x, y, dx, dy) {
  const [ax, ay] = mid(a), [bx, by] = mid(b);
  const turn = (vx, vy) => { const n = -(vx * a.nx + vy * a.ny), s = -(vx * -a.ny + vy * a.nx); return [b.nx * n - b.ny * s, b.ny * n + b.nx * s]; };
  const [px, py] = turn(x - ax, y - ay), [qx, qy] = turn(dx, dy);
  return [bx + px, by + py, qx, qy];
}
const arch = s => 0.02 + Math.sqrt(Math.max(0, WIDE * WIDE - s * s)) * 1.15;    // top of the opening above the eye

export default function gates() {
  const me = { x: 2.5, y: 2.3, a: 0 }, A = { cx: 4, cy: 1, nx: -1, ny: 0 }, B = { cx: 1, cy: 2, nx: 1, ny: 0 };
  let deep = 8, stick = null, t = 0, seal = 0, lift = 0, say = '', sayFor = 0;   // seal: 0 in the vault, 1 with you, 2 in the lock
  const shut = (x, y) => { const c = cellAt(Math.floor(x), Math.floor(y)); return wall(x, y) || c === 'G' || (c === 'D' && lift < 0.75); };
  const shout = (s, n = 200) => { say = s; sayFor = n; };
  // Open sea and sky beyond the terrace, found from the direction alone.
  const vista = (r, dx, dy, c) => {
    const up = (CY - r) / F, a = Math.atan2(dy, dx);
    if (up > 0) { const cloud = vnoise(a * 7 + t * 0.0006, up * 16) * 0.65 + vnoise(a * 19, up * 40) * 0.35; return cloud > 0.56 ? ink(TRIM, 3.5 + (cloud - 0.5) * 16, c, r) : ink(SKY, 6.6 - up * 6, c, r); }
    const z = 1 / Math.max(0.004, -up), w = Math.sin(z * 2.1 + a * 9 + t * 0.03) + vnoise(a * 60 + z, z * 2 - t * 0.03) * 2.4;
    return w > 2.7 ? GLINT : ink(TEAL, 3 + w * 0.9 - up * 1.5, c, r);
  };
  const other = g => g === A ? B : A, gateAt = h => same(h, A) ? A : same(h, B) ? B : null;

  function column(T, c, k) {
    const { px } = T, fx = Math.cos(me.a), fy = Math.sin(me.a);
    let x = me.x, y = me.y, dx = fx - fy * k, dy = fy + fx * k, cx = Math.floor(x), cy = Math.floor(y), gone = 0, top = 0, bot = SH, tint = 0;
    for (let level = 0; ; level++) {
      const h = trace(x, y, dx, dy, cx, cy), d = Math.max(0.02, gone + h.t), hx = x + dx * h.t, hy = y + dy * h.t;
      const yT = Math.ceil(CY - F * TOP / d), yB = Math.ceil(CY + F * EYE / d);
      for (let r = Math.max(top, yB); r < bot; r++) {
        const q = F * EYE / (r + 0.5 - CY), s = q - gone, X = x + dx * s, Y = y + dy * s, ix = Math.floor(X), iy = Math.floor(Y);
        const id = MAP[iy]?.[ix], u = X - ix, v = Y - iy, chk = (Math.floor(u * 2) + Math.floor(v * 2)) & 1, seam = (u * 2) % 1 < 0.05 || (v * 2) % 1 < 0.05;
        const hue = id === '4' ? (Math.floor(Y * 5) & 1 ? WOOD : OCHRE) : id === 'G' || id === 'D' ? STONE : id === '5' ? chk ? PLUM : STONE : id === '0' ? chk ? WOOD : STONE : id === '1' ? chk ? TRIM : TEAL : id === '2' ? chk ? PLUM : DIM : chk ? OCHRE : LEAF;
        px[r * SW + c] = ink(hue, 4.8 - q * 0.42 - (seam ? 1.6 : 0) - tint, c, r);
      }
      for (let r = top, e = Math.min(bot, yT); r < e; r++) {
        const q = F * TOP / (CY - r - 0.5), s = q - gone, X = x + dx * s, Y = y + dy * s, u = ((X * 2) % 1 + 1) % 1, v = ((Y * 2) % 1 + 1) % 1;
        const over = cellAt(Math.floor(X), Math.floor(Y));
        if (over === '4' || (over === '#' && cellAt(h.cx, h.cy) === '4')) { px[r * SW + c] = vista(r, dx, dy, c); continue; }
        px[r * SW + c] = ink(DIM, 3.6 - q * 0.35 + (u < 0.12 || v < 0.12 ? 1.5 : 0) - tint, c, r);
      }
      const side = h.ny ? 0 : 0.8, u = h.nx ? hy - Math.floor(hy) : hx - Math.floor(hx), rm = room(h.cx, h.cy);
      if (h.kind === 'G' || h.kind === 'D') {                     // partly there: draw it, then keep going behind it
        let e2 = Math.min(bot, yB), done = true;
        if (h.kind === 'G') done = ((u * 7) % 1) < 0.26;
        else { const yS = Math.ceil(CY + F * (EYE - lift * (TOP + EYE)) / d); done = yS >= e2; e2 = Math.min(e2, yS); }
        if (h.kind === 'D' || done) for (let r = Math.max(top, yT); r < e2; r++) {
          const v = (r + 0.5 - (CY - F * TOP / d)) / (F * (TOP + EYE) / d) + (h.kind === 'D' ? lift : 0), rib = (v * 11) % 1;
          px[r * SW + c] = h.kind === 'G' ? ink(DIM, 6.4 - ((u * 7) % 1) * 14 - d * 0.3, c, r) : ink(rib < 0.12 ? DIM : BLUE, (rib < 0.12 ? 1 : 3 + rib * 2) - d * 0.35, c, r);
        }
        if (done) return h;
        if (h.kind === 'D') top = Math.max(top, e2, Math.max(0, yT));
        cx = h.cx - h.nx; cy = h.cy - h.ny; x = hx; y = hy; gone += h.t; continue;
      }
      const terrace = cellAt(h.cx, h.cy) === '4';
      const tex = same(h, SEAL) ? NICHE[seal ? 0 : 1] : same(h, LOCK) ? PLATE[seal === 2 ? 1 : 0] : ((h.cx + h.cy * 3) % 2 === 0 ? GLASS : WALLS)[rm] || WALLS[0], tu = Math.min(63, u * N | 0);
      const g = gateAt(h), s = g ? along(g, hx, hy) : 1, open = g && Math.abs(s) < WIDE;
      const yA = open ? Math.ceil(CY - F * arch(s) / d) : SH, span = F * (TOP + EYE) / d;
      const e = Math.min(bot, yB, open ? yA : SH);
      for (let r = Math.max(top, yT); r < e; r++) {
        const v = (r + 0.5 - (CY - F * TOP / d)) / span, up = TOP - v * (TOP + EYE);
        if (g && Math.abs(s) < WIDE + 0.06 && up < Math.max(0.02, 0.02 + Math.sqrt(Math.max(0, (WIDE + 0.06) ** 2 - s * s)) * 1.15)) {
          px[r * SW + c] = ink(g === A ? BLUE : ORANGE, 5.2 + Math.sin(t * 0.1 + up * 14) * 1.3 - level * 0.2, c, r); continue;
        }
        if (terrace && !(h.nx === 1 && h.cx === 14)) {               // a low wall, then the sea
          px[r * SW + c] = up > -0.12 ? vista(r, dx, dy, c) : ink(up > -0.17 ? TRIM : STONE, (up > -0.17 ? 6 : 4 + noise(tu >> 3, v * 20 | 0)) - side * 0.6 - d * 0.3, c, r);
          continue;
        }
        const i = (clamp(v * N | 0, 0, 63) * N + tu) * 2;
        px[r * SW + c] = ink(tex[i], tex[i + 1] + 0.6 - side - d * 0.4 - tint, c, r);
      }
      if (!open) return h;
      top = Math.max(top, yA); bot = Math.min(bot, yB);
      if (top >= bot) return h;
      if (level >= deep) { for (let r = top; r < bot; r++) px[r * SW + c] = ink(g === A ? BLUE : ORANGE, 2 + Math.sin(r * 0.5 + t * 0.2) * 1.5, c, r); return h; }
      const o = other(g);
      [x, y, dx, dy] = carry(g, o, hx, hy, dx, dy);
      cx = o.cx; cy = o.cy; gone += h.t; tint += 0.12;
    }
  }

  function walk(dx, dy) {
    const r = 0.18;
    for (const [mx, my] of [[dx, 0], [0, dy]]) {
      if (!mx && !my) continue;
      const x = me.x + mx, y = me.y + my, sx = Math.sign(mx), sy = Math.sign(my);
      if (shut(x + sx * r, y + sy * r)) {
        const g = gateAt({ cx: Math.floor(me.x), cy: Math.floor(me.y), nx: -sx, ny: -sy });
        if (!g || Math.abs(along(g, x, y)) > WIDE - 0.1) continue;
        if (wall(x, y)) {
          const o = other(g), [X, Y, c, s] = carry(g, o, x, y, Math.cos(me.a), Math.sin(me.a));
          me.x = X + o.nx * 1e-4; me.y = Y + o.ny * 1e-4; me.a = Math.atan2(s, c);
          return;
        }
      }
      me.x = x; me.y = y;
    }
  }
  function hang(p) {                                             // move the orange gate to the wall under the finger
    const scratch = { px: new Uint8Array(SW * SH) };
    let h = null;
    for (const off of [0, 1, -1, 2, -2, 4, -4, 7, -7, 10, -10]) if ((h = column(scratch, 0, (p.x + off - SW / 2) / F)).kind !== 'G') break;   // slip past a bar
    if (h && h.kind === '#' && /[01235]/.test(cellAt(h.cx, h.cy)) && !gateAt(h) && !same(h, SEAL) && !same(h, LOCK)) Object.assign(B, { cx: h.cx, cy: h.cy, nx: h.nx, ny: h.ny });
  }
  const depth = (label, n) => ({ label, on: () => deep === n, run: () => { deep = n; } });
  return {
    fps: 60, palette: makePalette(HUES), me, A, B, walk, hang, get seal() { return seal; }, get lift() { return lift; },
    hint: 'Arrow keys, or hold and pull. Touch a wall to hang the orange gate.',
    actions: [depth('1 deep', 0), depth('3 deep', 2), depth('9 deep', 8)],
    tick(keys) {
      t++;
      let turn = keys.x || 0, go = keys.y || 0;
      if (stick) { turn = clamp(stick.dx / 60, -1, 1); go = clamp(-stick.dy / 45, -1, 1); if (Math.abs(stick.dy) < 6) go = 0; }
      me.a += turn * 0.034;
      if (go) walk(Math.cos(me.a) * go * 0.03, Math.sin(me.a) * go * 0.03);
      if (sayFor) sayFor--;
      const near = f => Math.floor(me.x) === f.cx && Math.floor(me.y) === f.cy && Math.abs(me.x - (f.cx + 0.5 - f.nx * 0.5)) < 0.7;
      if (seal === 0 && near(SEAL)) { seal = 1; shout('You have the seal'); this.sound?.('gift'); }
      if (near(LOCK)) { if (seal === 1) { seal = 2; shout('The shutter opens'); this.sound?.('goal', 0); } else if (seal === 0 && !sayFor) shout('A round seal goes here', 90); }
      if (seal === 2 && lift < 1) lift = Math.min(1, lift + 0.006);
    },
    draw(T) {
      for (let c = 0; c < SW; c++) column(T, c, (c + 0.5 - SW / 2) / F);
      if (sayFor) text(T.px, say, SW / 2, SH - 22, TRIM * 8 + 7, 2, DIM * 8);
    },
    down(p) { stick = { x: p.x, y: p.y, dx: 0, dy: 0, far: 0 }; },
    move(p) { stick.dx = p.x - stick.x; stick.dy = p.y - stick.y; stick.far = Math.max(stick.far, Math.hypot(stick.dx, stick.dy)); },
    up(p) { if (stick.far < 4) hang(stick); stick = null; },
  };
}
