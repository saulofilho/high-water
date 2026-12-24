import assert from 'node:assert/strict';
import { makeTarget } from '../src/core.js';

for (const n of ['pool', 'ocean', 'passage', 'lake', 'basin', 'drum', 'gates', 'reef', 'hockey']) {
  const s = (await import(`../src/scenes/${n}.js`)).default(), T = makeTarget(), keys = { x: 0, y: 0 };
  let ms = 0, used = 0;
  for (let i = 0; i < 90; i++) { keys.x = i > 60 ? 1 : 0; keys.y = i > 30 ? 1 : 0; const t = performance.now(); s.tick(keys); s.draw(T); used = Math.max(used, new Set(T.px).size); if (i > 30) ms += performance.now() - t; }
  assert.ok(used > 40, `${n} uses ${used} colours`);
  if (n !== 'pool' && n !== 'hockey') assert.ok(!T.px.includes(0), `${n} leaves no hole`);
  console.log(n.padEnd(8), (ms / 59).toFixed(1).padStart(5), 'ms a frame,', used, 'colours');
}
