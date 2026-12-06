// Graphics presets, the FPS counter and automatic resolution.
// The target machine is a thin laptop with integrated graphics (Intel UHD/HD 620),
// where the cost is mostly "pixels x lights", so both are budgeted here.

// ladder: internal 3D heights the auto-resolution can move between (the HUD is unaffected)
export const PRESETS = [
  // two-tone shading, outlines, rim light, painted sky and water (anime: true)
  { id: 'anime', name: 'Anime', ladder: [360, 432, 504, 576, 648, 720, 810], start: 2, samples: 0, bloom: 1.05, lights: 10, bloomPasses: 2, rays: true, effects: true, density: 0.7, aa: 1, anime: true, shadows: 1024 },
  { id: 'smooth', name: 'Smooth', ladder: [360, 432, 504, 576, 648, 720, 810], start: 3, samples: 0, bloom: 1, lights: 10, bloomPasses: 2, rays: true, effects: true, density: 0.7, aa: 1 },
  { id: 'high', name: 'High', ladder: [648, 720, 810, 900, 1080], start: 3, samples: 4, bloom: 1, lights: 16, bloomPasses: 2, rays: true, effects: true, density: 1, aa: 1, shadows: 2048 },
  { id: 'saver', name: 'Battery saver', ladder: [288, 324, 360, 432, 540], start: 3, samples: 0, bloom: 0.9, lights: 6, bloomPasses: 1, rays: false, effects: false, density: 0.4, aa: 1 },
  { id: 'retro', name: 'Retro pixel', ladder: [270], start: 0, samples: 0, bloom: 0.8, lights: 8, bloomPasses: 1, rays: false, effects: true, density: 0.7, aa: 0, retro: true }
];
export const FPS_LIMITS = [60, 30];

const load = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch (e) { return fallback; } };
const save = (key, v) => { try { localStorage.setItem(key, String(v)); } catch (e) { /* ignore */ } };

export const BUILD = '1.1.5 chat+shadows';
// People who saved a preset in an older build get the new Anime look once, then keep whatever they pick.
if (load('yoru-3d-preset-v', '') !== '2') { save('yoru-3d-preset', 'anime'); save('yoru-3d-preset-v', '2'); }
export const settings = {
  preset: Math.max(0, PRESETS.findIndex((p) => p.id === load('yoru-3d-preset', 'anime'))),
  limit: load('yoru-3d-fps', '60') === '30' ? 30 : 60,
  counter: load('yoru-3d-counter', 'on') !== 'off',
  mode: load('yoru-view-mode', '3d') === '2d' ? '2d' : '3d',
  get quality() { return PRESETS[this.preset]; },
  nextPreset(d = 1) { this.preset = (this.preset + (d < 0 ? -1 : 1) + PRESETS.length) % PRESETS.length; save('yoru-3d-preset', this.quality.id); return this.quality.name; },
  nextLimit() { this.limit = this.limit === 60 ? 30 : 60; save('yoru-3d-fps', this.limit); return this.limit; },
  toggleMode() { this.mode = this.mode === '3d' ? '2d' : '3d'; save('yoru-view-mode', this.mode); return this.mode; },
  toggleCounter() { this.counter = !this.counter; save('yoru-3d-counter', this.counter ? 'on' : 'off'); return this.counter; }
};

// Skips screen refreshes so no more than `limit` frames are drawn each second.
export class Limiter {
  constructor() { this.next = 0; }
  ready(now, limit) {
    const step = 1000 / limit;
    if (now < this.next - 2.5) return false; // small allowance for refresh jitter
    this.next = now - this.next > step ? now + step : this.next + step;
    return true;
  }
}

export class Meter {
  constructor() { this.fps = 0; this.ms = 0; this.worst = 0; this.reset(0); }
  reset(now) { this.from = now; this.count = 0; this.sum = 0; this.max = 0; }
  frame(now, interval) {
    this.count++; this.sum += interval; this.max = Math.max(this.max, interval);
    if (now - this.from < 500) return;
    this.fps = Math.round(this.count * 1000 / (now - this.from)); this.ms = this.sum / this.count; this.worst = this.max;
    this.reset(now);
  }
}

// Lowers the 3D resolution when frames arrive late and raises it again when there is room.
export class Governor {
  constructor() { this.reset([576], 0, 0); }
  reset(ladder, start, now) { this.ladder = ladder; this.i = start; this.ceiling = ladder.length - 1; this.ceilingUntil = 0; this.raisedAt = -1e9; this.struggling = 0; this.pause(now); }
  // ignore the next couple of seconds (loading, shader compiling, area changes)
  pause(now, ms = 2000) { this.from = now + ms; this.times = []; this.good = 0; }
  height(max = Infinity) { return Math.min(this.ladder[this.i], max); }
  frame(now, interval, limit, max = Infinity) {
    if (now < this.from || interval > 250) return;
    this.times.push(interval);
    if (now - this.from < 1000 || this.times.length < 10) return;
    // leave out the slowest tenth so one hiccup does not count
    const t = this.times.sort((a, b) => a - b).slice(0, Math.ceil(this.times.length * 0.9));
    const avg = t.reduce((a, b) => a + b, 0) / t.length, budget = 1000 / limit;
    this.times = []; this.from = now;
    if (avg > budget * 1.1) {
      this.good = 0;
      if (this.i === 0) { this.struggling++; return; }
      // if the last step up caused this, do not try that size again for a while
      if (now - this.raisedAt < 4000) { this.ceiling = this.i - 1; this.ceilingUntil = now + 45000; }
      this.i = Math.max(0, this.i - (avg > budget * 1.5 ? 2 : 1));
      this.pause(now, 250);
    } else {
      this.struggling = 0;
      if (avg > budget * 1.04) { this.good = 0; return; }
      if (++this.good < 4) return;
      this.good = 0;
      let top = this.ladder.findIndex((h) => h >= max); if (top < 0) top = this.ladder.length - 1;
      if (now < this.ceilingUntil) top = Math.min(top, this.ceiling);
      if (this.i < top) { this.i++; this.raisedAt = now; this.pause(now, 250); }
    }
  }
}
