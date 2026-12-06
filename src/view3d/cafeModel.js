// The 2D café, rebuilt in 3D. Every position comes from CafeScene's layout
// (2D x -> world X, 2D y -> world Z) and the textures are the game's own pixel art.
import { Builder, MAT } from './renderer.js';
import { CJK } from '../ui/ui.js';

export const WALL_Z = 138;   // back wall, same line where the 2D floor begins
export const CEIL = 138;     // the 2D wall is 138px tall, so heights map 1:1
const SOUTH = 364;
const TABLES = [[73, 205], [287, 208], [298, 296], [489, 300]];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function buildCafeModel(R, textures) {
  const src = (key) => textures.get(key).getSourceImage();
  const cache = new Map();
  const tx = (key, opt) => { if (!cache.has(key)) cache.set(key, R.texture(src(key), opt)); return cache.get(key); };
  // texture + uv rectangle for a pixel region of a game sprite
  const crop = (key, x, y, w, h) => { const s = src(key); return { tex: tx(key), uv: [x / s.width, y / s.height, (x + w) / s.width, (y + h) / s.height] }; };

  // A canvas painted with 2D-game coordinates, supersampled so lettering stays sharp.
  const painted = (w, h, fn, k = 4) => {
    const c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.imageSmoothingEnabled = false; fn(g); return R.texture(c);
  };
  const jp = (g, x, y, text, size, color, bold) => {
    g.font = `${bold ? 'bold ' : ''}${size}px ${CJK}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n'); lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.15));
  };
  const signTex = (w, h, text, size, color, bg) => painted(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } jp(g, w / 2, h / 2 + 0.5, text, size, color, true); });
  const tile = (g, key, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const s = src(key); for (let j = y; j < y + h; j += s.height) for (let i = x; i < x + w; i += s.width) g.drawImage(s, i, j); g.restore(); };
  const sprite = (g, key, cx, bottom) => { const s = src(key); g.drawImage(s, cx - s.width / 2, bottom - s.height); };

  const B = new Builder(160), emissive = (c, e = 0.9) => ({ color: c, emit: e, mat: MAT.UNLIT });

  /* ----- floor, ceiling, walls ----- */
  const floorTex = R.texture(src('floor'), { repeat: true }), tileTex = R.texture(src('tile_floor'), { repeat: true });
  B.top(0, 0, WALL_Z, 640, SOUTH - WALL_Z, { tex: floorTex, uv: [0, 0, 640 / 32, (SOUTH - WALL_Z) / 32], mat: MAT.FLOOR });
  B.top(399, 0.15, 156, 231, 76, { tex: tileTex, uv: [0, 0, 231 / 16, 76 / 16], mat: MAT.FLOOR });
  const mat = src('mat'); B.top(194 - 35, 0.35, 180 - 32, mat.width, mat.height, { tex: tx('mat') });
  B.top(94 - 75, 0.3, 340 - 76, 150, 76, { tex: tx('rug_blue') });

  const backWall = painted(640, CEIL, (g) => {
    tile(g, 'wall_up', 0, 0, 640, 102); tile(g, 'wall_wood', 0, 102, 640, 32); tile(g, 'baseboard', 0, 134, 640, 4); tile(g, 'ceiling', 0, 0, 640, 14);
  });
  B.front(0, 0, WALL_Z, 640, CEIL, { tex: backWall });

  // wall decorations stand out from the wall as solid objects
  const decor = (key, cx, bottom, depth, text) => {
    const s = src(key), left = cx - s.width / 2, top = bottom - s.height;
    const face = painted(s.width, s.height, (g) => { g.drawImage(s, 0, 0); text?.(g, cx - left, -top); });
    B.relief(s, face, left, CEIL - bottom, WALL_Z, depth);
  };
  decor('banner_v', 143, 98, 2.5, (g, x, dy) => jp(g, x, 40 + dy, 'お\n茶', 11, '#2a1a10'));
  decor('clock', 372, 72, 6);
  decor('chalk', 526, 72, 4, (g, x, dy) => [['コーヒー  ¥280', '#e8dcc0'], ['お菓子    ¥300', '#e8a8c8'], ['タピオカ  ¥520', '#a8d8e8']].forEach(([t, c], i) => jp(g, x, 28 + i * 14 + dy, t, 10, c)));
  decor('poster_boba', 601, 78, 2.5, (g, x, dy) => jp(g, x, 66 + dy, 'お茶', 9, '#7e1f22'));
  decor('jars', 511, 100, 8);

  // the other three walls reuse the same plaster, wainscot and trim
  const plain = painted(256, CEIL, (g) => { tile(g, 'wall_up', 0, 0, 256, 102); tile(g, 'wall_wood', 0, 102, 256, 32); tile(g, 'baseboard', 0, 134, 256, 4); tile(g, 'ceiling', 0, 0, 256, 14); }, 2);
  const wall = (a, b) => B.quad([[a[0], CEIL, a[1]], [b[0], CEIL, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]], { tex: plain, uv: [0, 0, 1, 1], color: '#e8e0e0' });
  for (let i = 0; i < 3; i++) {
    const d = (SOUTH - WALL_Z) / 3, z = WALL_Z + i * d;
    wall([0, z + d], [0, z]); wall([640, z], [640, z + d]);
  }
  for (let i = 0; i < 4; i++) wall([640 - i * 160, SOUTH], [480 - i * 160, SOUTH]);

  B.quad([[0, CEIL, SOUTH], [640, CEIL, SOUTH], [640, CEIL, WALL_Z], [0, CEIL, WALL_Z]], { color: '#4a2c1a' });
  for (let x = 40; x < 640; x += 80) B.box(x - 4, CEIL - 7, WALL_Z, 8, 7, SOUTH - WALL_Z, { color: '#2a160a' });
  [WALL_Z, 250, SOUTH - 6].forEach((z) => B.box(0, CEIL - 10, z, 640, 10, 6, { color: '#3a2012' }));
  // corner and wall posts
  [[0, 138], [634, 138], [0, 358], [634, 358], [0, 248], [634, 248]].forEach(([x, z]) => B.box(x, 0, z, 6, CEIL, 6, { color: '#4f2c17' }));

  // framed art and shoji panels on the walls the 2D view never showed
  const shoji = painted(60, 72, (g) => {
    g.fillStyle = '#4f2c17'; g.fillRect(0, 0, 60, 72); g.fillStyle = '#f2dfb0'; g.fillRect(4, 4, 52, 64);
    g.fillStyle = '#7d4a28'; for (let x = 4; x <= 56; x += 13) g.fillRect(x - 1, 4, 2, 64); for (let y = 4; y <= 68; y += 16) g.fillRect(4, y - 1, 52, 2);
  });
  [150, 330, 510].forEach((x) => {
    [x - 32, x + 29].forEach((fx) => B.box(fx, 30, SOUTH - 4, 3, 76, 4, { color: '#4f2c17' }));
    [29, 104].forEach((fy) => B.box(x - 32, fy, SOUTH - 4, 64, 3, 4, { color: '#4f2c17' }));
    B.box(x - 0.8, 32, SOUTH - 2.4, 1.6, 72, 1.6, { color: '#7d4a28' });
    [50, 68, 86].forEach((fy) => B.box(x - 29, fy, SOUTH - 2.4, 58, 1.4, 1.6, { color: '#7d4a28' }));
  });
  [150, 330, 510].forEach((x) => B.quad([[x + 30, 104, SOUTH - 0.8], [x - 30, 104, SOUTH - 0.8], [x - 30, 32, SOUTH - 0.8], [x + 30, 32, SOUTH - 0.8]], { tex: shoji, emit: 0.22 }));
  const scroll = painted(24, 76, (g) => { sprite(g, 'banner_v', 12, 76); jp(g, 12, 34, '一\n期\n一\n会', 9, '#2a1a10'); });
  B.quad([[1, 108, 216], [1, 108, 192], [1, 32, 192], [1, 32, 216]], { tex: scroll });
  B.quad([[639, 108, 282], [639, 108, 306], [639, 32, 306], [639, 32, 282]], { tex: scroll });
  // hanging rods give the scrolls some depth
  [[0, 204], [636.5, 294]].forEach(([x, z]) => [30, 107].forEach((y) => B.box(x, y, z - 15, 3.5, 3, 30, { color: '#4f2c17' })));

  /* ----- windows and door ----- */
  const rects = [
    { x: 26, y: 26, w: 110, h: 68, key: 'L' }, { x: 257, y: 26, w: 102, h: 68, key: 'R' }, { x: 164, y: 62, w: 66, h: 36, key: 'D' }
  ];
  const windows = rects.map((r) => {
    const wb = new Builder(); wb.front(r.x, CEIL - r.y - r.h, WALL_Z + 0.4, r.w, r.h, {});
    // the outdoor art has see-through gaps at street level, so back it with a dusk colour
    const outside = (s) => { const art = src(`ob_${r.key}_${s}`), c = canvas(art.width, art.height), g = c.getContext('2d'); g.fillStyle = s === 'spring' ? '#2c3344' : '#27355a'; g.fillRect(0, 0, c.width, c.height); g.drawImage(art, 0, 0); return R.texture(c); };
    return { ...r, mesh: R.mesh(wb), tex: ['spring', 'winter'].map(outside) };
  });
  const frames = ['spring', 'winter'].map((season) => {
    const fb = new Builder(160);
    rects.forEach((r) => {
      const key = `wf_${r.key}_${season}`, s = src(key), top = CEIL - (r.y - 4);
      fb.relief(s, R.texture(s), r.x - 4, top - s.height, WALL_Z + 0.5, 4);
      if (r.key !== 'D') { fb.box(r.x - 6, CEIL - r.y - r.h - 10, WALL_Z, r.w + 12, 3, 6, { color: '#c8904c' }); if (season === 'winter') fb.box(r.x - 5, CEIL - r.y - r.h - 7, WALL_Z + 1, r.w + 10, 2, 5, { color: '#eef5ff' }); }
    });
    return R.mesh(fb);
  });
  B.cyl(224, 40, WALL_Z + 3, 1.6, 2.4, { color: '#d9a24a' });

  // noren curtain above the door, with the same lettering; it sways in the shader
  const noren = painted(76, 36, (g) => { g.drawImage(src('noren_big'), 0, 0); ['カ', 'フ', 'ェ'].forEach((c, i) => jp(g, 14 + i * 24, 16, c, 15, '#f0e4cc', true)); });
  for (let i = 0; i < 3; i++) {
    const x = 159 + i * 25.33;
    B.quad([[x, CEIL - 24, WALL_Z + 6], [x + 25, CEIL - 24, WALL_Z + 6], [x + 25, CEIL - 60, WALL_Z + 6], [x, CEIL - 60, WALL_Z + 6]], { tex: noren, uv: [i / 3, 0, (i + 1) / 3, 1], mat: MAT.CLOTH });
  }
  // glowing shop sign
  const sign = painted(80, 28, (g) => { g.drawImage(src('sign_big'), 0, 0); jp(g, 40, 15, '夜カフェ', 17, '#ffd98a', true); });
  B.box(393, CEIL - 46, WALL_Z, 80, 28, 4, { color: '#24150f', faces: { front: { tex: sign, color: '#ffffff', emit: 0.45 } } });

  /* ----- lanterns (same spots as the 2D wall) ----- */
  const lantern = (x, y, z, text) => {
    B.box(x - 0.5, y + 12, z - 0.5, 1, CEIL - y - 12, 1, { color: '#24150f' });
    B.blob(x, y, z, 9, 10, 9, { color: '#e0503c', emit: 0.62, mat: MAT.UNLIT, seg: 12 });
    [-6, 0, 6].forEach((dy) => B.cyl(x, y + dy - 0.4, z, 9 * Math.sqrt(1 - (dy / 10) ** 2) + 0.25, 0.8, { color: '#5a1810', open: true, seg: 12 }));
    B.cyl(x, y + 9, z, 4.5, 3, { color: '#24150f' }); B.cyl(x, y - 12, z, 4.5, 3, { color: '#24150f' }); B.box(x - 1, y - 18, z - 1, 2, 6, 2, { color: '#d9a24a' });
    if (text) B.front(x - 5, y - 5, z + 9.4, 10, 10, { tex: signTex(10, 10, text, 8, '#ffe8b0'), emit: 0.8, mat: MAT.UNLIT });
  };
  lantern(13, CEIL - 31, 149, '夜'); lantern(380, CEIL - 31, 149, 'お'); lantern(247, CEIL - 31, 149, null);
  [[150, 250], [330, 250], [490, 262]].forEach(([x, z]) => lantern(x, CEIL - 30, z, null));
  // the season lantern shows 桜 or 雪
  const seasonKanji = ['桜', '雪'].map((k) => { const b = new Builder(160); b.front(242, CEIL - 36, 158.6, 10, 10, { tex: signTex(10, 10, k, 8, '#ffe8b0'), emit: 0.8, mat: MAT.UNLIT }); return R.mesh(b); });

  /* ----- paper lamps ----- */
  const paperLamp = (cx, cz, w, h, base, text) => {
    const x = cx - w / 2, z = cz - w / 2, wood = '#7d4a28';
    [[x, z], [x + w - 2, z], [x, z + w - 2], [x + w - 2, z + w - 2]].forEach(([px, pz]) => { B.box(px, 0, pz, 2, base, 2, { color: '#4f2c17' }); B.box(px, base, pz, 2, h, 2, { color: wood }); });
    B.box(x + 1, base + 1, z + 1, w - 2, h - 2, w - 2, { color: '#ffe9ac', emit: 0.6, mat: MAT.UNLIT });
    B.box(x - 1, base + h, z - 1, w + 2, 3, w + 2, { color: wood }); B.box(x - 1, base - 3, z - 1, w + 2, 3, w + 2, { color: wood });
    B.box(x, base + h * 0.5, z, w, 1.2, w, { color: wood });
    if (text) B.front(cx - 7, base + 4, cz + w / 2 + 0.3, 14, 34, { tex: signTex(14, 34, text.split('').join('\n'), 9, '#7e1f22'), emit: 0.55, mat: MAT.UNLIT });
  };
  paperLamp(142, 148, 18, 40, 8, '営業中'); paperLamp(156, 288, 18, 44, 14);

  /* ----- umbrella stand ----- */
  B.cyl(250, 0, 146, 6, 15, { color: '#6a4228', cap: '#4f2c17' });
  [[247, 144, '#2b3a67', 30], [250, 147, '#3a3a48', 35], [253, 145, '#1c2547', 29]].forEach(([x, z, c, h]) => { B.cyl(x, 8, z, 2.2, h - 12, { color: c, top: 0.8 }); B.cyl(x, h - 4, z, 0.5, 6, { color: '#d9a24a' }); });

  /* ----- plants and bonsai ----- */
  const plant = (x, z) => {
    B.cyl(x, 0, z, 5, 10, { color: '#b8582f', top: 7 }); B.cyl(x, 10, z, 8, 3, { color: '#d4703f', cap: '#3b2010' });
    B.cyl(x, 12, z, 1, 14, { color: '#2f5d36' });
    [[0, 30, 0, 9], [-8, 23, 2, 6], [8, 23, -1, 6], [-3, 18, -5, 5], [4, 19, 5, 5]].forEach(([dx, y, dz, r], i) => B.blob(x + dx, y, z + dz, r, r * 0.8, r, { color: i % 2 ? '#4c8a4f' : '#6aa850', mat: MAT.SWAY }));
    [[4, 34, 7], [-9, 26, 6]].forEach(([dx, y, dz]) => B.blob(x + dx, y, z + dz, 1.6, 1.6, 1.6, { color: '#ff8fb0', mat: MAT.SWAY }));
  };
  plant(29, 146); plant(18, 346); plant(618, 350);
  // bonsai on its stand
  B.box(595, 17, 270, 34, 4, 14, { color: '#d39a5b' });
  [[596, 271], [624, 271], [596, 280], [624, 280]].forEach(([x, z]) => B.box(x, 0, z, 4, 17, 3, { color: '#4f2c17' }));
  B.box(606, 21, 272, 13, 7, 10, { color: '#2b3a67' }); B.cyl(612, 28, 277, 2, 12, { color: '#4a2e1c', top: 1.3 });
  [[612, 44, 277, 9], [603, 37, 278, 6], [622, 37, 276, 6]].forEach(([x, y, z, r]) => B.blob(x, y, z, r, r * 0.6, r * 0.9, { color: '#4a8a4e', mat: MAT.SWAY }));

  /* ----- tables, chairs, cushions ----- */
  const glass = (x, y, z, w, h, d) => B.box(x, y, z, w, h, d, { color: '#cfeee8', blend: true });
  TABLES.forEach(([x, y], i) => {
    const z = y - 7;
    B.cyl(x, 0, z, 10, 2.5, { color: '#4f2c17' }); B.cyl(x, 2, z, 3, 17, { color: '#7d4a28' });
    B.cyl(x, 19, z, 22, 3, { color: '#7d4a28', cap: '#d39a5b', seg: 28 });
    B.cyl(x - 9, 22, z - 2, 5.5, 0.8, { color: '#efe4cc' }); B.cyl(x - 9, 22.8, z - 2, 3, 4.5, { color: '#fffaf0', cap: '#8a5a30', top: 3.6 });
    B.cyl(x + 9, 22, z + 1, 2.8, 9, { color: '#a8d0c0', cap: '#e0f4ec' }); B.cyl(x + 10, 28, z + 1, 0.5, 8, { color: '#f4a7c0' });
    if (i < 3) [-38, 38].forEach((dx) => {
      const cx = x + dx, out = Math.sign(dx), cz = y - 4;
      [[-5, -5], [3, -5], [-5, 3], [3, 3]].forEach(([a, b]) => B.box(cx + a, 0, cz + b, 2, 11, 2, { color: '#7d4a28' }));
      B.box(cx - 6, 11, cz - 6, 12, 2, 12, { color: '#d39a5b' }); B.box(cx - 5, 13, cz - 5, 10, 2, 10, { color: '#b8382f' });
      const bx = cx + out * 6 - 1;
      B.box(bx, 11, cz - 6, 2, 22, 2, { color: '#7d4a28' }); B.box(bx, 11, cz + 4, 2, 22, 2, { color: '#7d4a28' });
      [22, 28].forEach((h) => B.box(bx, h, cz - 4, 2, 3, 8, { color: '#b0773e' }));
    });
  });
  [[444, 322], [534, 322]].forEach(([x, y]) => { B.box(x - 12, 0, y - 8, 24, 4, 18, { color: '#1c2547', faces: { top: { color: '#2b3a67' } } }); [-4, 3].forEach((dz) => B.box(x - 10, 4, y + dz, 20, 0.4, 1.2, { color: '#d9a24a' })); });

  /* ----- lounge ----- */
  // sofa sits against the lounge, backrest to the north
  B.box(35, 3, 266, 96, 30, 9, { color: '#4e6e3e', faces: { top: { color: '#6a8a54' } } });
  [31, 119].forEach((x) => B.box(x, 3, 266, 12, 22, 26, { color: '#4e6e3e', faces: { top: { color: '#6a8a54' } } }));
  B.box(43, 3, 275, 76, 8, 17, { color: '#4e6e3e' });
  [[43, 37], [82, 37]].forEach(([x, w]) => B.box(x, 11, 275, w, 4, 17, { color: '#5a7a48', faces: { top: { color: '#7a9a62' } } }));
  [[36, 268], [122, 268], [36, 288], [122, 288]].forEach(([x, z]) => B.box(x, 0, z, 4, 3, 3, { color: '#4f2c17' }));
  B.box(46, 15, 276, 16, 13, 4, { color: '#c8a060', faces: { top: { color: '#e0be80' } } });
  // low table
  B.box(56, 13, 326, 56, 3, 12, { color: '#7d4a28', faces: { top: { color: '#d39a5b' } } });
  [[58, 327], [106, 327], [58, 333], [106, 333]].forEach(([x, z]) => B.box(x, 0, z, 4, 13, 3, { color: '#4f2c17' }));
  glass(68, 16, 329, 6, 10, 6); B.box(68.5, 16, 329.5, 5, 6, 5, { color: '#c08a54' }); B.box(71, 22, 332, 1, 8, 1, { color: '#b8382f' });
  B.cyl(97, 16, 332, 4.5, 4, { color: '#2b3a67', cap: '#fffaf0' });

  /* ----- boba bar and espresso bar ----- */
  const counter = (x, w, z0, z1, face) => {
    B.box(x, 0, z0, w, 30, z1 - z0, { color: '#7d4a28', faces: { front: { ...face, color: '#ffffff' } } });
    B.box(x - 1, 30, z0 - 0.5, w + 2, 3, z1 - z0 + 2, { color: '#d9a86a', faces: { top: { color: '#e8bc80' } } });
  };
  counter(399, 74, 138, 156, crop('bar_tap', 0, 39, 74, 27));
  counter(473, 106, 138, 156, crop('bar_main', 0, 39, 106, 27));
  B.front(417, 7, 156.4, 38, 12, { tex: signTex(38, 12, 'タピオカ', 9, '#f0e4cc', '#2b3a67') });
  // boba dispensers
  [[415, '#d9893b'], [443, '#78a050']].forEach(([x, c]) => {
    B.cyl(x, 33, 145, 10, 3, { color: '#3a2a20' }); B.cyl(x, 36, 145, 9, 12, { color: c, cap: c }); glass(x - 9.5, 36, 135.5, 19, 20, 19);
    B.cyl(x, 56, 145, 8, 4, { color: '#3a2a20' }); B.box(x - 1.5, 35, 153, 3, 3, 4, { color: '#c8c8c8' });
  });
  B.box(457, 33, 142, 14, 10, 12, { color: '#2a2a30', faces: { top: { color: '#4a4a54' } } });
  // coffee grinder
  B.box(477, 33, 141, 20, 24, 13, { color: '#3a3a44', faces: { top: { color: '#5a5a66' } } }); B.box(483, 41, 154, 8, 6, 2, { color: '#8a8a96' });
  glass(479, 57, 143, 16, 12, 10); B.box(481, 57, 144, 12, 6, 8, { color: '#5a3a24' });
  // red espresso machine
  B.box(505, 33, 140, 70, 4, 15, { color: '#7e1f22' });
  B.box(505, 37, 140, 70, 24, 8, { color: '#b8382f' });
  B.box(505, 51, 140, 70, 10, 15, { color: '#b8382f', faces: { top: { color: '#e0654a' } } });
  B.box(511, 61, 142, 58, 4, 11, { color: '#2a2a30', faces: { top: { color: '#6a6a76' } } });
  B.box(511, 37, 148, 58, 10, 0.6, { color: '#2a1a10' });
  [519, 531, 549, 561].forEach((x) => { B.cyl(x, 47, 152, 3, 4, { color: '#8a8a96' }); B.cyl(x, 37, 153, 2.6, 4.6, { color: '#d8c49a', cap: '#4a2c1c' }); });
  B.cyl(539, 40, 154, 1, 11, { color: '#c8c8d0' });
  [514, 522, 530].forEach((x, i) => B.box(x, 55, 155, 3, 3, 0.8, emissive(i ? '#ffcf70' : '#7fe09a')));
  B.front(530, 53, 155.4, 22, 8, { tex: signTex(22, 8, '珈琲', 7, '#ffcf70', '#3a1010'), emit: 0.5 });
  // pearl cups along the shelf
  [544, 556, 568].forEach((x) => B.cyl(x, 65, 146, 3, 5, { color: '#efe4cc', top: 3.8 }));
  // toaster oven
  B.box(488, 33, 150, 16, 11, 9, { color: '#c8c0b0', faces: { top: { color: '#e0d8c8' } } }); B.box(490, 35, 159, 10, 7, 0.5, { color: '#3a2418' });
  const toasterGlow = new Builder(160); toasterGlow.front(490, 35, 159.8, 10, 7, emissive('#ff8a30'));

  /* ----- fridge, oven, prep table ----- */
  B.box(583, 0, 138, 46, 76, 20, { color: '#b0a48e', faces: { front: { ...crop('fridge_big', 0, 0, 46, 76), color: '#ffffff' }, top: { color: '#e8dcc4' } } });
  B.box(376, 0, 138, 32, 36, 17, { color: '#5a4a40', faces: { front: { ...crop('oven', 0, 0, 32, 38), color: '#ffffff' }, top: { color: '#8a7464' } } });
  const ovenGlow = new Builder(160); ovenGlow.front(381, 5, 155.5, 22, 8, emissive('#ffb050', 1));
  counter(331, 38, 138, 156, crop('prep', 0, 14, 38, 18));
  B.box(337, 33, 142, 14, 4, 10, { color: '#e8d3a2' }); B.box(353, 33, 147, 12, 2.4, 3, { color: '#b0773e' });
  B.cyl(363, 33, 142, 3.4, 7, { color: '#e3c995', cap: '#b8382f' });

  /* ----- pastry display, front counter, register ----- */
  B.box(479, 0, 211, 82, 15, 20, { color: '#7d4a28', faces: { front: { ...crop('display_wide', 0, 29, 82, 15), color: '#ffffff' } } });
  B.box(480, 15, 211, 80, 1, 20, { color: '#d8c49a' }); B.box(481, 22.5, 213, 78, 0.8, 16, { color: '#7ea8a0' });
  glass(480, 16, 212, 80, 13, 18.5);
  [[479, 211], [559.5, 211], [479, 229.5], [559.5, 229.5]].forEach(([x, z]) => B.box(x, 15, z, 1.5, 15, 1.5, { color: '#7d4a28' }));
  B.box(478, 29.5, 210, 84, 2.5, 22, { color: '#7d4a28', faces: { top: { color: '#b0773e' } } });
  [578, 612].forEach((x) => counter(x - 17, 34, 209, 231, crop('counter_front', 0, 14, 34, 20)));
  B.box(629, 0, 209, 11, 33, 22, { color: '#7d4a28', faces: { top: { color: '#e8bc80' } } });
  const plaque = painted(66, 18, (g) => { g.drawImage(src('plaque'), 0, 0); jp(g, 33, 9.5, 'いらっしゃいませ', 7.6, '#7e1f22', true); });
  B.front(563, 7, 231.6, 66, 18, { tex: plaque });
  B.box(604, 33, 212, 16, 8, 14, { color: '#3b3f48', faces: { top: { color: '#7a808c' } } });
  B.box(606, 41, 215, 12, 8, 3, { color: '#2a2d34' }); B.box(607, 42, 214.4, 10, 6, 0.6, emissive('#7fe09a', 0.7));
  [[550, '#c08a54'], [584, '#e0a8c0']].forEach(([x, c], i) => {
    const y = i ? 33 : 32, z = i ? 220 : 221;
    B.cyl(x, y, z, 3.2, 6, { color: c, top: 3.9 }); B.cyl(x, y, z, 3.4, 2, { color: '#3a2420', open: true });
    B.cyl(x, y + 6, z, 4.2, 1.2, { color: '#f0e8d0' }); B.cyl(x + 1, y + 6, z, 0.6, 6, { color: '#b8382f' });
  });

  // handles and knobs
  [[612, 40, 22], [612, 10, 18]].forEach(([x, y, hh]) => { B.box(x, y, 159.4, 2, hh, 2, { color: '#e8e8f0' }); [y, y + hh - 2].forEach((yy) => B.box(x, yy, 158, 2, 2, 2, { color: '#8a8a96' })); });
  B.box(381, 15, 156.6, 22, 2, 2.2, { color: '#d8d8e0' });
  [383, 390, 397].forEach((x) => B.cyl(x, 29, 156.5, 1.8, 3, { color: '#d9a24a', seg: 8 }));

  /* ----- storage shelves ----- */
  [[401, 209], [444, 209], [401, 229], [444, 229]].forEach(([x, z]) => B.box(x, 0, z, 3, 46, 3, { color: '#7d4a28' }));
  [1, 16, 31, 45].forEach((y) => B.box(401, y, 209, 46, 2, 23, { color: '#7d4a28', faces: { top: { color: '#b0773e' } } }));
  const crate = (x, y, w, h, c = '#c8964e') => { B.box(x, y, 213, w, h, 15, { color: c, faces: { top: { color: '#e0b070' } } }); B.box(x + w / 2 - 1, y, 228, 2, h, 0.4, { color: '#e8d29a' }); };
  crate(406, 33, 12, 10); crate(420, 33, 9, 7); crate(431, 33, 12, 11);
  crate(406, 18, 8, 10, '#d8c49a'); crate(416, 18, 7, 8, '#7a5a3a'); crate(425, 18, 8, 11); crate(436, 18, 7, 8, '#4c8a4f');
  crate(406, 3, 14, 11); crate(422, 3, 8, 9, '#d8c49a'); crate(432, 3, 11, 12);

  const mesh = R.mesh(B);

  /* ----- baked contact shadows from furniture footprints ----- */
  const ao = (() => {
    const W = 640, D = 226, c = canvas(W, D), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, D);
    const OFF = 2000;
    g.shadowColor = '#fff'; g.shadowBlur = 11; g.shadowOffsetX = OFF; g.fillStyle = '#fff';
    const rect = (x, z, w, d) => g.fillRect(x - OFF, z - WALL_Z, w, d);
    const disc = (x, z, r) => { g.beginPath(); g.arc(x - OFF, z - WALL_Z, r, 0, 7); g.fill(); };
    [[399, 138, 180, 19], [583, 138, 46, 21], [376, 138, 32, 18], [331, 138, 38, 19], [479, 211, 82, 20], [561, 209, 79, 22], [401, 209, 46, 23],
      [133, 139, 18, 18], [31, 266, 100, 26], [57, 327, 54, 11], [147, 279, 18, 18], [595, 270, 34, 14], [432, 314, 24, 18], [522, 314, 24, 18]].forEach((r) => rect(...r));
    TABLES.forEach(([x, y], i) => { disc(x, y - 7, 17); if (i < 3) [-38, 38].forEach((d) => disc(x + d, y - 4, 7)); });
    [[29, 146], [18, 346], [618, 350], [250, 146]].forEach(([x, z]) => disc(x, z, 8));
    return R.texture(c, { smooth: true });
  })();

  /* ----- pastries shown in the display case (rebuilt when stock changes) ----- */
  const caseMesh = (entries) => {
    const b = new Builder(160); let i = 0;
    entries.forEach(({ color, count }) => {
      for (let k = 0; k < Math.min(count, 5) && i < 14; k++, i++) {
        const x = 486 + (i % 7) * 11, y = i < 7 ? 16 : 23.4;
        b.cyl(x, y, 221, 4.6, 0.6, { color: '#efe4cc' }); b.blob(x, y + 2.6, 221, 3.8, 2.4, 3.4, { color });
      }
    });
    return R.mesh(b);
  };

  return {
    mesh, windows, frames, seasonKanji, ao, caseMesh,
    ovenGlow: R.mesh(ovenGlow), toasterGlow: R.mesh(toasterGlow)
  };
}
