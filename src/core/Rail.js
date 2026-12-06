// The train at a station platform. This is only the timetable and the movement;
// the 2D scene and the 3D view both draw it from `x` and `door`.
export const TRACK_Y = 450; // middle of the rails: 2D y, which is Z in 3D
export const CAR = { length: 92, gap: 6, count: 3 };

const FAR = 1150;
const easeOut = (k) => 1 - (1 - k) ** 2.4;
const easeIn = (k) => k ** 2.2;

export default class Rail {
  constructor(stationX) {
    this.stop = stationX; this.x = stationX + FAR; this.state = 'away'; this.t = 0; this.wait = 14;
    this.hold = 0; this.door = 0; this.waiting = null; this.ready = 0; this.dist = FAR; this.dur = 5;
  }
  get visible() { return this.state !== 'away'; }
  // how fast it is going right now, 0..1
  get speed() {
    if (this.state === 'arriving') return (1 - Math.min(1, this.t / this.dur)) ** 1.4;
    if (this.state === 'leaving') return Math.min(1, this.t / this.dur) ** 1.2;
    return 0;
  }
  arrive(dist = FAR, dur = 5) { this.state = 'arriving'; this.t = 0; this.dist = dist; this.dur = dur; this.x = this.stop + dist; this.door = 0; }
  // you are on the platform with a ticket: bring a train in, open the doors, then call `done`
  board(done) {
    this.waiting = done; this.ready = 0;
    if (this.state === 'stopped') this.hold = Math.max(this.hold, 3);
    else if (!(this.state === 'arriving' && this.x - this.stop < 420)) this.arrive(520, 2.8);
  }
  // you have just stepped off: it waits a moment, then pulls out
  alight() { this.state = 'stopped'; this.x = this.stop; this.door = 1; this.hold = 2.6; this.waiting = null; }

  update(dt) {
    if (this.state === 'away') { this.wait -= dt; if (this.wait <= 0) this.arrive(); return; }
    if (this.state === 'arriving') {
      this.t += dt; const k = Math.min(1, this.t / this.dur);
      this.x = this.stop + this.dist * (1 - easeOut(k));
      if (k >= 1) { this.state = 'stopped'; this.hold = 7; }
      return;
    }
    if (this.state === 'stopped') {
      if (!this.waiting) this.hold -= dt;
      const open = this.waiting || this.hold > 0.8 ? 1 : 0;
      this.door = open ? Math.min(1, this.door + dt * 1.8) : Math.max(0, this.door - dt * 1.8);
      if (this.waiting && this.door >= 1) {
        this.ready += dt;
        if (this.ready > 0.5) { const done = this.waiting; this.waiting = null; this.hold = 2; done(); }
      } else if (!this.waiting && this.hold <= 0 && this.door === 0) { this.state = 'leaving'; this.t = 0; }
      return;
    }
    this.t += dt; const k = Math.min(1, this.t / 5.5);
    this.dur = 5.5; this.x = this.stop - FAR * easeIn(k);
    if (k >= 1) { this.state = 'away'; this.wait = 32; }
  }
}
