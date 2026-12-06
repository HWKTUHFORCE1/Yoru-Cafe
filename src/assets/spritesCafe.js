import { rect, dot, disc, sprite } from './pixel.js';

const wood = '#b0773e', woodL = '#d39a5b', woodD = '#7d4a28', woodDD = '#4f2c17', cream = '#e3c995', red = '#b8382f', redL = '#e0654a';
const mirror = (g) => { const m = g.d.slice(); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) g.d[y * g.w + x] = m[y * g.w + (g.w - 1 - x)]; };

function bigFrame(scene, key, w, h, winter, opt = {}) {
  const T = scene.textures, bottom = opt.bottom ?? 4, ext = opt.ext || 0, W = w + 8, H = h + 4 + bottom + ext;
  if (T.exists(key)) T.remove(key);
  const t = T.createCanvas(key, W, H), c = t.getContext(), f = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
  f(0, 0, W, H, '#6a3f22'); c.clearRect(4, 4, w, h);
  f(0, 0, W, 1, '#24150f'); f(0, H - 1, W, 1, '#24150f'); f(0, 0, 1, H, '#24150f'); f(W - 1, 0, 1, H, '#24150f');
  f(1, 1, W - 2, 1, '#a06a3c'); f(1, 2, 3, H - 3, '#8a5a30'); f(W - 4, 2, 3, H - 3, '#53301a');
  f(3, 3, W - 6, 1, '#24150f'); f(3, 4 + h, W - 6, 1, '#24150f');
  if (bottom > 4) { f(0, 4 + h, W, bottom, '#8a5a30'); f(0, 4 + h, W, 1, '#c8904c'); f(0, 4 + h + bottom - 2, W, 2, '#53301a'); }
  const mx = 4 + (w >> 1) - 2; f(mx, 4, 4, h, '#6a3f22'); f(mx, 4, 1, h, '#a06a3c'); f(mx + 3, 4, 1, h, '#3b2010');
  if (!opt.door) { const my = 4 + Math.round(h * 0.4); f(4, my, w, 3, '#6a3f22'); f(4, my, w, 1, '#a06a3c'); f(4, my + 2, w, 1, '#3b2010'); }
  c.globalAlpha = 0.14; c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) c.fillRect(10 + i, 4 + 20 - i, 2, 1); c.globalAlpha = 1;
  if (ext) { f(3, 4 + h + bottom, W - 6, ext, '#7a4a2a'); for (let x = 6; x < W - 6; x += 6) { f(x, 4 + h + bottom, 1, ext, '#5c3419'); f(x + 1, 4 + h + bottom, 1, ext, '#8f5a34'); } f(3, 4 + h + bottom, W - 6, 2, '#a06a3c'); f(3, H - 4, W - 6, 4, '#3b2010'); }
  if (winter) {
    c.fillStyle = '#e8f4ff';
    const frost = (x0, y0, dx, dy, n) => { let x = x0, y = y0; for (let i = 0; i < n; i++) { c.fillRect(x, y, 1, 1); if (i % 3 === 0) c.fillRect(x + dx, y, 1, 1); if (i % 4 === 0) c.fillRect(x, y + dy, 1, 1); x += dx; y += dy; if (i % 5 === 4) c.fillRect(x + dx, y, 2, 1); } };
    frost(4, 4, 1, 1, 16); frost(W - 5, 4, -1, 1, 16); frost(4, 3 + h, 1, -1, 14); frost(W - 5, 3 + h, -1, -1, 14);
    c.globalAlpha = 0.5; for (let x = 4; x < W - 4; x += 2) { c.fillRect(x, 3 + h, 1, 1 + (x % 3)); c.fillRect(x, 4, 1, 1 + (x % 4 === 0 ? 2 : 0)); } c.globalAlpha = 1;
  }
  t.refresh();
}

function bigOutside(scene, key, srcKey, w, h) {
  const T = scene.textures; if (T.exists(key)) T.remove(key);
  const t = T.createCanvas(key, w, h), c = t.getContext(); c.imageSmoothingEnabled = false;
  c.drawImage(T.get(srcKey).getSourceImage(), 0, 0, 56, 28, 0, 0, w, h); t.refresh();
}

export function buildCafe2(scene) {
  const T = scene.textures, S = (k, w, h, fn, o) => sprite(scene, k, w, h, fn, o);
  ['spring', 'winter'].forEach((s) => {
    const win = s === 'winter';
    bigOutside(scene, `ob_L_${s}`, `out_${s}`, 110, 68); bigOutside(scene, `ob_R_${s}`, `out_${s}`, 102, 68); bigOutside(scene, `ob_D_${s}`, `out_${s}`, 66, 36);
    bigFrame(scene, `wf_L_${s}`, 110, 68, win, { bottom: 8 }); bigFrame(scene, `wf_R_${s}`, 102, 68, win, { bottom: 8 });
    bigFrame(scene, `wf_D_${s}`, 66, 36, win, { door: true, ext: 36 });
  });
  const tile = (k, size, fn) => { if (T.exists(k)) T.remove(k); const t = T.createCanvas(k, size, size); fn(t.getContext()); t.refresh(); };
  tile('wall_up', 16, (c) => { c.fillStyle = '#8c5c3a'; c.fillRect(0, 0, 16, 16); for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#7c4e30' : '#9a6a44'; c.fillRect((i * 7) % 16, (i * 5) % 16, 1, 2); } c.fillStyle = '#6a4028'; c.fillRect(0, 15, 16, 1); });
  tile('tile_floor', 16, (c) => { c.fillStyle = '#8c8a8e'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#6e6c72'; c.fillRect(0, 7, 16, 1); c.fillRect(7, 0, 1, 16); c.fillStyle = '#a4a2a6'; c.fillRect(0, 0, 7, 1); c.fillRect(8, 8, 7, 1); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#7a787e' : '#9a989c'; c.fillRect((i * 5 + 2) % 15, (i * 7 + 1) % 15, 2, 1); } });
  S('ceiling', 16, 14, (g) => { rect(g, 0, 0, 16, 14, '#3a2012'); rect(g, 0, 0, 16, 2, '#5a3319'); rect(g, 0, 10, 16, 4, '#2a160a'); rect(g, 0, 10, 16, 1, '#7d4a28'); }, null);

  S('noren_big', 76, 36, (g) => {
    rect(g, 0, 0, 76, 3, woodD); rect(g, 0, 0, 76, 1, wood);
    for (let p = 0; p < 3; p++) { const x = 1 + p * 25; rect(g, x, 3, 24, 28, '#2b3a67'); rect(g, x, 3, 1, 28, '#3d4f85'); rect(g, x + 23, 3, 1, 28, '#1c2547'); rect(g, x, 28, 24, 3, '#d8c49a'); rect(g, x + 2, 31, 20, 1, '#b89a66'); }
    rect(g, 22, 3, 2, 28, '#1c2547'); rect(g, 47, 3, 2, 28, '#1c2547'); rect(g, 26, 32, 24, 4, red); rect(g, 27, 33, 22, 2, '#7e1f22');
  });
  S('sign_big', 80, 28, (g) => { rect(g, 0, 0, 80, 28, '#24150f'); rect(g, 1, 1, 78, 26, '#8a5a30'); rect(g, 2, 2, 76, 24, '#d9a24a'); rect(g, 4, 4, 72, 20, '#3a2010'); rect(g, 6, 0, 1, 1, '#ffcf70'); }, null);
  S('chalk', 90, 54, (g) => { rect(g, 0, 0, 90, 54, '#24150f'); rect(g, 1, 1, 88, 52, '#6a4228'); rect(g, 4, 4, 82, 46, '#24362f'); rect(g, 4, 4, 82, 1, '#3a5248'); rect(g, 4, 49, 82, 1, '#16231e'); }, null);
  S('poster_boba', 40, 58, (g) => {
    rect(g, 0, 0, 40, 58, '#b88a98'); rect(g, 2, 2, 36, 54, '#e8b8c4'); rect(g, 4, 4, 32, 38, '#f0cdd4');
    rect(g, 19, 6, 3, 14, '#3a2420'); rect(g, 12, 18, 16, 3, '#f0e4cc'); rect(g, 13, 21, 14, 18, '#8a5a40'); rect(g, 13, 21, 3, 18, '#b88a68'); rect(g, 14, 32, 12, 6, '#3a2420');
    [[16, 34], [20, 36], [24, 34], [18, 31], [23, 37]].forEach(([x, y]) => dot(g, x, y, '#1a0f0a')); rect(g, 12, 39, 16, 1, '#c8a890');
  }, null);
  S('jars', 232, 24, (g) => {
    rect(g, 0, 20, 232, 4, '#5a3319'); rect(g, 0, 20, 232, 1, '#8a5a30');
    for (let i = 0, x = 4; x < 224; i++, x += 14) {
      if (i % 3 === 2) { rect(g, x, 12, 10, 8, '#e8dcc0'); rect(g, x, 12, 10, 2, '#2b3a67'); rect(g, x + 2, 16, 6, 1, '#2b3a67'); }
      else { const col = i % 3 === 0 ? '#d9893b' : '#78a050'; rect(g, x, 4, 10, 16, '#c8e0dc'); rect(g, x + 1, 8, 8, 11, col); rect(g, x + 1, 8, 8, 1, '#ffffff'); rect(g, x + 1, 1, 8, 3, '#3a2a20'); }
    }
  }, null);
  S('clock', 18, 18, (g) => { disc(g, 9, 9, 8, '#7d4a28'); disc(g, 9, 9, 6, '#ecdcb4'); rect(g, 9, 4, 1, 5, '#24150f'); rect(g, 9, 9, 4, 1, '#24150f'); dot(g, 9, 9, red); });
  S('banner_v', 24, 76, (g) => { rect(g, 0, 0, 24, 5, woodD); rect(g, 0, 0, 24, 1, wood); rect(g, 3, 5, 18, 66, '#e8dcc0'); rect(g, 3, 5, 1, 66, '#fff4d8'); rect(g, 20, 5, 1, 66, '#c8b898'); rect(g, 0, 71, 24, 5, woodD); rect(g, 9, 54, 6, 6, red); rect(g, 10, 55, 4, 4, '#7e1f22'); });
  S('andon', 26, 52, (g) => {
    rect(g, 1, 0, 24, 3, woodD); rect(g, 3, 3, 20, 40, '#ffe8a0'); rect(g, 5, 5, 16, 36, '#fff4c8'); [3, 12, 21].forEach((x) => rect(g, x, 3, 2, 40, woodD)); rect(g, 3, 20, 20, 2, woodD);
    rect(g, 1, 43, 24, 3, woodD); rect(g, 4, 46, 4, 5, woodDD); rect(g, 18, 46, 4, 5, woodDD);
  });
  S('umbrella', 20, 34, (g) => {
    rect(g, 3, 18, 14, 14, '#6a4228'); rect(g, 3, 18, 14, 2, '#8a5a30'); rect(g, 4, 31, 12, 2, woodDD);
    rect(g, 4, 4, 3, 16, '#2b3a67'); rect(g, 8, 0, 3, 20, '#3a3a48'); rect(g, 12, 6, 3, 14, '#1c2547'); rect(g, 8, 0, 3, 1, '#d9a24a');
  });
  S('mat', 70, 32, (g) => { rect(g, 0, 0, 70, 32, '#3a2e24'); rect(g, 2, 2, 66, 28, '#4a3c30'); for (let x = 5; x < 66; x += 6) rect(g, x, 5, 1, 22, '#5a4a3a'); }, null);

  S('bar_tap', 74, 66, (g) => {
    rect(g, 0, 36, 74, 28, woodD); rect(g, 0, 34, 74, 5, '#d9a86a'); rect(g, 0, 34, 74, 1, '#f0cf98'); rect(g, 0, 62, 74, 3, woodDD);
    rect(g, 4, 20, 24, 15, '#c8e0dc'); rect(g, 6, 24, 20, 10, '#d9893b'); rect(g, 6, 24, 20, 1, '#f0b25c'); rect(g, 6, 3, 20, 3, '#3a2a20'); rect(g, 8, 6, 16, 14, '#c8e0dc'); rect(g, 9, 10, 14, 9, '#d9893b');
    rect(g, 32, 20, 24, 15, '#c8e0dc'); rect(g, 34, 24, 20, 10, '#78a050'); rect(g, 34, 3, 20, 3, '#3a2a20'); rect(g, 36, 6, 16, 14, '#c8e0dc'); rect(g, 37, 10, 14, 9, '#78a050');
    rect(g, 58, 26, 14, 9, '#2a2a30'); rect(g, 58, 26, 14, 2, '#4a4a54'); rect(g, 60, 29, 10, 4, '#1a1a1e');
    rect(g, 6, 44, 62, 14, '#2b3a67'); rect(g, 7, 45, 60, 1, '#4a5f9a'); rect(g, 7, 56, 60, 1, '#1c2547');
  });
  S('bar_main', 106, 66, (g) => {
    rect(g, 0, 36, 106, 28, woodD); rect(g, 0, 34, 106, 5, '#d9a86a'); rect(g, 0, 34, 106, 1, '#f0cf98'); rect(g, 0, 62, 106, 3, woodDD);
    rect(g, 6, 41, 34, 18, '#2a1a10'); rect(g, 8, 43, 30, 14, '#3a1f10'); rect(g, 9, 49, 28, 7, '#e8903c'); rect(g, 11, 51, 24, 3, '#ffcf70'); rect(g, 6, 41, 34, 1, '#6a5a4a');
    rect(g, 46, 42, 26, 16, '#c8904c'); rect(g, 46, 42, 26, 1, '#e8b070'); rect(g, 56, 48, 6, 2, '#6a4a20'); rect(g, 76, 42, 26, 16, '#c8904c'); rect(g, 76, 42, 26, 1, '#e8b070'); rect(g, 86, 48, 6, 2, '#6a4a20');
    rect(g, 4, 10, 20, 24, '#3a3a44'); rect(g, 6, 2, 16, 10, '#c8e0dc'); rect(g, 8, 6, 12, 6, '#5a3a24'); rect(g, 4, 10, 20, 2, '#5a5a66'); rect(g, 10, 20, 8, 6, '#8a8a96');
    rect(g, 32, 6, 70, 28, '#b8382f'); rect(g, 32, 6, 70, 2, '#e0654a'); rect(g, 32, 32, 70, 2, '#7e1f22'); rect(g, 38, 0, 58, 8, '#2a2a30'); rect(g, 38, 0, 58, 1, '#6a6a76');
    rect(g, 38, 10, 58, 8, '#2a1a10'); [44, 56, 74, 86].forEach((x) => { rect(g, x, 20, 6, 8, '#3a3a44'); rect(g, x + 1, 26, 4, 6, '#d8c49a'); }); rect(g, 64, 20, 4, 10, '#6a6a76');
  });
  S('display_wide', 82, 44, (g) => {
    rect(g, 0, 0, 82, 3, woodD); rect(g, 1, 3, 80, 26, '#c8e0dc'); rect(g, 1, 3, 80, 1, '#f0e8d0'); rect(g, 4, 5, 3, 22, '#e8f6f4'); rect(g, 1, 15, 80, 1, '#7ea8a0');
    const item = (x, y, t) => { if (t === 0) { rect(g, x, y, 8, 4, '#d9893b'); rect(g, x + 1, y - 1, 6, 1, '#f0b25c'); } else if (t === 1) { rect(g, x, y, 8, 4, cream); rect(g, x, y - 1, 8, 1, '#ffd1de'); dot(g, x + 2, y - 2, red); dot(g, x + 5, y - 2, red); } else if (t === 2) { rect(g, x, y, 7, 4, '#e8c36a'); rect(g, x + 1, y - 1, 5, 1, '#c8a24a'); } else { rect(g, x, y, 7, 4, '#a86a2c'); rect(g, x + 1, y + 1, 5, 1, '#5a2e12'); } };
    for (let i = 0; i < 7; i++) { item(5 + i * 11, 10, i % 4); item(7 + i * 11, 24, (i + 2) % 4); }
    rect(g, 0, 29, 82, 15, woodD); rect(g, 2, 31, 78, 10, '#8a5630'); rect(g, 2, 31, 78, 1, '#a8703c'); rect(g, 0, 42, 82, 2, woodDD);
  });
  S('fridge_big', 46, 76, (g) => {
    rect(g, 1, 0, 44, 75, '#cfc4b0'); rect(g, 1, 0, 44, 3, '#e8dcc4'); rect(g, 1, 30, 44, 2, '#8a7e68'); rect(g, 1, 70, 44, 5, '#9a8c74'); rect(g, 1, 0, 3, 72, '#bdb19c'); rect(g, 41, 2, 4, 68, '#b0a48e');
    rect(g, 36, 8, 3, 16, '#6a5e48'); rect(g, 36, 38, 3, 22, '#6a5e48'); rect(g, 10, 12, 10, 8, '#e08a9a'); rect(g, 12, 14, 6, 4, '#f4b4c0'); rect(g, 10, 42, 9, 10, '#f0d060'); rect(g, 11, 44, 7, 1, '#b09020'); rect(g, 11, 47, 7, 1, '#b09020');
  });
  S('rtable', 48, 38, (g) => {
    for (let y = 0; y < 16; y++) { const hw = Math.round(23 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 8) / 8, 2)))); rect(g, 24 - hw, y, hw * 2, 1, y < 2 ? '#e8b87c' : woodL); }
    for (let y = 16; y < 21; y++) { const hw = Math.round(23 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 8) / 8, 2)))); rect(g, 24 - Math.max(hw, 14), y, Math.max(hw, 14) * 2, 1, woodD); }
    rect(g, 22, 21, 5, 11, woodD); rect(g, 22, 21, 1, 11, wood); rect(g, 14, 32, 21, 4, woodDD); rect(g, 14, 32, 21, 1, woodD);
    rect(g, 11, 5, 9, 5, '#efe4cc'); rect(g, 13, 3, 5, 3, '#fffaf0'); rect(g, 13, 3, 5, 1, '#8a5a30'); rect(g, 29, 3, 6, 9, '#a8d0c0'); rect(g, 29, 3, 1, 9, '#e0f4ec'); rect(g, 31, 0, 2, 3, '#f4a7c0'); dot(g, 32, 0, '#e0668a');
  });
  const chair = (flip) => (g) => {
    rect(g, 0, 0, 4, 26, woodD); rect(g, 0, 0, 4, 1, wood); rect(g, 1, 2, 2, 20, wood); rect(g, 3, 6, 11, 3, woodD); rect(g, 3, 11, 11, 3, woodD);
    rect(g, 4, 14, 10, 6, red); rect(g, 4, 14, 10, 1, redL); rect(g, 4, 19, 10, 1, '#7e1f22'); rect(g, 4, 20, 10, 2, woodL);
    rect(g, 5, 22, 2, 5, woodD); rect(g, 12, 22, 2, 5, woodD); if (flip) mirror(g);
  };
  S('chair_l', 16, 28, chair(false)); S('chair_r', 16, 28, chair(true));
  S('sofa_green', 104, 50, (g) => {
    rect(g, 4, 0, 96, 24, '#4e6e3e'); rect(g, 4, 0, 96, 3, '#6a8a54'); rect(g, 4, 21, 96, 3, '#3a5430');
    rect(g, 0, 12, 14, 32, '#4e6e3e'); rect(g, 90, 12, 14, 32, '#4e6e3e'); rect(g, 0, 12, 14, 3, '#6a8a54'); rect(g, 90, 12, 14, 3, '#6a8a54'); rect(g, 12, 14, 2, 30, '#3a5430'); rect(g, 90, 14, 2, 30, '#3a5430');
    rect(g, 14, 26, 76, 16, '#5a7a48'); rect(g, 14, 26, 76, 2, '#7a9a62'); rect(g, 51, 27, 2, 15, '#3a5430'); rect(g, 14, 42, 76, 3, '#3a5430');
    rect(g, 6, 44, 4, 5, woodDD); rect(g, 94, 44, 4, 5, woodDD); rect(g, 16, 10, 16, 14, '#c8a060'); rect(g, 16, 10, 16, 2, '#e0be80'); [[20, 14], [26, 14], [20, 19], [26, 19]].forEach(([x, y]) => dot(g, x, y, '#8a6a30'));
  });
  S('rug_blue', 150, 76, (g) => {
    rect(g, 0, 2, 150, 70, red); rect(g, 2, 0, 146, 74, red); rect(g, 5, 5, 140, 64, cream); rect(g, 7, 7, 136, 60, '#2b3a67');
    for (let y = 10; y < 64; y += 8) for (let x = 10 + ((y / 8) % 2) * 4; x < 140; x += 8) { rect(g, x, y, 2, 2, '#4a5f9a'); dot(g, x + 1, y - 1, '#4a5f9a'); dot(g, x + 1, y + 2, '#4a5f9a'); dot(g, x - 1, y + 1, '#4a5f9a'); dot(g, x + 2, y + 1, '#4a5f9a'); }
    for (let x = 4; x < 146; x += 3) rect(g, x, 74, 1, 2, cream);
  }, null);
  S('low_table', 58, 30, (g) => {
    rect(g, 1, 4, 56, 14, woodL); rect(g, 1, 4, 56, 2, '#e8b87c'); rect(g, 1, 17, 56, 4, woodD); rect(g, 3, 21, 4, 8, woodDD); rect(g, 51, 21, 4, 8, woodDD);
    rect(g, 12, 0, 7, 12, '#d8eaf0'); rect(g, 13, 4, 5, 6, '#c08a54'); rect(g, 15, 0, 1, 4, red); rect(g, 36, 6, 9, 5, '#2b3a67'); rect(g, 37, 5, 7, 2, '#fffaf0');
  });
  S('floor_lamp', 28, 62, (g) => {
    rect(g, 2, 0, 24, 3, woodD); rect(g, 4, 3, 20, 44, '#ffe8a0'); rect(g, 7, 6, 14, 38, '#fff6d0'); [4, 13, 22].forEach((x) => rect(g, x, 3, 2, 44, woodD)); rect(g, 4, 24, 20, 2, woodD);
    rect(g, 2, 47, 24, 3, woodD); rect(g, 6, 50, 4, 10, woodDD); rect(g, 18, 50, 4, 10, woodDD);
  });
  S('zabuton', 24, 12, (g) => { rect(g, 1, 2, 22, 8, '#1c2547'); rect(g, 2, 1, 20, 1, '#2b3a67'); rect(g, 3, 4, 18, 1, '#d9a24a'); rect(g, 3, 7, 18, 1, '#d9a24a'); });
  S('bonsai', 38, 56, (g) => {
    rect(g, 2, 28, 34, 5, woodL); rect(g, 2, 33, 34, 3, woodD); rect(g, 4, 36, 4, 18, woodDD); rect(g, 30, 36, 4, 18, woodDD); rect(g, 6, 30, 26, 1, '#e8b87c');
    rect(g, 13, 22, 12, 7, '#2b3a67'); rect(g, 13, 22, 12, 1, '#4a5f9a'); rect(g, 18, 12, 3, 11, '#4a2e1c');
    [[19, 8, 8], [10, 13, 5], [28, 13, 5]].forEach(([x, y, r]) => disc(g, x, y, r, '#3f7a48')); [[19, 6, 5], [11, 11, 3], [27, 11, 3]].forEach(([x, y, r]) => disc(g, x, y, r, '#5a9a58'));
  });
  S('counter_front', 34, 34, (g) => {
    rect(g, 0, 2, 34, 12, '#d9a86a'); rect(g, 0, 2, 34, 1, '#f0cf98'); rect(g, 0, 12, 34, 2, '#9c6a3a'); rect(g, 0, 14, 34, 19, woodD);
    rect(g, 1, 16, 32, 14, '#8a5630'); rect(g, 1, 16, 32, 1, '#a8703c'); rect(g, 0, 31, 34, 3, woodDD);
  }, null);
  S('plaque', 66, 18, (g) => { rect(g, 0, 0, 66, 18, '#5a3319'); rect(g, 2, 2, 62, 14, '#e8d3a2'); rect(g, 2, 2, 62, 1, '#fff0c8'); rect(g, 2, 15, 62, 1, '#b89a66'); }, null);
}
