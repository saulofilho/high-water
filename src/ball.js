// The beach ball. It slides down the waves, and moving it makes waves.
import { GW, GH } from './water.js';

export const R = 5;                  // radius in cells
const DRAG = 0.985;

export class Ball {
  constructor(x, y) { Object.assign(this, { x, y, vx: 0, vy: 0, turn: 0, held: null, wake: 100 }); }

  step(water) {
    const px = this.x, py = this.y;
    if (this.held) {
      this.vx = (this.held.x - this.x) * 0.2;
      this.vy = (this.held.y - this.y) * 0.2;
      const s = Math.hypot(this.vx, this.vy);
      if (s > 1.2) { this.vx *= 1.2 / s; this.vy *= 1.2 / s; }
    } else {
      const [sx, sy] = water.slope(this.x, this.y, R);
      this.vx = (this.vx - sx * 0.0004) * DRAG;
      this.vy = (this.vy - sy * 0.0004) * DRAG;
    }
    this.x += this.vx; this.y += this.vy;
    if (this.x < R) { this.x = R; this.vx = Math.abs(this.vx) * 0.7; }
    if (this.x > GW - R) { this.x = GW - R; this.vx = -Math.abs(this.vx) * 0.7; }
    if (this.y < R) { this.y = R; this.vy = Math.abs(this.vy) * 0.7; }
    if (this.y > GH - R) { this.y = GH - R; this.vy = -Math.abs(this.vy) * 0.7; }
    this.turn += this.vx * 0.05;
    // A hand drags the ball through: a dent in front, water filling in behind.
    // A loose ball makes a small bow wave instead, which slows it. A dent, or a
    // bow wave of 300, feeds it energy and it surfs its own wave forever.
    if (px !== this.x || py !== this.y) {
      const a = this.held ? 900 : -this.wake;
      water.push(px, py, R, a);
      water.push(this.x, this.y, R, -a);
    }
  }
}
