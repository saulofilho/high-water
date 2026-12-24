// 9. Air hockey on water. Every move makes waves, and the waves push the pucks.
import { Water, GW, GH } from '../water.js';
import { SW, SH, GLINT, ink, noise, clamp, text, makePalette } from '../core.js';
import { PX, PY, PW, PH, H, HUES, buildScene } from '../art.js';
import { paintWater } from './pool.js';

const PUCK = 3.5, MALLET = 6, MID = 48, MOUTH = 14, GOALS = 5, FULL = 150;

const stone = buildScene();
for (const left of [true, false]) for (let y = PY + (MID - MOUTH) * 2; y < PY + (MID + MOUTH) * 2; y++) for (let k = 0; k < 13; k++) {
  const x = left ? PX - 1 - k : PX + PW + k, net = (x + y) % 5 === 0 || (x - y + 500) % 5 === 0;     // the two nets
  stone[y * SW + x] = ink(net ? H.WHITE : left ? H.RED : H.BLUE, net ? 5 - k * 0.2 : 2.2 - k * 0.1, x, y);
}
const floor = new Uint8Array(PW * PH);
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const dx = x - 127.5, dy = y - 95.5, r = Math.hypot(dx, dy), end = Math.hypot(Math.abs(dx) - 128, dy), seam = !(x & 15) || !(y & 15);
  const n = noise(x >> 4, y >> 4), wall = Math.min(x, y, PW - 1 - x, PH - 1 - y);
  let hue = H.TILE + (n * 4 | 0), l = 4.4 + noise(x >> 2, y >> 2) * 0.4;
  if (Math.abs(dx) < 2 || Math.abs(r - 36) < 2) { hue = H.WHITE; l = 5; } else if (r < 9) { hue = H.NAVY; l = 4; }
  else if (Math.abs(end - 46) < 2) { hue = dx < 0 ? H.RED : H.BLUE; l = 5; }
  else if (seam) { hue = H.GROUT; }
  if (wall < 8) l -= (8 - wall) * 0.25;
  floor[y * PW + x] = ink(hue, l, x, y);
}

export default function hockey() {
  const water = new Water();
  const you = { x: 24, y: MID, tx: 24, ty: MID, vx: 0, vy: 0, charge: FULL, side: 0 }, cpu = { x: 104, y: MID, tx: 104, ty: MID, vx: 0, vy: 0, charge: 0, side: 1 };
  const mallets = [you, cpu], score = [0, 0];
  let pucks = [], gift = null, giftIn = 400, storm = 0, say = '', sayFor = 0, over = false, hard = false, t = 0, wait = 0, serveTo = 0;
  const shout = (s, n = 70) => { say = s; sayFor = n; };
  const serve = () => { pucks = [{ x: 64, y: MID, vx: (serveTo ? 1 : -1) * 0.35, vy: (Math.random() - 0.5) * 0.3, still: 0 }]; };
  const restart = () => { score[0] = score[1] = 0; over = false; gift = null; giftIn = 400; storm = 0; you.charge = FULL; cpu.charge = 0; serve(); shout('First to 5'); };
  const splash = m => {
    if (m.charge < FULL || over) return false;
    m.charge = 0;
    water.push(m.x, m.y, 8, 5200); water.push(m.x, m.y, 14, -5200 / 3);
    // the ring also shoves nearby pucks directly, like a hand through water
    for (const p of pucks) { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - d / 34); p.vx += dx / d * k * 1.3; p.vy += dy / d * k * 1.3; }
    api.sound?.('splash'); return true;
  };

  function think() {
    const speed = hard ? 0.8 : 0.42;
    // watch the puck that will arrive first
    const p = [...pucks].sort((a, b) => (b.x + b.vx * 40) - (a.x + a.vx * 40))[0];
    if (!p) { cpu.tx = 108; cpu.ty = MID; return speed; }
    if (p.x > cpu.x - 2) { cpu.tx = p.x + 10; cpu.ty = p.y + (Math.abs(p.y - cpu.y) < 9 ? (p.y > MID ? -11 : 11) : 0); }   // it got behind: go round
    else if (p.x > 62 && Math.abs(p.vx) < 1.1) { cpu.tx = p.x; cpu.ty = p.y + clamp((p.y - MID) * 0.08, -2, 2); }              // strike
    else { const eta = p.vx > 0.05 ? (108 - p.x) / p.vx : 0; let y = p.y + p.vy * Math.min(eta, 160); y = Math.abs(y); if (y > 96) y = 192 - y; cpu.tx = 110; cpu.ty = p.vx > 0.05 ? y : MID + (p.y - MID) * 0.4; }
    if (cpu.charge >= FULL && Math.hypot(p.x - cpu.x, p.y - cpu.y) < 20 && p.x < cpu.x && (hard || t % 60 === 0)) splash(cpu);
    return speed;
  }
  function moveMallet(m, top) {
    const px = m.x, py = m.y, dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), s = Math.min(top, d * 0.35);
    if (d > 0.01) { m.x += dx / d * s; m.y += dy / d * s; }
    m.x = m.side ? clamp(m.x, 64 + MALLET, GW - MALLET) : clamp(m.x, MALLET, 64 - MALLET); m.y = clamp(m.y, MALLET, GH - MALLET);
    m.vx = m.x - px; m.vy = m.y - py;
    if (Math.abs(m.vx) + Math.abs(m.vy) > 0.01) { water.push(px, py, MALLET, 600); water.push(m.x, m.y, MALLET, -600); }
  }
  function movePuck(p) {
    const [sx, sy] = water.slope(p.x, p.y, PUCK);
    p.vx = (p.vx - sx * 0.00045) * 0.9965; p.vy = (p.vy - sy * 0.00045) * 0.9965;
    const v = Math.hypot(p.vx, p.vy); if (v > 2.1) { p.vx *= 2.1 / v; p.vy *= 2.1 / v; }
    p.x += p.vx; p.y += p.vy;
    const mouth = Math.abs(p.y - MID) < MOUTH - PUCK * 0.6, hitWall = () => { if (v > 0.25) { api.sound?.('wall', v); water.push(p.x, p.y, 4, 700 * v); } };
    if (p.y < PUCK) { p.y = PUCK; p.vy = Math.abs(p.vy) * 0.9; hitWall(); } else if (p.y > GH - PUCK) { p.y = GH - PUCK; p.vy = -Math.abs(p.vy) * 0.9; hitWall(); }
    if (!mouth || Math.abs(p.x - 64) > 66) {
      if (mouth) return p.x < 64 ? 1 : 0;                      // through a net: who scored
      if (p.x < PUCK) { p.x = PUCK; p.vx = Math.abs(p.vx) * 0.9; hitWall(); } else if (p.x > GW - PUCK) { p.x = GW - PUCK; p.vx = -Math.abs(p.vx) * 0.9; hitWall(); }
    }
    if (!p.free) for (const m of mallets) {
      const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 0.01, gap = MALLET + PUCK - d;
      if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
      p.x += nx * gap; p.y += ny * gap;
      if (rel < 0) { p.vx -= 1.85 * rel * nx; p.vy -= 1.85 * rel * ny; if (rel < -0.15) { api.sound?.('hit', -rel); water.push(p.x, p.y, 5, -1200 * Math.min(1.5, -rel)); } }
    }
    p.y = clamp(p.y, PUCK, GH - PUCK);                         // a mallet may not press it through the wall
    if (Math.abs(p.y - MID) >= MOUTH - PUCK * 0.6) p.x = clamp(p.x, PUCK, GW - PUCK);
    // Pinned in a corner, or where nobody reaches: after 5 seconds the water lifts it free.
    if (p.free) p.free--;
    if (Math.hypot(p.x - (p.ax ?? 1e9), p.y - p.ay) > 7) { p.ax = p.x; p.ay = p.y; p.still = 0; }
    else if (++p.still > 450) { const d = Math.hypot(64 - p.x, MID - p.y) || 1; p.still = 0; p.free = 45; p.vx = (64 - p.x) / d * 0.7; p.vy = (MID - p.y) / d * 0.7; water.push(p.x, p.y, 8, 3000); }
    return -1;
  }

  function step() {
    const top = think();
    moveMallet(you, 1.5); moveMallet(cpu, top);
    for (let i = pucks.length - 1; i >= 0; i--) {
      const s = movePuck(pucks[i]); if (s < 0) continue;
      pucks.splice(i, 1); score[s]++; serveTo = 1 - s; api.sound?.('goal', s);
      water.push(s ? 4 : 124, MID, 14, 5200);
      if (score[s] >= GOALS) { over = true; pucks = []; shout(s ? 'CPU wins' : 'You win!', 1e9); return; }
      shout(s ? 'CPU scores' : 'Goal!'); if (!pucks.length) wait = 50;
    }
    for (let i = 0; i < pucks.length; i++) for (let j = 0; j < i; j++) {
      const a = pucks[i], b = pucks[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 0.01, gap = PUCK * 2 - d; if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      a.x += nx * gap / 2; a.y += ny * gap / 2; b.x -= nx * gap / 2; b.y -= ny * gap / 2;
      if (rel < 0) { a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny; }
    }
    if (gift) for (const p of pucks) if (Math.hypot(p.x - gift.x, p.y - gift.y) < PUCK + 5) {
      if (gift.kind) { storm = 210; shout('Storm'); } else { shout('Three pucks'); for (const s of [-1, 1]) pucks.push({ x: 64, y: MID + s * 12, vx: s * 0.4, vy: s * 0.4, still: 0 }); }
      api.sound?.('gift'); gift = null; giftIn = 500; break;
    }
    water.step();
  }

  const disc = (px, cx, cy, r, hue, shape) => {
    const X = Math.round(cx), Y = Math.round(cy);
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / (r + 0.3), sx = X + x, sy = Y + y; if (d > 1 || sx < 0 || sy < 0 || sx >= PW || sy >= PH) continue;
      const lean = -(x + y * 1.2) / r;
      const [h, l] = shape(d, lean, hue); px[(sy + PY) * SW + sx + PX] = l > 7 ? GLINT : ink(h, l, sx, sy);
    }
  };
  const mallet = (d, k, hue) => d > 0.84 ? [hue, 3.6 + k * 2] : d > 0.5 ? [hue, 2.6 - k * 1.2] : d > 0.42 ? [H.WHITE, 3 + k] : [H.WHITE, 5 + k * 2.6];
  const puck = (d, k, hue) => d > 0.7 ? [hue, 3.4 + k * 2.2] : [hue, 5.4 + k * 0.8];

  const api = {
    palette: makePalette(HUES), hint: 'Mouse, finger or arrow keys. Press to splash when the bar is full.',
    you, cpu, score, get pucks() { return pucks; }, get over() { return over; },
    actions: [{ label: 'Easy', on: () => !hard, run: () => { hard = false; } }, { label: 'Hard', on: () => hard, run: () => { hard = true; } }, { label: 'New match', run: restart }],
    tick(keys) {
      t++; if (sayFor) sayFor--;
      if (keys.x || keys.y) { you.tx = clamp(you.x + keys.x * 6, 0, 64); you.ty = clamp(you.y - keys.y * 6, 0, GH); }
      you.charge = Math.min(FULL, you.charge + 1); cpu.charge = Math.min(FULL, cpu.charge + (hard ? 0.8 : 0.45));
      if (wait && !--wait) serve();
      if (storm) { storm--; if (t % 9 === 0) { const x = 8 + Math.random() * 112, y = 8 + Math.random() * 80; water.push(x, y, 7, 3600); water.push(x, y, 11, -1450); } }
      if (!gift && !over && --giftIn <= 0) gift = { x: 64, y: 16 + Math.random() * 64, kind: Math.random() < 0.5 ? 1 : 0 };
      if (gift) gift.y += Math.sin(t / 25) * 0.15;
      for (let i = 0; i < 3 && !over; i++) step();
      if (over) for (let i = 0; i < 3; i++) water.step();
    },
    draw(T) {
      const { px } = T; px.set(stone);
      paintWater(px, water, floor, [...mallets.map(m => ({ x: m.x * 2 + 5, y: m.y * 2 + 7, r: 11 })), ...pucks.map(p => ({ x: p.x * 2 + 3, y: p.y * 2 + 5, r: 6 }))]);
      if (gift) disc(px, gift.x * 2, gift.y * 2, 8, gift.kind ? H.BLUE : H.YELLOW, (d, k, h) => d > 0.55 ? [Math.floor(t / 8) & 1 ? h : H.WHITE, 4 + k * 2] : [h, 3 + k * 2]);
      for (const p of pucks) disc(px, p.x * 2, p.y * 2, 7, H.YELLOW, puck);
      disc(px, you.x * 2, you.y * 2, 12, H.RED, mallet); disc(px, cpu.x * 2, cpu.y * 2, 12, H.BLUE, mallet);
      const dark = H.NAVY * 8, light = H.WHITE * 8 + 7;
      text(px, `You ${score[0]}`, 96, 2, light, 1, dark); text(px, `${score[1]} CPU`, 224, 2, light, 1, dark);
      for (const [m, x0, hue] of [[you, 36, H.RED], [cpu, 236, H.BLUE]]) for (let x = 0; x < 48; x++) for (let y = 0; y < 4; y++) {
        const on = x / 48 <= m.charge / FULL, full = m.charge >= FULL && (t >> 3 & 1);
        px[(SH - 6 + y) * SW + x0 + x] = y === 0 || y === 3 || x === 0 || x === 47 ? dark : on ? ink(full ? H.YELLOW : hue, 5.5, x, y) : dark + 1;
      }
      if (sayFor) text(px, say, 160, 34, light, 3, dark);
    },
    hover(p) { if (p) { you.tx = (p.x - PX) / 2; you.ty = (p.y - PY) / 2; } },
    cursor: () => 'none',
    down(p) { if (over) { restart(); return; } if (p.touch) api.hover(p); splash(you); }, move(p) { api.hover(p); }, up() {},
    press() { if (over) restart(); else splash(you); },
  };
  restart();
  return api;
}
