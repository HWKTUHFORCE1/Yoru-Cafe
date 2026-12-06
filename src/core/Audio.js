import { Save } from './SaveManager.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const QUAL = { maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], dom7: [0, 4, 7, 10] };
const PROGS = [
  [{ r: 2, q: 'min7' }, { r: 7, q: 'dom7' }, { r: 0, q: 'maj7' }, { r: 9, q: 'min7' }],
  [{ r: 0, q: 'maj7' }, { r: 9, q: 'min7' }, { r: 2, q: 'min7' }, { r: 7, q: 'dom7' }],
  [{ r: 5, q: 'maj7' }, { r: 4, q: 'min7' }, { r: 2, q: 'min7' }, { r: 7, q: 'dom7' }],
  [{ r: 0, q: 'maj7' }, { r: 5, q: 'maj7' }, { r: 4, q: 'min7' }, { r: 9, q: 'min7' }]
];
const PENT = [0, 2, 4, 7, 9];

class LofiGen {
  constructor(c, out, noise) {
    this.c = c; this.noise = noise; this.bpm = 76; this.step = 0; this.bar = 0; this.tonic = 57; this.prog = PROGS[0]; this.timer = null; this.next = 0;
    this.bus = c.createGain(); this.bus.gain.value = 0.8;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800; lp.Q.value = 0.5;
    const dly = c.createDelay(1); dly.delayTime.value = 0.39; const fb = c.createGain(); fb.gain.value = 0.34;
    const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1500; const wet = c.createGain(); wet.gain.value = 0.28;
    this.bus.connect(lp); lp.connect(out); lp.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(wet); wet.connect(out);
    this.crackle = c.createBufferSource(); this.crackle.buffer = noise; this.crackle.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; const cg = c.createGain(); cg.gain.value = 0.012;
    this.crackle.connect(hp); hp.connect(cg); cg.connect(out); this.crackle.start();
  }
  start() { if (this.timer) return; this.next = this.c.currentTime + 0.1; this.timer = setInterval(() => this.tick(), 50); }
  stop() { clearInterval(this.timer); this.timer = null; }
  tick() {
    while (this.next < this.c.currentTime + 0.25) {
      this.sched(this.step, this.next);
      const sd = 60 / this.bpm / 4; this.next += sd * (this.step % 2 === 0 ? 1.2 : 0.8);
      this.step++; if (this.step % 16 === 0) this.bar++;
    }
  }
  tone(t, freq, dur, vol, type = 'sine', a = 0.01) {
    const c = this.c, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  hit(t, kind, vol) {
    const c = this.c, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(), g = c.createGain();
    f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1700; f.Q.value = 0.7;
    const d = kind === 'hat' ? 0.05 : 0.16; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(this.bus); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.02);
  }
  kick(t) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.25);
  }
  sched(step, t) {
    const s = step % 16;
    if (s === 0 && this.bar % 4 === 0) { this.prog = PROGS[Math.floor(Math.random() * PROGS.length)]; if (this.bar % 16 === 0 && Math.random() < 0.5) this.tonic = 55 + Math.floor(Math.random() * 7); this.bpm = 70 + Math.floor(Math.random() * 12); }
    const ch = this.prog[this.bar % 4], ivs = QUAL[ch.q];
    if (s === 0 || (s === 10 && Math.random() < 0.5)) {
      ivs.forEach((iv, i) => {
        let n = this.tonic + ch.r + iv; while (n > 70) n -= 12; while (n < 55) n += 12;
        const tt = t + i * 0.012 + Math.random() * 0.01, f = midi(n);
        this.tone(tt, f, 2.2, 0.075, 'sine', 0.012); this.tone(tt, f * 2, 1.2, 0.02, 'triangle', 0.005);
      });
    }
    if (s === 0 || (s === 8 && Math.random() < 0.6)) this.tone(t, midi(this.tonic + ch.r - 24), 0.7, 0.3, 'sine', 0.02);
    if (s === 0 || (s === 10 && Math.random() < 0.7)) this.kick(t);
    if (s === 4 || s === 12) this.hit(t, 'snare', 0.22);
    if (s % 2 === 0) this.hit(t, 'hat', 0.03 + Math.random() * 0.03);
    if (s % 2 === 1 && Math.random() < 0.25) this.hit(t, 'hat', 0.02);
    if ([2, 6, 7, 11, 14].includes(s) && Math.random() < 0.2) {
      const n = this.tonic + 12 + PENT[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0);
      this.tone(t, midi(n), 1.1, 0.06, 'triangle', 0.015);
    }
    if (Math.random() < 0.06) this.hit(t, 'hat', 0.01);
  }
}

class Library {
  constructor() { this.tracks = []; this.idx = 0; this.el = new window.Audio(); this.el.preload = 'auto'; this.target = 0; this.active = false; this.el.addEventListener('ended', () => this.next()); }
  async scan() {
    let t = [];
    try {
      if (window.yoru) t = await window.yoru.listMusic();
      else {
        const g = import.meta.glob('/music/*.{mp3,ogg,wav,flac,m4a}', { eager: true, query: '?url', import: 'default' });
        t = Object.entries(g).map(([p, u]) => ({ name: p.split('/').pop().replace(/\.[^.]+$/, ''), url: u }));
      }
    } catch (e) { t = []; }
    this.tracks = t; this.idx = Math.floor(Math.random() * Math.max(1, t.length));
    return t.length;
  }
  load() { if (!this.tracks.length) return; this.el.src = this.tracks[this.idx].url; }
  play() { if (!this.tracks.length) return; this.active = true; if (!this.el.src) this.load(); this.el.play().catch(() => {}); }
  pause() { this.active = false; this.el.pause(); }
  next() { if (!this.tracks.length) return; this.idx = (this.idx + 1) % this.tracks.length; this.load(); if (this.active) this.el.play().catch(() => {}); }
  get name() { return this.tracks[this.idx]?.name || ''; }
}

class AudioManager {
  constructor() { this.ctx = null; this.season = 'spring'; this.lib = new Library(); this.libCount = 0; }
  get cfg() { return Save.data.audio; }
  async init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; const c = this.ctx = new C();
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb; this.master = c.createGain(); this.master.connect(c.destination);
    this.lofiGain = c.createGain(); this.ambGain = c.createGain(); this.lofiGain.connect(this.master); this.ambGain.connect(this.master);
    this.lofiGain.gain.value = 0; this.ambGain.gain.value = 0;
    this.gen = new LofiGen(c, this.lofiGain, nb);
    this.buildAmbience();
    this.libCount = await this.lib.scan();
    setInterval(() => this.tick(), 40);
    this.apply(); this.setSeason(this.season);
  }
  get useLib() { return this.cfg.lofi.src !== 'gen' && this.libCount > 0; }
  async rescan() { this.libCount = await this.lib.scan(); this.apply(); return this.libCount; }
  buildAmbience() {
    const c = this.ctx, mk = () => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random()); return s; };
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0; this.rainGain.connect(this.ambGain);
    const r1 = mk(), b1 = c.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 3800; b1.Q.value = 0.35; const g1 = c.createGain(); g1.gain.value = 0.2; r1.connect(b1); b1.connect(g1); g1.connect(this.rainGain);
    const r2 = mk(), l2 = c.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 700; const g2 = c.createGain(); g2.gain.value = 0.12; r2.connect(l2); l2.connect(g2); g2.connect(this.rainGain);
    this.windGain = c.createGain(); this.windGain.gain.value = 0; this.windGain.connect(this.ambGain);
    const w1 = mk(), bw = c.createBiquadFilter(); bw.type = 'bandpass'; bw.frequency.value = 550; bw.Q.value = 1.1;
    const mod = c.createGain(); mod.gain.value = 0.55; w1.connect(bw); bw.connect(mod); mod.connect(this.windGain);
    const lf1 = c.createOscillator(); lf1.frequency.value = 0.11; const lg1 = c.createGain(); lg1.gain.value = 260; lf1.connect(lg1); lg1.connect(bw.frequency); lf1.start();
    const lf2 = c.createOscillator(); lf2.frequency.value = 0.07; const lg2 = c.createGain(); lg2.gain.value = 0.4; lf2.connect(lg2); lg2.connect(mod.gain); lf2.start();
    const w2 = mk(), hw = c.createBiquadFilter(); hw.type = 'bandpass'; hw.frequency.value = 1500; hw.Q.value = 3; const wg2 = c.createGain(); wg2.gain.value = 0.08; w2.connect(hw); hw.connect(wg2); wg2.connect(this.windGain);
    const lf3 = c.createOscillator(); lf3.frequency.value = 0.09; const lg3 = c.createGain(); lg3.gain.value = 500; lf3.connect(lg3); lg3.connect(hw.frequency); lf3.start();
    setInterval(() => { if (this.season === 'spring' && this.ctx.state === 'running' && Math.random() < 0.5) this.plink(); }, 140);
  }
  plink() {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 3500; f.Q.value = 6; g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(f); f.connect(g); g.connect(this.rainGain); s.start(t, Math.random()); s.stop(t + 0.1);
  }
  // station sounds, played on the weather channel so its volume and mute apply
  chime() {
    if (!this.ctx) return; const c = this.ctx, t0 = c.currentTime + 0.02;
    [[659, 0], [523, 0.28], [587, 0.56]].forEach(([f, at]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.16, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.7);
      o.connect(g); g.connect(this.ambGain); o.start(t0 + at); o.stop(t0 + at + 0.75);
    });
  }
  // wheels on the rails: a low roll with a double clack at each rail joint
  rumble(seconds) {
    if (!this.ctx) return; this.hush(); const c = this.ctx, t0 = c.currentTime + 0.05, out = c.createGain(); out.connect(this.ambGain); this.rolling = out;
    const burst = (t, len, freq, vol, type = 'lowpass') => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(len * 0.3, 1.4)); g.gain.linearRampToValueAtTime(0.0001, t + len);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05);
    };
    burst(t0, seconds, 170, 0.5);
    for (let at = 1.4; at < seconds - 1.4; at += 0.52) { burst(t0 + at, 0.07, 900, 0.16, 'bandpass'); burst(t0 + at + 0.13, 0.07, 700, 0.13, 'bandpass'); }
  }
  hush() { if (this.rolling) { this.rolling.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); this.rolling = null; } }
  setSeason(s) {
    this.season = s; if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(s === 'spring' ? 0.45 : 0, t, 1.2); this.windGain.gain.setTargetAtTime(s === 'winter' ? 0.7 : 0, t, 1.2);
  }
  apply() {
    if (!this.ctx) return; const t = this.ctx.currentTime, L = this.cfg.lofi, A = this.cfg.amb;
    const on = L.play && !L.mute, v = on ? L.vol : 0;
    const lib = this.useLib;
    this.lofiGain.gain.setTargetAtTime(!lib && on ? v : 0, t, 0.25);
    this.lib.target = lib && on ? v : 0;
    if (L.play && !lib) this.gen.start(); else this.gen.stop();
    if (L.play && lib) this.lib.play(); else this.lib.pause();
    this.ambGain.gain.setTargetAtTime(A.mute ? 0 : A.vol, t, 0.25);
    Save.write();
  }
  tick() {
    const e = this.lib.el; const d = this.lib.target - e.volume; if (Math.abs(d) < 0.004) e.volume = Math.min(1, Math.max(0, this.lib.target)); else e.volume = Math.min(1, Math.max(0, e.volume + d * 0.15));
  }
  setVol(ch, v) { this.cfg[ch].vol = Math.max(0, Math.min(1, v)); this.apply(); }
  toggleMute(ch) { this.cfg[ch].mute = !this.cfg[ch].mute; this.apply(); }
  togglePlay() { this.cfg.lofi.play = !this.cfg.lofi.play; this.apply(); }
  cycleSource() { const o = ['auto', 'gen', 'lib'], L = this.cfg.lofi; L.src = o[(o.indexOf(L.src) + 1) % 3]; this.apply(); }
  nextTrack() { if (this.useLib) this.lib.next(); }
  sourceLabel() { return this.useLib ? `Your music (${this.libCount} tracks)` : 'Generated lo-fi'; }
  nowPlaying() { return this.useLib ? this.lib.name : 'Infinite lo-fi generator'; }
}

export const Audio = new AudioManager();
