// A small software polygon renderer: flat shading, dither, depth test.
import { SW, SH, dither } from './core.js';

// x right, y up, z forward. Positive pitch looks down.
export class Cam {
  constructor(o) { Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, f: 200, cx: SW / 2, cy: SH / 2 }, o); this.aim(); }
  aim() { this.s = Math.sin(this.yaw); this.c = Math.cos(this.yaw); this.sp = Math.sin(this.pitch); this.cp = Math.cos(this.pitch); }
  view([x, y, z]) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const Z = dx * this.s + dz * this.c;
    return [dx * this.c - dz * this.s, dy * this.cp + Z * this.sp, Z * this.cp - dy * this.sp];
  }
  project(p) {
    const [x, y, z] = this.view(p);
    return z < 0.1 ? null : [this.cx + this.f * x / z, this.cy - this.f * y / z, z];
  }
  // World direction through a pixel, scaled so that depth along it grows by 1.
  ray(sx, sy) {
    const X = (sx - this.cx) / this.f, Y = (this.cy - sy) / this.f;
    const Z = this.cp + Y * this.sp;
    return [X * this.c + Z * this.s, Y * this.cp - this.sp, Z * this.c - X * this.s];
  }
}

const NEAR = 0.2;
export function poly(t, cam, pts, hue, light) {
  let v = pts.map(p => cam.view(p));
  if (v.some(p => p[2] < NEAR)) {
    const out = [];
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], ia = a[2] >= NEAR, ib = b[2] >= NEAR;
      if (ia) out.push(a);
      if (ia !== ib) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); }
    }
    if (out.length < 3) return;
    v = out;
  }
  const s = v.map(p => [cam.cx + cam.f * p[0] / p[2], cam.cy - cam.f * p[1] / p[2], 1 / p[2]]);
  for (let i = 1; i < s.length - 1; i++) tri(t, s[0], s[i], s[i + 1], hue, light);
}

function tri(t, a, b, c, hue, light) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-6) return;
  const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(SW - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5));
  const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(SH - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
  const base = hue * 8;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5;
    const v = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / area;
    const w = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
    const u = 1 - v - w;
    if (u < 0 || v < 0 || w < 0) continue;
    const z = u * a[2] + v * b[2] + w * c[2], i = y * SW + x;
    if (z <= t.iz[i]) continue;
    t.iz[i] = z;
    const l = Math.floor(light + dither(x, y));
    t.px[i] = base + (l < 0 ? 0 : l > 7 ? 7 : l);
  }
}

// A model is a list of faces: { p: [[x, y, z], ...], hue, glow }.
// mirror draws it upside down below the water, whose height there is level.
export function draw(t, cam, faces, place = p => p, { sun = [-0.5, 0.7, -0.5], mirror = false, level = 0, dim = 0 } = {}) {
  for (const f of faces) {
    const p = f.p.map(place), [a, b, c] = p;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const n = Math.hypot(nx, ny, nz) || 1;
    const side = (cam.x - a[0]) * nx + (cam.y - a[1]) * ny + (cam.z - a[2]) * nz < 0 ? -1 : 1;
    const lit = (nx * sun[0] + ny * sun[1] + nz * sun[2]) / n * side;
    if (mirror) for (const q of p) q[1] = 2 * level - q[1];
    poly(t, cam, p, f.hue, f.glow ?? 2.6 + lit * 3.6 - dim);
  }
}

export function box(x0, y0, z0, x1, y1, z1, hue, top = hue) {
  const q = (a, b, c, d, h) => ({ p: [a, b, c, d], hue: h });
  const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1], E = [x0, y1, z0], F = [x1, y1, z0], G = [x1, y1, z1], I = [x0, y1, z1];
  return [q(A, B, F, E, hue), q(B, C, G, F, hue), q(C, D, I, G, hue), q(D, A, E, I, hue), q(E, F, G, I, top), q(A, B, C, D, hue)];
}
export function tube(x, y0, z, r0, r1, y1, n, hue, cap = hue) {
  const ring = (r, y) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y, z + Math.sin(i / n * 2 * Math.PI) * r]);
  const a = ring(r0, y0), b = ring(r1, y1), out = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push({ p: r1 ? [a[i], a[j], b[j], b[i]] : [a[i], a[j], b[i]], hue: Array.isArray(hue) ? hue[i % hue.length] : hue }); }
  if (r1 && cap !== null) out.push({ p: b, hue: Array.isArray(cap) ? cap[0] : cap });
  return out;
}

// A square dot in the world, for sand, foam and sparks.
export function dot(t, cam, p, size, colour, bias = 1.02) {
  const s = cam.project(p);
  if (!s) return;
  const x0 = Math.round(s[0]), y0 = Math.round(s[1]), z = bias / s[2];
  for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) {
    if (x < 0 || y < 0 || x >= SW || y >= SH) continue;
    const i = y * SW + x;
    if (z >= t.iz[i]) t.px[i] = colour;
  }
}
