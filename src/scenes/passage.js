// 3. A boat to steer. The water under the bow, the stern and both sides
// decides how the hull sits.
import { makePalette, makeTarget, clamp, ink, noise } from '../core.js';
import { box, tube, dot } from '../r3d.js';
import { Sea, S, Cam, paintSky, drawSky, drawModel, island, lighthouse, buoy, float, placer } from '../sea.js';

const HUES = [['#000000', '#000000'], ['#182450', '#8d8fc6'], ['#33396c', '#c49ab8'], ['#6a5c8c', '#f2b6a0'], ['#7c86b8', '#fff0e2'],
  ['#2b2f66', '#7a6aa6'], ['#6d5a96', '#dc8f9c'], ['#c87684', '#ffd38c'], ['#c0607a', '#ffd9a8'], ['#4a3f78', '#b0708c'],
  ['#221c34', '#a87468'], ['#1f3038', '#93945c'], ['#584c74', '#fff0dc'], ['#4c1430', '#ff6a50'], ['#ffc84a', '#fff8c0'],
  ['#3a1f28', '#d88e58'], ['#120f22', '#5e5878'], ['#6e3c1c', '#ffcc4e'], ['#143050', '#4fb0c0']];

function hull() {
  // cross sections from stern to bow: z, half width at deck, deck height
  const s = [[-2.6, 1, 0.75], [-1, 1.2, 0.75], [1, 1.1, 0.85], [2.4, 0.6, 1.1], [3.2, 0.04, 1.35]], out = [];
  for (let i = 0; i < 4; i++) {
    const [z0, w0, h0] = s[i], [z1, w1, h1] = s[i + 1];
    for (const k of [-1, 1]) {
      const m0 = h0 - 0.28, m1 = h1 - 0.28;
      out.push({ p: [[k * w0, h0, z0], [k * w1, h1, z1], [k * w1 * 0.97, m1, z1], [k * w0 * 0.97, m0, z0]], hue: S.RED },
        { p: [[k * w0 * 0.97, m0, z0], [k * w1 * 0.97, m1, z1], [k * w1 * 0.5, -0.6, z1], [k * w0 * 0.6, -0.6, z0]], hue: S.WHITE });
    }
    out.push({ p: [[-w0, h0, z0], [w0, h0, z0], [w1, h1, z1], [-w1, h1, z1]], hue: S.WOOD });
  }
  out.push({ p: [[-1, 0.75, -2.6], [1, 0.75, -2.6], [0.6, -0.6, -2.6], [-0.6, -0.6, -2.6]], hue: S.WHITE });
  out.push(...box(-0.75, 0.75, -0.9, 0.75, 2, 0.9, S.WHITE), ...box(-0.9, 2, -1.1, 0.9, 2.15, 1.1, S.TEAL));
  out.push(...box(-0.5, 1.35, -0.93, 0.5, 1.8, -0.9, S.LAMP).map(f => ({ ...f, glow: 6 })), ...box(-0.78, 1.35, -0.5, 0.78, 1.8, 0.5, S.DARK));
  out.push(...tube(0, 2.15, 0, 0.06, 0.05, 3.7, 4, S.DARK), { p: [[0, 3.7, 0], [0, 3.15, 0], [0, 3.4, -0.9]], hue: S.YELLOW });
  out.push(...tube(0.55, 2.15, -0.6, 0.16, 0.16, 2.7, 6, S.RED));
  return out;
}

export default function passage() {
  const sea = new Sea(0.75), cam = new Cam({ cy: 84, f: 200 }), rows = 84, mirror = makeTarget();
  const sky = paintSky(rows, { clouds: 0.49, seed: 40, orb: { x: 60, y: 62, r: 9 } });
  const isles = [[60, 130, 24, 1], [-90, 220, 34, 0], [150, 20, 30, 0], [-120, -60, 30, 0], [20, -190, 36, 0]].map(([x, z, r, lh], i) =>
    ({ x, z, r, m: [...island(i * 5 + 2, r), ...(lh ? lighthouse() : [])], at: placer({ x, y: 0, z, yaw: i }) }));
  const marks = [[-7, 26, 0], [7, 26, 1], [2, 62, 0], [17, 60, 1], [14, 98, 0], [29, 94, 1]].map(([x, z, k]) => ({ x, z, m: buoy(k ? S.RED : S.TEAL) }));
  const boat = { x: 0, z: 0, yaw: 0, v: 0, turn: 0, y: 0, pitch: 0, roll: 0 }, model = hull(), wake = [];
  let look = 0, stick = null, idle = 0;
  const step = k => {
    idle = k.x || k.y ? 0 : idle + 1;
    const gas = idle > 60 ? 0.35 : k.y > 0 ? 1 : k.y < 0 ? -0.35 : k.x ? 0.45 : 0;
    boat.v += (gas * 0.36 - boat.v) * 0.03;
    boat.turn += ((k.x || 0) * 0.022 * clamp(Math.abs(boat.v) * 6, 0, 1) - boat.turn) * 0.08;
    boat.yaw += boat.turn;
    boat.x += Math.sin(boat.yaw) * boat.v; boat.z += Math.cos(boat.yaw) * boat.v;
    for (const i of isles) { const dx = boat.x - i.x, dz = boat.z - i.z, d = Math.hypot(dx, dz), r = i.r * 1.15 + 2; if (d < r) { boat.x = i.x + dx / d * r; boat.z = i.z + dz / d * r; boat.v *= 0.9; } }
    const far = Math.hypot(boat.x, boat.z); if (far > 330) { boat.x *= 330 / far; boat.z *= 330 / far; }
    const f = float(sea, boat.x, boat.z, boat.yaw, 2.6, 1.3, 0.05);
    boat.y += (f.y - boat.y) * 0.4; boat.pitch += (f.pitch + boat.v * 0.25 - boat.pitch) * 0.25; boat.roll += (f.roll * 0.8 - boat.turn * 9 - boat.roll) * 0.25;
    if (Math.abs(boat.v) > 0.04) for (const s of [-1, 1]) wake.push({ x: boat.x - Math.sin(boat.yaw) * 2.6 + Math.cos(boat.yaw) * s * 0.8, z: boat.z - Math.cos(boat.yaw) * 2.6 - Math.sin(boat.yaw) * s * 0.8, vx: Math.cos(boat.yaw) * s * (0.012 + Math.random() * 0.02), vz: -Math.sin(boat.yaw) * s * (0.012 + Math.random() * 0.02), age: 0 });
    for (const w of wake) { w.age++; w.x += w.vx; w.z += w.vz; }
    while (wake.length && wake[0].age > 130) wake.shift();
  };
  return {
    palette: makePalette(HUES), hint: 'Steer with the arrow keys, or hold and pull like a joystick.', actions: [], boat,
    tick(keys) {
      sea.tick();
      step(stick ? { x: clamp(stick.dx / 40, -1, 1), y: stick.dy < -8 ? 1 : stick.dy > 25 ? -1 : 0 } : keys);
      look += (boat.yaw - look) * 0.06;
      cam.x = boat.x - Math.sin(look) * 12; cam.z = boat.z - Math.cos(look) * 12;
      cam.y = Math.max(4.4 + boat.y * 0.5, sea.height(cam.x, cam.z) + 1.6); cam.yaw = look; cam.aim();
    },
    draw(T) {
      drawSky(T, sky, rows, look, cam.cy);
      sea.draw(T, cam, S, { sunX: 0.7 });
      for (const w of wake) if (noise((w.x * 40) | 0, (w.z * 40) | 0) > 0.1 + w.age / 160) {
        const x = Math.round(w.x * 4), p = [w.x, sea.height(w.x, w.z) + 0.05, w.z];
        dot(T, cam, p, w.age < 45 ? 3 : 2, ink(S.FOAM, 6 - w.age / 40, x, w.age), 1.12);
      }
      mirror.px.fill(0); mirror.iz.fill(0);
      const sun = [-0.7, 0.5, -0.5];
      const put = (m, at, level = 0) => { drawModel(T, cam, m, at, { sun }); drawModel(mirror, cam, m, at, { sun, mirror: true, level }); };
      for (const i of isles) put(i.m, i.at);
      for (const b of marks) { const f = float(sea, b.x, b.z, 0, 0.9, 0.9); put(b.m, placer(f), f.y); }
      put(model, placer(boat), boat.y);
      sea.reflect(T, mirror);
    },
    down(p) { stick = { x: p.x, y: p.y, dx: 0, dy: 0 }; }, move(p) { stick.dx = p.x - stick.x; stick.dy = p.y - stick.y; }, up() { stick = null; },
  };
}
