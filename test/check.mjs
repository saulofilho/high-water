import assert from 'node:assert/strict';
import { Water, FINE, GW, GH } from '../src/water.js';
import { Ball, R } from '../src/ball.js';
import { SW, SH, makeTarget } from '../src/core.js';
import { carry, along, trace, MAP } from '../src/scenes/gates.js';

const peak = w => w.cur.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / FINE;
const run = (w, n) => { for (let i = 0; i < n; i++) w.step(); };

{ const w = new Water(); run(w, 200); assert.equal(peak(w), 0, 'still water stays still'); }
{ const w = new Water(); w.push(64, 48, 6, -4000); run(w, 40);
  assert.ok(Math.abs(w.cur[Water.at(64 + 18, 48)]) / FINE > 20, 'the ring travels');
  assert.equal(w.cur[Water.at(120, 48)], 0, 'but not faster than it should');
  for (let k = 1; k < 30; k++) assert.equal(w.cur[Water.at(64 + k, 48)], w.cur[Water.at(64 - k, 48)], 'symmetric');
  run(w, 6000);
  assert.ok(peak(w) < 80, `the pool settles (peak ${peak(w)})`); }
{ const w = new Water(); let m = 0;
  for (let i = 0; i < 5000; i++) { if (i % 3 === 0) w.push((i * 37) % GW, (i * 53) % GH, 5, -5000); w.step(); m = Math.max(m, peak(w)); }
  assert.ok(m < 20000, `abuse stays bounded (${m})`); }
{ const w = new Water(), b = new Ball(30, 48); w.push(20, 48, 8, 5000);
  for (let i = 0; i < 3000; i++) { b.step(w); w.step(); assert.ok(b.x >= R && b.x <= GW - R && b.y >= R && b.y <= GH - R); }
  assert.ok(b.x > 30.5, `the wave carries the ball (${b.x.toFixed(1)})`);
  assert.ok(Math.hypot(b.vx, b.vy) < 0.05, 'and the ball comes to rest'); }
{ // through a gate and back is where you started, for every pair of directions
  const N = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [ax, ay] of N) for (const [bx, by] of N) {
    const a = { cx: 2, cy: 3, nx: ax, ny: ay }, b = { cx: 7, cy: 2, nx: bx, ny: by };
    const p = carry(a, b, 2.4, 3.3, 0.6, -0.8), q = carry(b, a, ...p);
    [2.4, 3.3, 0.6, -0.8].forEach((v, i) => assert.ok(Math.abs(q[i] - v) < 1e-9));
    assert.ok(Math.abs(Math.hypot(p[2], p[3]) - 1) < 1e-9, 'lengths survive');
    const [, , ox, oy] = carry(a, b, 0, 0, -ax, -ay); assert.ok(Math.abs(ox * bx + oy * by - 1) < 1e-9, 'you come out facing the room');
  } }
{ // a long random walk never ends inside a wall
  const g = (await import('../src/scenes/gates.js')).default(); let seed = 7, hops = 0;
  for (let i = 0; i < 60000; i++) {
    seed = seed * 16807 % 2147483647; if (i % 40 === 0) g.me.a += seed / 2147483647 * 2 - 1;
    const x = g.me.x, y = g.me.y; g.walk(Math.cos(g.me.a) * 0.03, Math.sin(g.me.a) * 0.03);
    if (Math.hypot(g.me.x - x, g.me.y - y) > 0.5) hops++;
    assert.match(MAP[Math.floor(g.me.y)][Math.floor(g.me.x)], /[0-3]/, 'inside a wall');
  }
  assert.ok(hops > 3, `the walk used the gates (${hops})`); }
for (const n of ['pool', 'ocean', 'passage', 'lake', 'basin', 'drum', 'gates', 'reef']) {
  const s = (await import(`../src/scenes/${n}.js`)).default(), T = makeTarget(), keys = { x: 0, y: 0 };
  let ms = 0, used = 0;
  for (let i = 0; i < 90; i++) { keys.x = i > 60 ? 1 : 0; keys.y = i > 30 ? 1 : 0; const t = performance.now(); s.tick(keys); s.draw(T); used = Math.max(used, new Set(T.px).size); if (i > 30) ms += performance.now() - t; }
  assert.ok(used > 40, `${n} uses ${used} colours`);
  assert.ok(!T.px.includes(0), `${n} leaves no hole`);
  console.log(n.padEnd(8), (ms / 59).toFixed(1).padStart(5), 'ms a frame,', used, 'colours');
}
console.log('ok');
