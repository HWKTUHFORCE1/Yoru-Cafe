import { rect, dot, disc, sprite } from './pixel.js';

const PETS = {
  dog: { b: '#d9a050', d: '#a8702c', w: '#e6cfa4', ear: 'point', tail: 'curl' },
  rabbit: { b: '#d8c4a4', d: '#a89070', w: '#ece0c8', ear: 'long', tail: 'puff' },
  tanuki: { b: '#8a6a50', d: '#4a382c', w: '#d8c4a0', ear: 'round', tail: 'ring' }
};

function petFrame(g, f, p) {
  const { b, d, w } = p, long = p.ear === 'long', hy = long ? 3 : 2;
  const ears = (x, y) => { if (long) { rect(g, 11, 0, 2, 3, b); rect(g, 14, 0, 2, 3, b); dot(g, 12, 1, '#e8a0a0'); } else { rect(g, x, y, 2, 2, d); rect(g, x + 4, y, 2, 2, d); } };
  const tail = (x, y) => { if (p.tail === 'puff') rect(g, x, y + 1, 3, 3, w); else if (p.tail === 'ring') { rect(g, x, y, 3, 4, b); dot(g, x + 1, y + 1, d); dot(g, x + 1, y + 3, d); } else { rect(g, x, y, 3, 2, b); rect(g, x, y + 2, 2, 3, d); } };
  if (f < 2) {
    rect(g, 3, 5, 10, 5, b); rect(g, 4, 9, 8, 1, w); rect(g, 11, hy, 6, 8 - hy, b); ears(11, 1);
    rect(g, 14, 5, 3, 2, w); dot(g, 15, 3 + (long ? 1 : 0), '#1a1020'); dot(g, 16, 5, '#3a2a2a');
    if (p.ear === 'round') { rect(g, 13, 3, 4, 2, d); dot(g, 15, 3, '#e6cfa4'); }
    tail(0, 2 + f);
    rect(g, 4 + f, 10, 2, 3, b); rect(g, 10 - f, 10, 2, 3, b); rect(g, 6 - f, 10, 2, 3, d); rect(g, 12 - f, 10, 2, 3, w);
  } else if (f === 2) {
    rect(g, 3, 5, 9, 8, b); rect(g, 5, 8, 4, 5, w); rect(g, 6, hy - 1, 7, 6, b);
    if (long) { rect(g, 7, 0, 2, 3, b); rect(g, 10, 0, 2, 3, b); } else { rect(g, 6, 0, 2, 2, d); rect(g, 11, 0, 2, 2, d); }
    dot(g, 8, 3, '#1a1020'); dot(g, 11, 3, '#1a1020'); dot(g, 10, 5, '#3a2a2a'); tail(0, 10);
  } else {
    rect(g, 2, 6, 14, 6, b); rect(g, 3, 5, 12, 1, b); rect(g, 11, 7, 5, 5, b);
    if (long) { rect(g, 12, 3, 2, 4, b); rect(g, 15, 3, 2, 4, b); } else { rect(g, 15, 6, 2, 2, d); rect(g, 11, 6, 2, 2, d); }
    tail(0, 8); rect(g, 12, 9, 3, 1, '#1a1020'); rect(g, 12, 11, 4, 1, w);
  }
}

function tile(scene, key, size, fn) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, size, size), c = t.getContext(); fn(c); t.refresh();
}
const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

function building(scene, key, w, h, o) {
  sprite(scene, key, w, h, (g) => {
    const flat = !!o.flat, roofH = flat ? 6 : Math.round(h * 0.36);
    if (flat) { rect(g, 0, 0, w, roofH, o.roof); rect(g, 0, 0, w, 1, o.trim); rect(g, 0, roofH - 1, w, 1, o.roofD); if (o.winter) rect(g, 0, 0, w, 2, '#f4f8ff'); }
    else {
      for (let y = 0; y < roofH; y++) {
        const inset = Math.round((1 - y / (roofH - 1)) * w * 0.2);
        for (let x = inset; x < w - inset; x++) { const c = (y % 4 < 2) !== ((x + (y >> 2) * 3) % 8 < 1) ? o.roof : o.roofD; rect(g, x, y, 1, 1, c); }
        if (o.winter && y < 4) rect(g, inset, y, w - inset * 2, 1, y < 3 ? '#f4f8ff' : '#cfdcf2');
      }
      rect(g, 0, roofH - 1, w, 2, o.trim);
      if (o.winter) for (let x = 3; x < w - 3; x += 5) rect(g, x, roofH + 1, 1, 2 + (x % 3), '#e8f2ff');
    }
    rect(g, 2, roofH, w - 4, h - roofH, o.wall);
    for (let y = roofH + 2; y < h - 3; y += 5) rect(g, 2, y, w - 4, 1, o.wallD);
    rect(g, 2, h - 3, w - 4, 3, o.trim); rect(g, 2, roofH, 2, h - roofH, o.trim); rect(g, w - 4, roofH, 2, h - roofH, o.trim);
    const dw = 14, dx = (w - dw) >> 1, dy = h - 24;
    if (flat) {
      const cols = Math.floor((w - 12) / 12), rows = Math.floor((h - 44) / 12);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const lit = rnd(r * 13 + c * 7 + w) > 0.35; rect(g, 6 + c * 12, roofH + 6 + r * 12, 8, 8, o.trim); rect(g, 7 + c * 12, roofH + 7 + r * 12, 6, 6, lit ? '#ffd98a' : '#2a3040'); }
    } else {
      [8, w - 8 - 14].forEach((x) => { rect(g, x, roofH + 8, 14, 14, o.trim); rect(g, x + 2, roofH + 10, 10, 10, '#ffcf70'); rect(g, x + 2, roofH + 14, 10, 1, '#b07a30'); rect(g, x + 6, roofH + 10, 1, 10, '#b07a30'); rect(g, x - 1, roofH + 22, 16, 2, o.wallD); });
    }
    rect(g, dx - 1, dy - 1, dw + 2, 25, o.trim); rect(g, dx, dy, dw, 24, o.door); rect(g, dx + 3, dy + 3, 8, 10, '#ffcf70'); rect(g, dx + 3, dy + 3, 8, 1, '#fff0b0'); dot(g, dx + dw - 3, dy + 15, '#ffd98a');
    const ay = dy - 7;
    for (let x = dx - 5; x < dx + dw + 5; x++) rect(g, x, ay, 1, 6, ((x - dx + 5) >> 2) % 2 ? o.awn : '#d8c49a');
    rect(g, dx - 5, ay + 6, dw + 10, 1, o.wallD); if (o.winter) rect(g, dx - 5, ay - 1, dw + 10, 2, '#f4f8ff');
    if (o.clock) { disc(g, w >> 1, roofH + 8, 5, '#d8c49a'); disc(g, w >> 1, roofH + 8, 4, '#f0e0b8'); rect(g, w >> 1, roofH + 5, 1, 4, '#24150f'); rect(g, w >> 1, roofH + 8, 3, 1, '#24150f'); }
  });
}

export function buildTown(scene) {
  ['dog', 'rabbit', 'tanuki'].forEach((k) => [0, 1, 2, 3].forEach((f) => sprite(scene, `${k}${f}`, 18, 14, (g) => petFrame(g, f, PETS[k]), '#2a1710')));
  sprite(scene, 'bowl', 14, 8, (g) => { rect(g, 1, 3, 12, 4, '#b8382f'); rect(g, 0, 2, 14, 2, '#d4703f'); rect(g, 2, 2, 10, 1, '#8a5a30'); rect(g, 3, 1, 3, 1, '#a8703c'); rect(g, 7, 0, 3, 2, '#a8703c'); });
  sprite(scene, 'bowl_full', 14, 8, (g) => { rect(g, 1, 3, 12, 4, '#b8382f'); rect(g, 0, 2, 14, 2, '#d4703f'); rect(g, 2, 0, 10, 3, '#a8703c'); rect(g, 4, 0, 2, 1, '#c8904c'); rect(g, 8, 1, 2, 1, '#6a4020'); });

  ['spring', 'winter'].forEach((s) => {
    const win = s === 'winter';
    tile(scene, `ground_${s}`, 32, (c) => {
      c.fillStyle = win ? '#dfe8f4' : '#3f6b3a'; c.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 36; i++) { c.fillStyle = win ? (i % 2 ? '#c8d6ea' : '#f4f8ff') : (i % 3 ? '#4c7c44' : '#2f5530'); c.fillRect(Math.floor(rnd(i) * 31), Math.floor(rnd(i + 99) * 31), win ? 3 : 1, win ? 1 : 2); }
      if (!win) for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f4a7c0' : '#ffe0a0'; c.fillRect(Math.floor(rnd(i + 300) * 30), Math.floor(rnd(i + 400) * 30), 1, 1); }
    });
    tile(scene, `path_${s}`, 32, (c) => {
      c.fillStyle = win ? '#b8bcc8' : '#7a6a58'; c.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x += 10) { const ox = (y / 8) % 2 ? 5 : 0; c.fillStyle = win ? '#d0d6e4' : '#9a8a72'; c.fillRect(x + ox + 1, y + 1, 8, 6); c.fillStyle = win ? '#f4f8ff' : '#b0a088'; c.fillRect(x + ox + 1, y + 1, 8, 1); }
      if (!win) { c.fillStyle = '#6a8ab0'; c.fillRect(6, 12, 6, 1); c.fillRect(20, 24, 5, 1); }
    });
    tile(scene, `walk_${s}`, 32, (c) => {
      c.fillStyle = win ? '#c4cad8' : '#8a8478'; c.fillRect(0, 0, 32, 32);
      c.fillStyle = win ? '#aeb6c8' : '#6e685e'; c.fillRect(0, 15, 32, 1); c.fillRect(15, 0, 1, 32);
      for (let i = 0; i < 10; i++) { c.fillStyle = win ? '#f4f8ff' : '#9a948a'; c.fillRect(Math.floor(rnd(i + 7) * 30), Math.floor(rnd(i + 17) * 30), win ? 3 : 2, 1); }
    });
    tile(scene, `road_${s}`, 32, (c) => {
      c.fillStyle = win ? '#4a4c58' : '#2e2e3a'; c.fillRect(0, 0, 32, 32);
      c.fillStyle = '#d8c49a'; c.fillRect(2, 15, 12, 2);
      for (let i = 0; i < 14; i++) { c.fillStyle = win ? '#e0e8f4' : '#4a5070'; c.fillRect(Math.floor(rnd(i + 3) * 28), Math.floor(rnd(i + 8) * 30), win ? 2 : 4, 1); }
    });
    sprite(scene, `tree_${s}`, 44, 52, (g) => {
      rect(g, 19, 30, 6, 20, '#4a2e1c'); rect(g, 19, 30, 2, 20, '#6a4428'); rect(g, 16, 46, 12, 4, '#4a2e1c');
      if (!win) { [[22, 14, 12], [11, 20, 9], [33, 20, 9], [22, 26, 9]].forEach(([x, y, r]) => disc(g, x, y, r, '#d46e97')); [[22, 12, 10], [12, 18, 7], [32, 18, 7], [20, 24, 6]].forEach(([x, y, r]) => disc(g, x, y, r, '#f4a7c0')); for (let i = 0; i < 12; i++) rect(g, 8 + Math.floor(rnd(i) * 28), 6 + Math.floor(rnd(i + 5) * 24), 2, 1, '#ffd1de'); }
      else { rect(g, 21, 16, 2, 16, '#4a2e1c'); rect(g, 12, 18, 10, 2, '#4a2e1c'); rect(g, 22, 12, 10, 2, '#4a2e1c'); rect(g, 8, 14, 2, 6, '#4a2e1c'); rect(g, 32, 8, 2, 6, '#4a2e1c'); [[10, 18, 5], [31, 12, 5], [22, 10, 4], [20, 30, 5]].forEach(([x, y, r]) => disc(g, x, y, r, '#f4f8ff')); }
    });
    sprite(scene, `pine_${s}`, 30, 46, (g) => {
      rect(g, 13, 38, 4, 8, '#4a2e1c');
      [[15, 4, 6], [15, 14, 9], [15, 24, 12], [15, 33, 14]].forEach(([x, y, r], i) => { for (let yy = 0; yy < 10; yy++) { const hw = Math.round(r * (yy / 9)); rect(g, x - hw, y + yy - 4 + i, hw * 2 + 1, 1, yy % 3 ? '#2f5d36' : '#3f7a48'); if (win && yy < 3) rect(g, x - hw, y + yy - 4 + i, hw * 2 + 1, 1, '#f4f8ff'); } });
    });
    sprite(scene, `pond_${s}`, 86, 42, (g) => {
      for (let y = 0; y < 40; y++) for (let x = 0; x < 84; x++) { const dx = (x - 42) / 42, dy = (y - 20) / 20; if (dx * dx + dy * dy <= 1) dot(g, x + 1, y + 1, win ? (y % 6 < 3 ? '#cfe0f4' : '#bcd0e8') : (y % 6 < 3 ? '#2f4a6a' : '#3a5a80')); }
      if (!win) { rect(g, 20, 14, 8, 1, '#6a90c0'); rect(g, 50, 24, 10, 1, '#6a90c0'); disc(g, 60, 16, 3, '#3f7a48'); dot(g, 60, 14, '#f4a7c0'); } else { rect(g, 18, 12, 12, 1, '#f4f8ff'); rect(g, 52, 26, 10, 1, '#f4f8ff'); }
    });
    sprite(scene, `bush_${s}`, 20, 14, (g) => { disc(g, 6, 8, 5, win ? '#e8f0fa' : '#2f5d36'); disc(g, 13, 8, 6, win ? '#f4f8ff' : '#3f7a48'); if (!win) { dot(g, 5, 6, '#f4a7c0'); dot(g, 14, 5, '#f4a7c0'); } });
  });
  sprite(scene, 'lamp_post', 12, 44, (g) => { rect(g, 5, 10, 2, 32, '#3b2d24'); rect(g, 3, 40, 6, 3, '#3b2d24'); rect(g, 2, 2, 8, 9, '#ffd98a'); rect(g, 3, 3, 6, 7, '#fff0b0'); rect(g, 1, 1, 10, 2, '#3b2d24'); rect(g, 4, 10, 4, 1, '#3b2d24'); });
  sprite(scene, 'bench', 28, 18, (g) => { rect(g, 1, 2, 26, 4, '#8a5630'); rect(g, 1, 2, 26, 1, '#b0773e'); rect(g, 1, 7, 26, 4, '#b0773e'); rect(g, 1, 11, 26, 1, '#5a3319'); rect(g, 3, 12, 3, 5, '#3b2418'); rect(g, 22, 12, 3, 5, '#3b2418'); });
  sprite(scene, 'puddle', 20, 6, (g) => { rect(g, 2, 1, 16, 4, '#4a6a9a'); rect(g, 4, 0, 12, 1, '#4a6a9a'); rect(g, 4, 5, 12, 1, '#4a6a9a'); rect(g, 5, 2, 6, 1, '#8ab0d8'); rect(g, 12, 3, 3, 1, '#ffcf70'); }, null);
  sprite(scene, 'planter', 20, 18, (g) => { rect(g, 1, 8, 18, 9, '#6a4a34'); rect(g, 1, 8, 18, 2, '#8a6a4c'); disc(g, 7, 6, 4, '#3f7a48'); disc(g, 13, 5, 5, '#4c8a4f'); dot(g, 10, 3, '#f4a7c0'); dot(g, 5, 5, '#ffe0a0'); });
  sprite(scene, 'skyline', 640, 80, (g) => {
    for (let i = 0; i < 16; i++) {
      const x = i * 42 - 4, h = 30 + Math.floor(rnd(i + 2) * 46), ww = 30 + Math.floor(rnd(i + 9) * 12); rect(g, x, 80 - h, ww, h, i % 2 ? '#1c2038' : '#232846');
      for (let y = 80 - h + 4; y < 76; y += 6) for (let xx = x + 3; xx < x + ww - 3; xx += 5) if (rnd(xx * 3 + y) > 0.55) rect(g, xx, y, 2, 3, '#ffd98a');
      if (i % 3 === 0) rect(g, x + (ww >> 1), 80 - h - 8, 1, 8, '#6a708a');
    }
  }, null);

  const B = (key, w, h, o) => ['spring', 'winter'].forEach((s) => building(scene, `${key}_${s}`, w, h, { ...o, winter: s === 'winter' }));
  B('b_cafe', 92, 92, { wall: '#7a4a2a', wallD: '#5c3419', trim: '#3b2010', roof: '#8a2f3a', roofD: '#6a2230', awn: '#b8382f', door: '#4a2812' });
  B('b_pet', 84, 88, { wall: '#d8b88a', wallD: '#b8956a', trim: '#6a4a34', roof: '#4a7a8a', roofD: '#3a6070', awn: '#4a8a6a', door: '#5a3a24' });
  B('b_general', 92, 88, { wall: '#c8a070', wallD: '#a8804e', trim: '#5a3a24', roof: '#5a4a6a', roofD: '#463a54', awn: '#d9a24a', door: '#4a2e1c' });
  B('b_farm', 84, 80, { wall: '#a8784a', wallD: '#8a5c34', trim: '#4a2e1c', roof: '#6a8a4a', roofD: '#527038', awn: '#78a050', door: '#4a2e1c' });
  B('b_station', 110, 90, { wall: '#c4b090', wallD: '#a89470', trim: '#4a3a2c', roof: '#3a4a6a', roofD: '#2c3a54', awn: '#2b3a67', door: '#3a2a1c', clock: true });
  B('b_dept', 116, 140, { flat: true, wall: '#8a7a68', wallD: '#6e6050', trim: '#3a3228', roof: '#4a4058', roofD: '#383044', awn: '#b8382f', door: '#2a2018' });
  B('b_equip', 100, 128, { flat: true, wall: '#6a6a78', wallD: '#54545f', trim: '#2c2c36', roof: '#3a3a48', roofD: '#2a2a36', awn: '#e0a040', door: '#202028' });
  B('b_boutique', 100, 120, { flat: true, wall: '#a8788a', wallD: '#8a5c6e', trim: '#4a2c38', roof: '#6a3a4c', roofD: '#522c3a', awn: '#e0a0c0', door: '#3a2028' });
  B('b_cstation', 120, 100, { wall: '#9a9aa8', wallD: '#7e7e8c', trim: '#34343e', roof: '#2b3a67', roofD: '#1c2547', awn: '#3a5a9a', door: '#2a2a34', clock: true });
}
