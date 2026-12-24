// Shared by the wave tank and the drum: finds where the ray through each pixel
// meets the heightfield, and lets the scene colour that spot.
import { SW, SH } from './core.js';

export const CELL = 1 / 8;                       // world units per cell
export const wx = cx => (cx - 63.5) * CELL, wz = cy => (cy - 47.5) * CELL;
export const cxOf = x => x / CELL + 63.5, cyOf = z => z / CELL + 47.5;

export function surface(T, cam, water, scale, inside, colour) {
  for (let y = 0, i = 0; y < SH; y++) for (let x = 0; x < SW; x++, i++) {
    const [dx, dy, dz] = cam.ray(x + 0.5, y + 0.5);
    if (dy > -0.01) continue;
    let t = -cam.y / dy, px = cam.x + dx * t, pz = cam.z + dz * t;
    if (!inside(px, pz, 1.5)) continue;
    let h = 0;                                   // aim at the plane, then correct for the wave
    for (let k = 0; k < 3; k++) { h = water.smooth(cxOf(px), cyOf(pz)) * scale; t = (h - cam.y) / dy; px = cam.x + dx * t; pz = cam.z + dz * t; }
    if (!inside(px, pz, 0)) {                    // a wave at the rim: fall back to the flat hit
      t = -cam.y / dy; px = cam.x + dx * t; pz = cam.z + dz * t; h = 0;
      if (!inside(px, pz, 0)) continue;
    }
    if (1 / t <= T.iz[i]) continue;
    const cx = cxOf(px), cy = cyOf(pz);
    const gx = water.smooth(cx + 1, cy) - water.smooth(cx - 1, cy), gz = water.smooth(cx, cy + 1) - water.smooth(cx, cy - 1);
    T.iz[i] = 1 / t;
    T.px[i] = colour(px, h, pz, dx, dy, dz, gx, gz, x, y);
  }
}
export function ground(T, cam, level, colour) {
  for (let y = 0, i = 0; y < SH; y++) for (let x = 0; x < SW; x++, i++) {
    const [dx, dy, dz] = cam.ray(x + 0.5, y + 0.5);
    if (dy > -0.01) { T.px[i] = colour(0, 0, 99, x, y); T.iz[i] = 0; continue; }
    const t = (level - cam.y) / dy;
    T.px[i] = colour(cam.x + dx * t, cam.z + dz * t, t, x, y); T.iz[i] = 1 / t;
  }
}
export function hit(cam, p) {
  const [dx, dy, dz] = cam.ray(p.x, p.y);
  if (dy > -0.01) return null;
  const t = -cam.y / dy;
  return { x: cam.x + dx * t, z: cam.z + dz * t };
}
export function orbit(cam, a, dist, high, lookY = 0) {
  cam.x = -Math.sin(a) * dist; cam.z = -Math.cos(a) * dist; cam.y = high;
  cam.yaw = a; cam.pitch = Math.atan2(high - lookY, dist); cam.aim();
}
