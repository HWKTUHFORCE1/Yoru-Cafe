// One train journey: how fast it is going, how far along it is and what is outside.
export const STOPS = { Town: { name: 'Rural Town', jp: '里町' }, City: { name: 'Big City', jp: '大都会' } };
export const RIDE = { duration: 10, top: 420, segment: 240 };

const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// stands at the platform, pulls away, cruises, brakes into the next station
const speedAt = (t) => smooth(0.8, 3.0, t) * (1 - smooth(7.2, 9.4, t));
const distanceAt = (t) => { let d = 0; for (let s = 0.025; s < t; s += 0.05) d += speedAt(s) * 0.05 * RIDE.top; return d; };

export default class Ride {
  constructor(from, to) {
    this.fromKey = from; this.toKey = to; this.to = STOPS[to];
    this.total = distanceAt(RIDE.duration); this.t = 0; this.dist = 0; this.speed = 0; this.accel = 0;
  }
  get progress() { return this.total ? Math.min(1, this.dist / this.total) : 0; }
  get arrived() { return this.t > 7.2; }
  get done() { return this.t >= RIDE.duration; }
  update(dt) {
    const before = this.speed;
    // integrate in small steps so a slow frame still stops exactly at the platform
    const next = Math.min(RIDE.duration, this.t + dt);
    while (this.t < next - 1e-6) { const step = Math.min(0.05, next - this.t); this.dist += speedAt(this.t + step / 2) * step * RIDE.top; this.t += step; }
    this.t = next; // rounding must not leave the clock a hair short of the end, or the ride never finishes
    this.speed = speedAt(this.t);
    this.accel += ((this.speed - before) / Math.max(dt, 0.001) * 0.25 - this.accel) * Math.min(1, dt * 4);
  }
  skip() { if (this.t < RIDE.duration - 0.45) { this.t = RIDE.duration - 0.45; this.dist = this.total; this.speed = 0; } }
  // what the n-th stretch of track looks like; a tunnel hides the change from fields to towers
  sceneryAt(n) {
    const at = (n + 0.5) * RIDE.segment;
    if (Math.abs(at) < RIDE.segment || Math.abs(at - this.total) < RIDE.segment) return 'platform';
    const k = at / this.total;
    if (k > 0.42 && k < 0.6) return 'tunnel';
    return k <= 0.42 ? this.fromKey : this.toKey;
  }
}
