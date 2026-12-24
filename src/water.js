// The water: a heightfield, solved with integers only.
// Every cell is pulled towards the average of its four neighbours.
// Heights carry 4 extra bits (FINE). Without them, friction on a small wave
// rounds to zero and the pool never comes to rest.

export const GW = 128, GH = 96;      // cells
const W = GW + 2;                    // one ghost cell on each side
export const FINE = 16;
const LIMIT = 6000 * FINE;                  // keeps a wild poke from tearing the picture

export class Water {
  constructor() {
    this.cur = new Int32Array(W * (GH + 2));
    this.old = new Int32Array(W * (GH + 2));
    this.mask = null;                  // cells set to 0 here are nailed down (the drum)
  }

  static at(x, y) { return (y + 1) * W + x + 1; }
  static get stride() { return W; }

  // Copying the edge cells outwards makes a solid wall: waves bounce back.
  walls(a) {
    for (let y = 1; y <= GH; y++) {
      a[y * W] = a[y * W + 1];
      a[y * W + GW + 1] = a[y * W + GW];
    }
    a.copyWithin(0, W, 2 * W);
    a.copyWithin((GH + 1) * W, GH * W, (GH + 1) * W);
  }

  step() {
    const { cur, old } = this;
    this.walls(cur);
    for (let y = 1; y <= GH; y++) {
      for (let i = y * W + 1, end = i + GW; i < end; i++) {
        const h = cur[i];
        const pull = cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W] - 4 * h;
        // Divisions truncate towards zero on purpose. A plain >> always rounds
        // down, and that tiny bias would slowly sink the whole pool.
        let v = h - old[i] + ((pull / 4) | 0);
        v -= (v / 128) | 0;                    // friction
        let n = h + v;
        n -= (n / 1024) | 0;                   // settle back to level
        old[i] = n > LIMIT ? LIMIT : n < -LIMIT ? -LIMIT : n;
      }
    }
    this.cur = old;
    this.old = cur;
    if (this.mask) for (let i = 0; i < old.length; i++) if (!this.mask[i]) old[i] = 0;
    this.walls(this.cur);
  }

  // Add a smooth bump (or a dent, if amount is negative). Units are cells.
  push(cx, cy, r, amount) {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(GW - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(GH - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
      if (d < 1) this.cur[Water.at(x, y)] += Math.round(amount * FINE * (1 - d) * (1 - d));
    }
  }

  // Height between cells, in plain units.
  smooth(x, y) {
    x = x < 0 ? 0 : x > GW - 1.001 ? GW - 1.001 : x;
    y = y < 0 ? 0 : y > GH - 1.001 ? GH - 1.001 : y;
    const ix = x | 0, iy = y | 0, u = x - ix, v = y - iy, h = this.cur, i = (iy + 1) * W + ix + 1;
    return ((h[i] * (1 - u) + h[i + 1] * u) * (1 - v) + (h[i + W] * (1 - u) + h[i + W + 1] * u) * v) / FINE;
  }

  slope(cx, cy, r) {
    const cl = (v, m) => Math.max(0, Math.min(m, Math.round(v)));
    const h = (x, y) => this.cur[Water.at(cl(x, GW - 1), cl(y, GH - 1))];
    const k = 2 * r * FINE;
    return [(h(cx + r, cy) - h(cx - r, cy)) / k, (h(cx, cy + r) - h(cx, cy - r)) / k];
  }
}
