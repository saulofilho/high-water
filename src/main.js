import { SW, SH, makeTarget } from './core.js';
import pool from './scenes/pool.js';
import ocean from './scenes/ocean.js';
import passage from './scenes/passage.js';
import lake from './scenes/lake.js';
import basin from './scenes/basin.js';
import drum from './scenes/drum.js';
import gates from './scenes/gates.js';
import reef from './scenes/reef.js';
import hockey from './scenes/hockey.js';
import { thump, effect, music, playing, muffle } from './sound.js';

const SCENES = { pool, ocean, boat: passage, lake, tank: basin, drum, gates, reef, hockey };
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
  scene.sound = n === 'drum' ? thump : effect;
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

const toggleMusic = () => { music(!playing()); $('#music').setAttribute('aria-pressed', playing()); };
$('#music').onclick = toggleMusic;

const down = new Set(), keys = { get x() { return down.has('ArrowRight') + down.has('KeyD') - down.has('ArrowLeft') - down.has('KeyA'); }, get y() { return down.has('ArrowUp') + down.has('KeyW') - down.has('ArrowDown') - down.has('KeyS'); } };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Key[WASD]$)/.test(e.code)) { down.add(e.code); e.preventDefault(); }
  const n = Object.keys(SCENES)[+e.key - 1]; if (n) location.hash = n;
  if (e.key === 'm') toggleMusic();
  if (e.key === ' ' && scene.press && !e.repeat && e.target.tagName !== 'BUTTON') { e.preventDefault(); scene.press(); }
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());

// Whole zoom in device pixels, so every pixel has the same size. The style sheet says how much room there is.
function fit() {
  const main = $('main'), d = devicePixelRatio || 1; main.style.width = '';
  const k = main.clientWidth * d / SW, css = z => z * SW / d;
  let z = Math.floor(k + 1e-3); if (css(z) < 300) z = Math.round(k); // too small to play: take the next zoom if it is close
  if (css(z) >= 300 && css(z) <= innerWidth) main.style.width = css(z) + 'px';
}
addEventListener('resize', fit); fit();

const at = e => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * SW, y: (e.clientY - b.top) / b.height * SH }; };
canvas.addEventListener('pointerdown', e => { if (finger !== null) return; canvas.setPointerCapture(e.pointerId); finger = e.pointerId; scene.down({ ...at(e), touch: e.pointerType === 'touch' }); mark(); });
canvas.addEventListener('pointermove', e => {
  const p = at(e);
  if (finger === null) { canvas.style.cursor = scene.cursor?.(p) ?? ''; scene.hover?.(p); } else if (e.pointerId === finger) scene.move(p);
});
canvas.addEventListener('pointerleave', () => scene.hover?.(null));
const up = e => { if (e.pointerId === finger) { finger = null; scene.up(at(e)); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

let last = performance.now(), owed = 1000, wasUnder = false;
addEventListener('hashchange', () => open(location.hash.slice(1)));
open(location.hash.slice(1));
requestAnimationFrame(function loop(now) {
  const step = 1000 / (scene.fps || 30);
  owed = Math.min(owed + now - last, step * 3); last = now;
  let fresh = false;
  while (owed >= step) { scene.tick(keys); owed -= step; fresh = true; }
  if (fresh) {
    const under = !!scene.under; if (under !== wasUnder) muffle(wasUnder = under);
    scene.draw(T);
    const { px } = T, pal = scene.palette;
    for (let i = 0; i < px.length; i++) out[i] = pal[px[i]];
    ctx.putImageData(image, 0, 0);
  }
  requestAnimationFrame(loop);
});
