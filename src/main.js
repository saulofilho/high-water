import { SW, SH, makeTarget } from './core.js';
import pool from './scenes/pool.js';
import ocean from './scenes/ocean.js';
import passage from './scenes/passage.js';
import lake from './scenes/lake.js';
import basin from './scenes/basin.js';
import drum from './scenes/drum.js';
import gates from './scenes/gates.js';
import reef from './scenes/reef.js';
import { thump } from './sound.js';

const SCENES = { pool, ocean, boat: passage, lake, tank: basin, drum, gates, reef };
const $ = s => document.querySelector(s);
const canvas = $('canvas'), ctx = canvas.getContext('2d'), T = makeTarget();
const image = ctx.createImageData(SW, SH), out = new Uint32Array(image.data.buffer);
let scene = null, name = '', finger = null;

const made = {};
function open(n) {
  if (!SCENES[n]) n = 'pool';
  if (n === name) return;
  if (finger !== null) { scene.up(); finger = null; }
  name = n; scene = made[n] ??= SCENES[n]();
  if (n === 'drum') scene.sound = thump;
  document.title = `High Water: ${n}`;
  $('#hint').textContent = scene.hint;
  document.querySelectorAll('#scenes a').forEach(a => a.hash === '#' + n ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#actions').replaceChildren(...scene.actions.map(a => {
    const b = document.createElement('button'); b.textContent = a.label;
    b.onclick = () => { a.run(); mark(); }; return b;
  }));
  mark(); owed = 1000;
}
function mark() { [...$('#actions').children].forEach((b, i) => { const a = scene.actions[i]; if (a.on) b.setAttribute('aria-pressed', a.on()); }); }
$('#scenes').replaceChildren(...Object.keys(SCENES).map(n => { const a = document.createElement('a'); a.href = '#' + n; a.textContent = n[0].toUpperCase() + n.slice(1); return a; }));

const down = new Set(), keys = { get x() { return down.has('ArrowRight') + down.has('KeyD') - down.has('ArrowLeft') - down.has('KeyA'); }, get y() { return down.has('ArrowUp') + down.has('KeyW') - down.has('ArrowDown') - down.has('KeyS'); } };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Key[WASD]$)/.test(e.code)) { down.add(e.code); e.preventDefault(); }
  const n = Object.keys(SCENES)[+e.key - 1]; if (n) location.hash = n;
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());

const at = e => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * SW, y: (e.clientY - b.top) / b.height * SH }; };
canvas.addEventListener('pointerdown', e => { if (finger !== null) return; canvas.setPointerCapture(e.pointerId); finger = e.pointerId; scene.down(at(e)); mark(); });
canvas.addEventListener('pointermove', e => {
  const p = at(e);
  if (finger === null) { canvas.style.cursor = scene.cursor?.(p) ?? ''; scene.hover?.(p); } else if (e.pointerId === finger) scene.move(p);
});
canvas.addEventListener('pointerleave', () => scene.hover?.(null));
const up = e => { if (e.pointerId === finger) { finger = null; scene.up(at(e)); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

let last = performance.now(), owed = 1000;
addEventListener('hashchange', () => open(location.hash.slice(1)));
open(location.hash.slice(1));
requestAnimationFrame(function loop(now) {
  const step = 1000 / (scene.fps || 30);
  owed = Math.min(owed + now - last, step * 3); last = now;
  let fresh = false;
  while (owed >= step) { scene.tick(keys); owed -= step; fresh = true; }
  if (fresh) {
    scene.draw(T);
    const { px } = T, pal = scene.palette;
    for (let i = 0; i < px.length; i++) out[i] = pal[px[i]];
    ctx.putImageData(image, 0, 0);
  }
  requestAnimationFrame(loop);
});
