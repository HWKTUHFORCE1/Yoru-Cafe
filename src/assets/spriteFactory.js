import { makeGrid, rect, dot, disc, outline, paint, sprite } from './pixel.js';
import { P } from './palette.js';

const PLAYER_PAL = { skin: '#e8bd98', hair: '#17151b', hairH: '#34313a', shirt: '#17191f', shirtS: '#343943', apron: '#17191f', apronL: '#555b66', pants: '#20232b', shoe: '#090a0d', jacket: true };
const CUSTOMER_PALS = [
  { skin: '#f2c9a0', hair: '#6a3b1e', hairH: '#8a5a30', shirt: '#9a4a3a', shirtS: '#6e3024', apron: '#6a4a2a', apronL: '#8a6a40', pants: '#3a3a4a', shoe: '#2a1a10' },
  { skin: '#e8b88a', hair: '#1a1a22', hairH: '#3a3a4a', shirt: '#4a7a8a', shirtS: '#2f5260', apron: '#2a4a6a', apronL: '#3a6a8a', pants: '#4a3a2a', shoe: '#2a1a10' },
  { skin: '#f6d2b0', hair: '#c8903a', hairH: '#e0b060', shirt: '#8a6aa8', shirtS: '#5e4a78', apron: '#6a4a88', apronL: '#8a6aa8', pants: '#2e3a5c', shoe: '#3a2418' },
  { skin: '#d9a577', hair: '#8a2a3a', hairH: '#b04a5a', shirt: '#5a9a6a', shirtS: '#3a6a48', apron: '#3a6a48', apronL: '#5a9a6a', pants: '#3a3a3a', shoe: '#2a1a10' }
];

function charFrame(g, dir, f, pal) {
  const { skin, hair, hairH, shirt, shirtS, apron, apronL, pants, shoe } = pal;
  const by = -(f % 2), lift = f === 1 ? 1 : 0, liftR = f === 3 ? 1 : 0;
  [[5, lift], [8, liftR]].forEach(([lx, l]) => { rect(g, lx, 17, 3, 4 - l, pants); rect(g, lx, 21 - l, 3, 2, shoe); });
  const armL = f === 1 ? 1 : f === 3 ? -1 : 0, armR = -armL;
  rect(g, 4, 10 + by, 8, 8, shirt); rect(g, 4, 16 + by, 8, 1, shirtS);
  if (pal.jacket) {
    rect(g, 4, 10 + by, 2, 7, '#080a0e'); rect(g, 10, 10 + by, 2, 7, '#080a0e');
    rect(g, 6, 10 + by, 1, 7, '#303640'); rect(g, 9, 10 + by, 1, 7, '#303640');
    rect(g, 7, 10 + by, 2, 7, '#555d68'); rect(g, 6, 11 + by, 2, 2, '#11151b');
    rect(g, 8, 11 + by, 2, 2, '#11151b'); rect(g, 7, 13 + by, 1, 4, '#aeb5bf');
    dot(g, 10, 15 + by, '#c5ccd4'); dot(g, 5, 15 + by, '#707987');
  }
  if (dir === 'down' || dir === 'up') {
    rect(g, 2, 11 + by + armL, 2, 5, shirt); rect(g, 12, 11 + by + armR, 2, 5, shirt);
    rect(g, 2, 16 + by + armL, 2, 2, skin); rect(g, 12, 16 + by + armR, 2, 2, skin);
  } else { rect(g, 6, 11 + by + armL, 3, 5, shirt); rect(g, 6, 16 + by + armL, 3, 2, skin); }
  if (dir !== 'up' && !pal.jacket) { rect(g, 5, 13 + by, 6, 5, apron); rect(g, 5, 13 + by, 6, 1, apronL); rect(g, 7, 14 + by, 2, 2, apronL); }
  if (pal.jacket && dir === 'up') { rect(g, 4, 10 + by, 8, 7, '#111319'); rect(g, 7, 10 + by, 2, 7, '#444b56'); }
  else { rect(g, 5, 10 + by, 1, 1, apron); rect(g, 10, 10 + by, 1, 1, apron); rect(g, 7, 14 + by, 2, 1, apron); }
  rect(g, 4, 3 + by, 8, 7, skin); rect(g, 5, 2 + by, 6, 1, skin);
  if (dir === 'down') {
    rect(g, 4, 1 + by, 8, 3, hair); rect(g, 5, 0 + by, 6, 1, hair);
    rect(g, 4, 3 + by, 2, 3, hair); rect(g, 10, 4 + by, 2, 2, hair);
    rect(g, 6, 2 + by, 4, 1, hairH); rect(g, 7, 4 + by, 2, 1, hair);
    dot(g, 6, 6 + by, '#1a1020'); dot(g, 9, 6 + by, '#1a1020');
    dot(g, 5, 8 + by, '#eba08c'); dot(g, 10, 8 + by, '#eba08c'); dot(g, 5, 2 + by, hairH);
  } else if (dir === 'up') {
    rect(g, 4, 1 + by, 8, 9, hair); rect(g, 5, 0 + by, 6, 1, hair); rect(g, 6, 2 + by, 3, 1, hairH);
  } else {
    rect(g, 4, 1 + by, 8, 3, hair); rect(g, 5, 0 + by, 6, 1, hair);
    const bx = dir === 'left' ? 8 : 4; rect(g, bx, 3 + by, 4, 6, hair);
    dot(g, dir === 'left' ? 5 : 10, 6 + by, '#1a1020'); dot(g, dir === 'left' ? 4 : 11, 8 + by, '#eba08c'); dot(g, dir === 'left' ? 6 : 9, 2 + by, hairH);
  }
}

export function buildChar(scene, key, pal) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const sheet = scene.textures.createCanvas(key, 64, 96), sc = sheet.getContext();
  ['down', 'up', 'left', 'right'].forEach((d, r) => {
    for (let f = 0; f < 4; f++) {
      const g = makeGrid(16, 24);
      if (d === 'right') { charFrame(g, 'left', f, pal); const m = g.d.slice(); for (let y = 0; y < 24; y++) for (let x = 0; x < 16; x++) g.d[y * 16 + x] = m[y * 16 + (15 - x)]; }
      else charFrame(g, d, f, pal);
      outline(g, '#1b1220'); paint(sc, g, f * 16, r * 24); sheet.add(`${d}_${f}`, 0, f * 16, r * 24, 16, 24);
    }
  });
  sheet.refresh();
}

function catFrame(g, f) {
  const o = '#d98a3d', od = '#a8601f', w = '#e6cfa4';
  if (f < 2) {
    rect(g, 3, 5, 10, 5, o); rect(g, 4, 9, 8, 1, w); rect(g, 11, 2, 6, 6, o); rect(g, 11, 1, 2, 2, od); rect(g, 15, 1, 2, 2, od);
    rect(g, 14, 5, 3, 2, w); dot(g, 15, 3, '#1a1020'); dot(g, 16, 5, '#e58a8a');
    rect(g, 0, 2 + f, 3, 2, o); rect(g, 0, 4, 2, 3, od); rect(g, 4 + f, 10, 2, 3, o); rect(g, 10 - f, 10, 2, 3, o);
    rect(g, 6 - f, 10, 2, 3, od); rect(g, 12 - f, 10, 2, 3, w); rect(g, 4, 6, 2, 1, od); rect(g, 8, 6, 2, 1, od);
  } else if (f === 2) {
    rect(g, 3, 5, 9, 8, o); rect(g, 5, 8, 4, 5, w); rect(g, 6, 1, 7, 6, o); rect(g, 6, 0, 2, 2, od); rect(g, 11, 0, 2, 2, od);
    dot(g, 8, 3, '#1a1020'); dot(g, 11, 3, '#1a1020'); dot(g, 10, 5, '#e58a8a'); rect(g, 0, 10, 4, 3, o); rect(g, 7, 6, 3, 1, od);
  } else {
    rect(g, 2, 6, 14, 6, o); rect(g, 3, 5, 12, 1, o); rect(g, 11, 7, 5, 5, o); rect(g, 15, 6, 2, 2, od); rect(g, 11, 6, 2, 2, od);
    rect(g, 0, 9, 3, 2, od); rect(g, 4, 7, 2, 1, od); rect(g, 8, 7, 2, 1, od); rect(g, 12, 9, 3, 1, '#1a1020'); rect(g, 12, 11, 4, 1, w);
  }
}

export function buildTextures(scene) {
  const T = scene.textures;
  const mk = (k, w, h) => { if (T.exists(k)) T.remove(k); return T.createCanvas(k, w, h); };
  buildChar(scene, 'player', PLAYER_PAL);
  CUSTOMER_PALS.forEach((p, i) => buildChar(scene, `cust${i}`, p));
  [0, 1, 2, 3].forEach((f) => sprite(scene, `cat${f}`, 18, 14, (g) => catFrame(g, f), '#2a1710'));

  const fl = mk('floor', 32, 32), fc = fl.getContext();
  const planks = ['#b98249', '#ad7740', '#c28b50', '#a66f3a'];
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) for (let p = 0; p < 4; p++) {
    const y = ty * 16 + p * 4, base = planks[(tx * 3 + ty * 5 + p) % 4];
    fc.fillStyle = base; fc.fillRect(tx * 16, y, 16, 4); fc.fillStyle = '#6e4424'; fc.fillRect(tx * 16, y + 3, 16, 1);
    fc.fillStyle = '#d29c62'; fc.fillRect(tx * 16, y, 16, 1); fc.fillStyle = '#6e4424'; fc.fillRect(tx * 16 + ((p * 7 + tx * 5 + ty * 3) % 14) + 1, y, 1, 3);
    fc.fillStyle = '#9a6633'; fc.fillRect(tx * 16 + ((p * 5 + 3) % 12) + 2, y + 1, 3, 1);
  }
  fl.refresh();
  const wd = mk('wall_wood', 16, 16), dc = wd.getContext();
  dc.fillStyle = '#7a4a2a'; dc.fillRect(0, 0, 16, 16);
  [0, 8].forEach((x) => { dc.fillStyle = '#5c3419'; dc.fillRect(x + 7, 0, 1, 16); dc.fillStyle = '#8f5a34'; dc.fillRect(x, 0, 1, 16); dc.fillStyle = '#6a3f22'; dc.fillRect(x + 3, 4, 1, 5); });
  dc.fillStyle = '#4a2812'; dc.fillRect(0, 0, 16, 1); dc.fillStyle = '#a06a3c'; dc.fillRect(0, 1, 16, 1); wd.refresh();
  sprite(scene, 'baseboard', 16, 4, (g) => { rect(g, 0, 0, 16, 4, '#4a2812'); rect(g, 0, 0, 16, 1, '#8a5a30'); rect(g, 0, 3, 16, 1, '#2a160a'); }, null);

  buildOutside(scene);

  sprite(scene, 'drop', 1, 5, (g) => { rect(g, 0, 0, 1, 4, '#a9c6e8'); dot(g, 0, 4, '#ffffff'); }, null);
  sprite(scene, 'streak', 1, 4, (g) => { rect(g, 0, 0, 1, 3, 'rgba(190,220,255,0.85)'); dot(g, 0, 3, '#ffffff'); }, null);
  sprite(scene, 'petal', 3, 2, (g) => { rect(g, 0, 0, 2, 1, P.pink); rect(g, 1, 1, 2, 1, P.pinkL); }, null);
  sprite(scene, 'flake', 2, 2, (g) => { rect(g, 0, 0, 2, 2, '#ffffff'); }, null);
  sprite(scene, 'flake1', 1, 1, (g) => { dot(g, 0, 0, '#dce8f8'); }, null);
  sprite(scene, 'ripple', 6, 1, (g) => { rect(g, 1, 0, 4, 1, 'rgba(200,225,255,0.8)'); }, null);
  sprite(scene, 'heart', 7, 6, (g) => { [[1, 0], [2, 0], [4, 0], [5, 0]].forEach(([x, y]) => dot(g, x, y, '#ff6f8f')); rect(g, 0, 1, 7, 2, '#ff6f8f'); rect(g, 1, 3, 5, 1, '#ff6f8f'); rect(g, 2, 4, 3, 1, '#e04a70'); dot(g, 3, 5, '#e04a70'); dot(g, 1, 1, '#ffc0d0'); }, null);

  const gl = mk('glow', 96, 96), gc = gl.getContext(); const steps = [0.5, 0.32, 0.2, 0.11, 0.05];
  for (let y = 0; y < 96; y += 2) for (let x = 0; x < 96; x += 2) { const d = Math.hypot(x - 48, y - 48) / 48; if (d >= 1) continue; gc.fillStyle = `rgba(255,255,255,${steps[Math.floor(d * 5)]})`; gc.fillRect(x, y, 2, 2); }
  gl.refresh();

  buildProps(scene);
}

function buildOutside(scene) {
  const make = (key, spring) => sprite(scene, key, 56, 28, (g) => {
    const sky = spring ? ['#3a4252', '#454d5e', '#515a6b', '#5d6678'] : ['#1f2b4a', '#27355a', '#314166', '#3c4c74'];
    for (let y = 0; y < 18; y++) for (let x = 0; x < 56; x++) { const band = Math.min(3, Math.floor(y / 5)), nb = Math.min(3, band + ((y % 5 === 4 && (x + y) % 2) ? 1 : 0)); dot(g, x, y, sky[nb]); }
    if (spring) { [[8, 6, 6], [22, 4, 7], [40, 7, 6], [50, 3, 5]].forEach(([x, y, r]) => { disc(g, x, y, r - 2, '#626b7d'); rect(g, x - r, y + 1, r * 2, 2, '#626b7d'); }); }
    else for (let i = 0; i < 9; i++) dot(g, (i * 13 + 5) % 56, (i * 7) % 9, '#c8d4f0');
    const bld = spring ? '#232838' : '#1a2238';
    [[0, 9, 10, 12], [11, 6, 9, 15], [22, 10, 8, 11], [32, 5, 11, 16], [44, 9, 12, 12]].forEach(([x, y, w, h], i) => {
      rect(g, x, y, w, h, bld); if (!spring) { rect(g, x, y - 1, w, 2, '#e9f1ff'); rect(g, x + 1, y - 2, w - 2, 1, '#ffffff'); }
      for (let wy = y + 3; wy < y + h - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if ((wx * 3 + wy + i) % 3) dot(g, wx, wy, '#ffcf70');
    });
    if (spring) {
      rect(g, 41, 12, 3, 13, '#3b2518'); rect(g, 40, 16, 1, 3, '#3b2518'); rect(g, 44, 14, 1, 3, '#3b2518');
      [[42, 8, 6], [36, 11, 5], [48, 11, 5], [41, 13, 5], [46, 15, 4]].forEach(([x, y, r]) => disc(g, x, y, r, P.pinkD));
      [[42, 7, 5], [37, 10, 4], [48, 10, 4], [43, 13, 3]].forEach(([x, y, r]) => disc(g, x, y, r, P.pink));
      [[40, 5], [44, 8], [37, 9], [49, 9], [42, 11]].forEach(([x, y]) => rect(g, x, y, 2, 1, P.pinkL));
      rect(g, 4, 14, 2, 9, '#3b2518'); disc(g, 5, 12, 4, P.pinkD); disc(g, 5, 11, 3, P.pink); dot(g, 4, 10, P.pinkL); dot(g, 6, 12, P.pinkL);
    } else {
      rect(g, 6, 16, 3, 7, '#2b1d14'); [[7, 12, 2], [7, 15, 3], [7, 18, 4]].forEach(([x, y, r]) => { rect(g, x - r, y, r * 2 + 1, 3, '#244a3a'); rect(g, x - r, y, r * 2 + 1, 1, '#ffffff'); });
    }
    const gr = spring ? ['#20242e', '#2a2f3b', '#343a48'] : ['#c9d6ec', '#e3ecfa', '#f4f8ff'];
    for (let y = 21; y < 28; y++) rect(g, 0, y, 56, 1, gr[Math.min(2, (y - 21) > 4 ? 2 : (y - 21) > 1 ? 1 : 0)]);
    if (spring) { [[6, 24, 12], [28, 25, 10], [44, 23, 9]].forEach(([x, y, w]) => { rect(g, x, y, w, 2, '#4f6a8a'); rect(g, x + 2, y, w - 5, 1, '#8fb0d4'); }); rect(g, 31, 22, 1, 4, '#ffcf70'); rect(g, 12, 22, 1, 2, '#ffcf70'); }
    else { for (let i = 0; i < 8; i++) dot(g, (i * 9 + 3) % 56, 22 + (i % 5), '#ffffff'); rect(g, 0, 21, 56, 1, '#ffffff'); }
  }, null);
  make('out_spring', true); make('out_winter', false);
}

function buildProps(scene) {
  const S = (k, w, h, fn, o) => sprite(scene, k, w, h, fn, o);
  S('boba', 12, 16, (g) => {
    rect(g, 6, 0, 2, 5, P.red); rect(g, 6, 0, 1, 5, P.redL); rect(g, 2, 3, 8, 1, '#d8ece8'); rect(g, 2, 4, 8, 1, '#f0e8d0');
    rect(g, 2, 5, 8, 9, '#c8e0dc'); rect(g, 3, 6, 6, 5, '#c08a54'); rect(g, 3, 6, 6, 1, '#e8c79a'); rect(g, 3, 11, 6, 3, '#6a4426');
    [[3, 12], [5, 13], [7, 12], [4, 11], [8, 13]].forEach(([x, y]) => dot(g, x, y, '#1a0f0a')); rect(g, 3, 6, 1, 7, '#f0e8d0'); rect(g, 3, 14, 6, 1, '#a8c8c0');
  });
  S('register', 16, 14, (g) => {
    rect(g, 1, 6, 14, 7, '#3b3f48'); rect(g, 1, 6, 14, 1, '#7a808c'); rect(g, 3, 1, 10, 5, '#2a2d34'); rect(g, 4, 2, 8, 3, '#7fe09a'); rect(g, 5, 3, 3, 1, '#2f6b4a');
    for (let x = 3; x < 13; x += 3) rect(g, x, 8, 2, 2, '#d2c4ac'); rect(g, 2, 11, 12, 1, P.red);
  });
  S('plant', 18, 28, (g) => {
    rect(g, 4, 18, 10, 9, '#b8582f'); rect(g, 3, 17, 12, 3, '#d4703f'); rect(g, 5, 26, 8, 1, '#7e3a1f'); rect(g, 4, 20, 2, 6, '#d4703f'); rect(g, 8, 8, 2, 10, P.greenD);
    [[9, 6, 5], [4, 10, 4], [14, 10, 4], [6, 14, 3], [12, 14, 3]].forEach(([x, y, r]) => disc(g, x, y, r, P.green));
    [[9, 4, 3], [5, 9, 2], [13, 9, 2]].forEach(([x, y, r]) => disc(g, x, y, r, P.greenL)); dot(g, 11, 12, '#ff8fb0'); dot(g, 6, 7, '#ff8fb0');
  });
  S('bookshelf', 34, 44, (g) => {
    rect(g, 0, 0, 34, 43, P.woodD); rect(g, 0, 0, 34, 2, P.wood);
    const cols = ['#b8382f', '#2b3a67', '#4c8a4f', '#d9a24a', '#8a4a8a', '#d8c49a', '#3a6a8a'];
    for (let r = 0; r < 3; r++) {
      const y = 3 + r * 13; rect(g, 2, y, 30, 11, '#3b2010'); let x = 3, i = r * 3;
      while (x < 30) { const w = 2 + ((i * 5) % 3), h = 7 + ((i * 3) % 4); rect(g, x, y + 11 - h, w, h, cols[(i * 2 + r) % 7]); rect(g, x, y + 11 - h, 1, h, 'rgba(255,255,255,0.3)'); x += w + 1; i++; }
      rect(g, 1, y + 11, 32, 2, P.wood);
    }
    rect(g, 0, 41, 34, 2, P.woodDD);
  });
  S('lantern', 14, 26, (g) => {
    rect(g, 7, 0, 1, 5, '#24150f'); rect(g, 4, 4, 6, 2, '#24150f'); rect(g, 2, 6, 10, 12, P.red); rect(g, 1, 8, 12, 8, P.red); rect(g, 3, 7, 3, 9, P.redL);
    rect(g, 2, 8, 10, 1, '#24150f'); rect(g, 1, 12, 12, 1, '#24150f'); rect(g, 2, 15, 10, 1, '#24150f'); rect(g, 4, 18, 6, 2, '#24150f'); rect(g, 6, 20, 2, 4, '#d9a24a'); rect(g, 6, 11, 2, 2, P.amber);
  });
  S('oven', 32, 38, (g) => {
    rect(g, 0, 0, 32, 37, '#5a4a40'); rect(g, 0, 0, 32, 2, '#8a7464'); rect(g, 2, 3, 28, 7, '#3e332c');
    [6, 12, 18].forEach((x) => { rect(g, x, 5, 4, 4, '#b8382f'); dot(g, x + 1, 6, '#e0654a'); });
    rect(g, 22, 5, 6, 3, '#2a2d34'); dot(g, 24, 6, '#7fe09a');
    rect(g, 3, 12, 26, 20, '#2a1a10'); rect(g, 5, 14, 22, 16, '#3a1f10'); rect(g, 6, 24, 20, 5, '#e8903c'); rect(g, 8, 26, 16, 2, '#ffcf70');
    rect(g, 6, 20, 20, 1, '#6a5a4a'); rect(g, 6, 26, 20, 1, '#6a5a4a'); rect(g, 3, 10, 26, 2, '#c9b898'); rect(g, 3, 32, 26, 1, '#6a5a4a');
    rect(g, 3, 34, 3, 3, '#3e332c'); rect(g, 26, 34, 3, 3, '#3e332c');
  });
  S('storage', 46, 48, (g) => {
    rect(g, 0, 0, 3, 47, P.woodD); rect(g, 43, 0, 3, 47, P.woodD); rect(g, 0, 0, 46, 2, P.wood);
    [15, 30, 45].forEach((y) => { rect(g, 0, y, 46, 3, P.wood); rect(g, 0, y + 2, 46, 1, P.woodDD); });
    const box = (x, y, w, h) => { rect(g, x, y, w, h, '#c8964e'); rect(g, x, y, w, 1, '#e0b070'); rect(g, x + (w >> 1), y, 1, h, '#e8d29a'); };
    box(5, 5, 12, 10); box(18, 8, 9, 7); box(28, 4, 13, 11);
    rect(g, 5, 20, 8, 10, '#d8c49a'); rect(g, 6, 22, 6, 2, '#b8382f'); rect(g, 15, 22, 7, 8, '#7a5a3a'); rect(g, 15, 22, 7, 1, '#a0784a'); rect(g, 24, 19, 8, 11, '#c8964e'); rect(g, 34, 22, 6, 8, '#4c8a4f'); rect(g, 34, 22, 6, 1, '#78b45b');
    box(5, 34, 14, 11); rect(g, 21, 36, 8, 9, '#d8c49a'); rect(g, 31, 33, 10, 12, '#c8964e'); rect(g, 31, 33, 10, 1, '#e0b070');
  });
  S('box', 22, 18, (g) => {
    rect(g, 1, 3, 20, 14, '#c8964e'); rect(g, 1, 3, 20, 3, '#e0b070'); rect(g, 10, 3, 3, 14, '#e8d29a'); rect(g, 1, 14, 20, 3, '#a8763a');
    rect(g, 3, 8, 5, 4, '#d8c49a'); rect(g, 4, 9, 3, 1, '#b8382f'); rect(g, 15, 9, 4, 3, '#b8382f'); rect(g, 2, 0, 18, 3, '#d8a860'); rect(g, 2, 0, 18, 1, '#f0cf98');
  });
  S('prep', 38, 32, (g) => {
    rect(g, 0, 8, 38, 6, '#d9a86a'); rect(g, 0, 8, 38, 1, '#f0cf98'); rect(g, 0, 13, 38, 2, '#9c6a3a'); rect(g, 1, 15, 36, 15, P.woodD); rect(g, 3, 17, 14, 11, '#8a5630'); rect(g, 21, 17, 14, 11, '#8a5630'); rect(g, 1, 29, 36, 2, P.woodDD);
    rect(g, 6, 3, 10, 6, '#e8d3a2'); rect(g, 7, 2, 8, 1, '#e8d3a2'); rect(g, 20, 6, 10, 2, '#b0773e'); rect(g, 19, 5, 2, 4, '#7d4a28'); rect(g, 29, 5, 2, 4, '#7d4a28');
    rect(g, 32, 2, 5, 6, P.cream); rect(g, 33, 3, 3, 1, P.red); rect(g, 3, 9, 3, 1, '#efe2c0'); rect(g, 12, 10, 4, 1, '#efe2c0');
  });
  S('terminal', 32, 32, (g) => {
    rect(g, 0, 16, 32, 5, '#d9a86a'); rect(g, 0, 16, 32, 1, '#f0cf98'); rect(g, 2, 21, 28, 10, P.woodD); rect(g, 4, 23, 11, 7, '#8a5630'); rect(g, 17, 23, 11, 7, '#8a5630');
    rect(g, 7, 2, 18, 12, '#3b3f48'); rect(g, 8, 3, 16, 9, '#1c2a28'); rect(g, 9, 4, 8, 1, '#7fe09a'); rect(g, 9, 6, 11, 1, '#7fe09a'); rect(g, 9, 8, 6, 1, '#7fe09a'); rect(g, 5, 14, 22, 3, '#5a5f6a'); rect(g, 5, 14, 22, 1, '#8a909c');
  });
  S('cup_icon', 12, 14, (g) => {
    rect(g, 0, 0, 12, 1, '#d8c49a'); rect(g, 1, 1, 1, 12, '#d8c49a'); rect(g, 10, 1, 1, 12, '#d8c49a'); rect(g, 2, 13, 8, 1, '#d8c49a'); rect(g, 11, 4, 1, 5, '#d8c49a');
  }, '#24150f');
  S('cupmini', 8, 10, (g) => { rect(g, 0, 0, 8, 2, '#c8c8c8'); rect(g, 1, 2, 6, 7, '#ffffff'); rect(g, 1, 2, 1, 7, '#e8e8e8'); rect(g, 2, 9, 4, 1, '#c8c8c8'); rect(g, 3, 5, 2, 2, '#9a9a9a'); });
  S('pastry_icon', 12, 8, (g) => { rect(g, 2, 2, 8, 5, '#ffffff'); rect(g, 1, 3, 10, 3, '#ffffff'); rect(g, 3, 1, 6, 1, '#e8e8e8'); rect(g, 3, 5, 6, 2, '#c0c0c0'); rect(g, 4, 3, 1, 1, '#d8d8d8'); rect(g, 7, 3, 1, 1, '#d8d8d8'); });
}
