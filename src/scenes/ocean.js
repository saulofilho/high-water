// 2. Waves to the horizon. Buoys vanish behind the crests because the sea
// writes its depth, and the buoys are tested against it.
import { makePalette, makeTarget, clamp } from '../core.js';
import { Sea, S, Cam, paintSky, drawSky, drawModel, island, lighthouse, buoy, float, placer } from '../sea.js';

const HUES = [['#000000', '#000000'], ['#10303c', '#7fb8b0'], ['#274e58', '#a2c8bc'], ['#5b8288', '#c9dccb'], ['#7fa9a8', '#fffbe8'],
  ['#4f8088', '#a9cdbf'], ['#7aa7a2', '#cfe0c4'], ['#b5cbb0', '#f6eccb'], ['#d3b98c', '#fff6d8'], ['#6d7f86', '#cdbf9f'],
  ['#2c2b33', '#b09a80'], ['#2b4030', '#a5b46a'], ['#6d6a74', '#fffaf0'], ['#5c1c1c', '#f0744e'], ['#ffd45e', '#fffbd0'],
  ['#43281c', '#d49a5a'], ['#15161e', '#6b6f78'], ['#6e4a10', '#ffd24e'], ['#0f3a3e', '#4fc0a8']];

export default function ocean() {
  const sea = new Sea(1), cam = new Cam({ cy: 92, f: 200 }), rows = 92, sky = paintSky(rows, { clouds: 0.47, seed: 3 }), mirror = makeTarget();
  const land = [...island(4, 26), ...lighthouse()], isle = placer({ x: 34, y: 0, z: 150 });
  const far = island(9, 40), farAt = placer({ x: -150, y: -1, z: 300, yaw: 1 });
  const buoys = [[-6, 22, S.RED], [7, 34, S.YELLOW], [-13, 52, S.YELLOW], [20, 64, S.RED], [2, 90, S.RED]].map(([x, z, h]) => ({ x, z, m: buoy(h) }));
  let yaw = 0, want = 0, grab = null, clock = 0;
  const wind = (label, a) => ({ label, on: () => sea.want === a, run: () => { sea.want = a; } });
  return {
    palette: makePalette(HUES), hint: 'Drag to look around.',
    actions: [wind('Calm', 0.35), wind('Swell', 1), wind('Storm', 1.9)],
    tick(keys) {
      sea.tick(); clock++;
      if (keys.x) want += keys.x * 0.02; else if (!grab) want += Math.sin(clock / 240) * 0.0006;
      yaw += (want - yaw) * 0.15;
      cam.y = 3.6 + sea.amp * 0.9 + sea.height(0, 3) * 0.45; cam.cy = 92 + Math.round(sea.height(0, 9) * 2); cam.yaw = yaw; cam.aim();
    },
    draw(T) {
      drawSky(T, sky, rows, yaw, cam.cy);
      sea.draw(T, cam, S);
      mirror.px.fill(0); mirror.iz.fill(0);
      const put = (m, at, dim, level = 0) => { drawModel(T, cam, m, at, { dim }); drawModel(mirror, cam, m, at, { mirror: true, level, dim }); };
      put(far, farAt, -1); put(land, isle, 0);
      const spots = buoys.map(b => ({ b, f: float(sea, b.x, b.z, 0, 0.9, 0.9) }));
      for (const { b, f } of spots) put(b.m, placer(f), 0, f.y);
      sea.reflect(T, mirror);
    },
    cursor: () => 'grab',
    down(p) { grab = { x: p.x, want }; }, move(p) { want = grab.want - (p.x - grab.x) / 200; }, up() { grab = null; },
  };
}
