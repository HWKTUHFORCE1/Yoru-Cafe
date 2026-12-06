// The town, city and bamboo forest in 3D, generated from each scene's mapDef():
// 2D x -> world X, 2D y -> world Z. Heights are stretched a little to suit eye level.
import { Builder, MAT } from './renderer.js';
import { CJK } from '../ui/ui.js';
import { buildLine } from './trainModel.js';
import { depthOf } from '../core/Buildings.js';
import { TRACK_Y } from '../core/Rail.js';

export const VS = 1.35;
// stone lanterns along the bamboo trail; they stand at eye height, so BambooScene makes them solid
export const LANTERNS = [[130, 236], [320, 274], [470, 346], [640, 250], [700, 340], [850, 340]];            // vertical stretch applied to sprite heights
const MAP_W = 960, MAP_H = 500;
const FLAT = ['b_dept', 'b_equip', 'b_boutique'];
// groves drawn by BambooScene.drawBamboo()
const GROVES = [[34, 154], [72, 150], [128, 152], [270, 146], [320, 150], [382, 145], [480, 150], [535, 146], [650, 152], [885, 150],
  [930, 155], [40, 390], [120, 420], [280, 405], [360, 420], [510, 405], [650, 420], [900, 400]];

const rnd = (i) => { const x = Math.sin(i * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function buildOutdoorModel(R, textures, key, def) {
  const src = (k) => textures.get(k).getSourceImage();
  const texCache = new Map();
  const tx = (k, opt) => { if (!texCache.has(k)) texCache.set(k, R.texture(src(k), opt)); return texCache.get(k); };
  const painted = (w, h, fn, k = 3) => { const c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.imageSmoothingEnabled = false; fn(g); return R.texture(c); };
  const bamboo = key === 'Bamboo', city = key === 'City';

  const lights = [], halos = [], steamSpots = [];
  const doors = [], lanterns = [], cats = []; // the moving parts, drawn each frame
  const lamp = (x, y, z, radius, color, power) => lights.push({ x, y, z, radius, color, power });

  /* signboards are shared by both seasons */
  const signs = def.buildings.map((b) => painted(84, 28, (g) => {
    g.fillStyle = '#24150f'; g.fillRect(0, 0, 84, 28); g.fillStyle = '#3a2416'; g.fillRect(2, 2, 80, 24);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.color || '#ffd98a';
    g.font = `bold 11px ${CJK}`; g.fillText(b.jp, 42, 10, 76); g.font = '7px monospace'; g.fillText(b.name, 42, 21, 76);
  }, 4));

  const stationSign = def.station ? painted(45, 14, (g) => {
    g.fillStyle = '#efe4cc'; g.fillRect(0, 0, 45, 14); g.fillStyle = '#24150f'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold 7px ${CJK}`; g.fillText(city ? '大都会駅' : '里町駅', 22.5, 5, 42); g.font = '4px monospace'; g.fillText(city ? 'BIG CITY' : 'RURAL TOWN', 22.5, 11, 42);
  }, 6) : null;

  // what you see through each open shop door
  const insides = def.buildings.map((b, i) => painted(14, 31, (g) => {
    const warm = g.createLinearGradient(0, 0, 0, 31); warm.addColorStop(0, '#ffd58a'); warm.addColorStop(1, '#8a4a28'); g.fillStyle = warm; g.fillRect(0, 0, 14, 31);
    g.fillStyle = '#5a3018'; [13, 19].forEach((y) => g.fillRect(1, y, 12, 1));
    for (let k = 0; k < 10; k++) { g.fillStyle = ['#efe4cc', '#b8382f', '#6a9c5a', '#2b3a67', '#e0a24c'][(k + i) % 5]; g.fillRect(2 + (k % 5) * 2.2, k < 5 ? 10.5 : 16.5, 1.4, 2.5); }
    g.fillStyle = '#4a2814'; g.fillRect(0, 23, 14, 8); g.fillStyle = '#c89a58'; g.fillRect(0, 23, 14, 1);
    g.fillStyle = b.color || '#2b3a67'; g.fillRect(0, 0, 14, 5); g.fillStyle = '#f4ecdc'; [3.4, 7, 10.6].forEach((x) => g.fillRect(x, 1.5, 0.4, 3.5));
  }, 6));
  def.buildings.forEach((b, i) => {
    const w = textures.get(`${b.key}_spring`).getSourceImage().width, left = b.x - w / 2 + ((w - 14) >> 1), x = left + 7;
    doors.push({ x, z: b.y - 1.8 });
    if (!FLAT.includes(b.key)) [-12.5, 12.5].forEach((d) => lanterns.push({ x: x + d, y: 33, z: b.y + 4.6 }));
    if (/b_cafe|b_pet|b_general|b_dept|b_boutique/.test(b.key)) cats.push({ x: x + (i % 2 ? -14 : 14), z: b.y + 3.6 });
  });

  const WARM = [1, 0.72, 0.4];
  if (def.station) [-162, 162].forEach((dx) => { lamp(def.station + dx, 42, 419, 110, WARM, 0.95); halos.push({ x: def.station + dx, y: 44, z: 417, size: 30, color: [1, 0.74, 0.4], alpha: 0.28 }); });
  def.buildings.forEach((b) => {
    const neon = b.color ? [1, 3, 5].map((i) => parseInt(b.color.slice(i, i + 2), 16) / 255) : null;
    lamp(b.x, 34, b.y + 22, 105, neon || WARM, neon ? 0.95 : 0.85);
    if (neon) halos.push({ x: b.x, y: 60, z: b.y + 12, size: 70, color: neon, alpha: 0.12 });
  });
  def.decor.filter((d) => d.key === 'lamp_post').forEach((d) => { lamp(d.x, 54, d.y + 3, 130, WARM, 1.05); halos.push({ x: d.x, y: 52, z: d.y, size: 40, color: [1, 0.74, 0.4], alpha: 0.34 }); });
  if (bamboo) {
    // stone lanterns so the trail can be followed at night
    [[130, 236], [320, 274], [470, 346], [640, 250], [700, 340], [850, 340]].forEach(([x, z]) => { lamp(x, 26, z, 120, WARM, 0.9); halos.push({ x, y: 22, z, size: 26, color: [1, 0.74, 0.4], alpha: 0.3 }); });
    lamp(760, 55, 300, 150, [0.45, 0.72, 1], 0.8);
    [[735, 276], [760, 279], [785, 276]].forEach(([x, z]) => steamSpots.push([x, 2, z]));
  }

  function season(name) {
    const winter = name === 'winter', B = new Builder(240);
    const groundTex = R.texture(src(`${def.ground}_${name}`), { repeat: true });
    const pathTex = new Map();
    const flat = (x, y, z, w, d, tex, mat, color) => B.top(x, y, z, w, d, { tex, uv: [x / 32, z / 32, (x + w) / 32, (z + d) / 32], mat, color });

    flat(-900, -0.05, -800, 2760, 2100, groundTex, MAT.SOLID, bamboo && !winter ? '#c4d4c0' : undefined);
    def.paths.forEach((p, i) => {
      const k = `${p.tile}_${name}`; if (!pathTex.has(k)) pathTex.set(k, R.texture(src(k), { repeat: true }));
      flat(p.x, 0.12 + i * 0.02, p.y, p.w, p.h, pathTex.get(k), winter ? MAT.SOLID : MAT.FLOOR);
    });

    const ellipse = (cx, y, cz, rx, rz, color, mat) => {
      const g = B.group(null, false), n = 28, col = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2;
        B.tri(g, [[cx, y, cz], [cx + Math.cos(c) * rx, y, cz + Math.sin(c) * rz], [cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]], [0, 1, 0], [[0, 0], [0, 0], [0, 0]], col, 0, mat);
      }
    };
    if (!winter) def.puddles.forEach(([x, y]) => ellipse(x, 0.45, y - 3, 11, 4.5, '#2c405e', MAT.WATER));

    /* ----- buildings: the pixel-art facade on a 3D body ----- */
    def.buildings.forEach((b, i) => {
      const k = `${b.key}_${name}`, art = src(k), tex = tx(k), w = art.width, h = art.height;
      const isFlat = FLAT.includes(b.key), roofH = isFlat ? 6 : Math.round(h * 0.36);
      const pick = art.getContext('2d').getImageData(4, roofH + 3, 1, 1).data;
      const wallColor = `#${[0, 1, 2].map((c) => pick[c].toString(16).padStart(2, '0')).join('')}`;
      const deep = depthOf(b.key), x0 = b.x - w / 2 + 2, x1 = b.x + w / 2 - 2, z1 = b.y, z0 = b.y - deep, wallH = (h - roofH) * VS;
      const uv = (px0, py0, px1, py1) => [px0 / w, py0 / h, px1 / w, py1 / h];
      const sideW = Math.round(deep * 32 / 24), columns = [Math.round(sideW * 0.27), Math.round(sideW * 0.73)];
      const sideH = wallH, side = painted(sideW, Math.round(sideH), (g) => {
        g.fillStyle = wallColor; g.fillRect(0, 0, sideW, sideH); g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 4; y < sideH; y += 6) g.fillRect(0, y, sideW, 1);
        columns.forEach((c, k) => { for (let y = 10; y < sideH - 22; y += 22) { g.fillStyle = '#2a1a10'; g.fillRect(c - 7, y, 14, 13); g.fillStyle = rnd(i * 17 + y + k * 5) > 0.35 ? '#ffd27a' : '#2a3040'; g.fillRect(c - 5, y + 2, 10, 9); g.fillStyle = '#2a1a10'; g.fillRect(c - 1, y + 2, 2, 9); } });
      }, 2);
      // the front wall is built around the doorway, which goes back into the building
      const L0 = b.x - w / 2, dl = L0 + ((w - 14) >> 1), dr = dl + 14, doorH = 23 * VS, back = z1 - 10;
      const facade = (l, y, ww, hh) => B.front(l, y, z1, ww, hh, { tex, uv: uv(l - L0, h - (y + hh) / VS, l + ww - L0, h - y / VS) });
      facade(x0, 0, dl - x0, wallH); facade(dr, 0, x1 - dr, wallH); facade(dl, doorH, 14, wallH - doorH);
      B.front(dl, 0, back, 14, doorH, { tex: insides[i], emit: 0.78 });
      B.quad([[dl, doorH, z1], [dl, doorH, back], [dl, 0, back], [dl, 0, z1]], { color: '#7d4a28', emit: 0.18 });
      B.quad([[dr, doorH, back], [dr, doorH, z1], [dr, 0, z1], [dr, 0, back]], { color: '#7d4a28', emit: 0.18 });
      B.quad([[dl, doorH, z1], [dr, doorH, z1], [dr, doorH, back], [dl, doorH, back]], { color: '#4a2c1a' });
      B.top(dl, 0.7, back, 14, 10, { color: '#8a6a4c', emit: 0.12 });
      B.quad([[x1, wallH, z0], [x0, wallH, z0], [x0, 0, z0], [x1, 0, z0]], { tex: side });
      B.quad([[x0, wallH, z0], [x0, wallH, z1], [x0, 0, z1], [x0, 0, z0]], { tex: side });
      B.quad([[x1, wallH, z1], [x1, wallH, z0], [x1, 0, z0], [x1, 0, z1]], { tex: side });
      const trim = '#2a1a10';
      // timber posts standing proud of the walls, on a stone footing
      [x0, x1 - 2].forEach((x) => B.box(x - 0.2, 0, z1 - 1.4, 2.4, wallH, 3.4, { color: trim }));
      [x0 - 1.2, x1 - 1.6].forEach((x) => {
        [z0 - 0.6, z0 + deep / 2 - 1.2].forEach((z) => B.box(x, 0, z, 2.8, wallH, 2.6, { color: trim }));
        B.box(x, 0, z0, 2.8, 4, deep, { color: winter ? '#c8d0e0' : '#6e6a62' });
        B.box(x + 0.2, Math.min(31, wallH - 8), z0, 2.4, 1.8, deep, { color: trim });
      });
      B.box(x0, 0, z0 - 1.6, x1 - x0, 4, 1.6, { color: winter ? '#c8d0e0' : '#6e6a62' });
      // a back door with crates beside it
      B.box(b.x - 22, 0, z0 - 1, 13, 27, 1, { color: '#4a2c1a' }); B.box(b.x - 20, 15, z0 - 1.3, 9, 9, 0.4, { color: '#ffd27a', emit: 0.5 });
      B.box(b.x + 8, 0, z0 - 11, 12, 10, 10, { color: '#b0773e' }); B.box(b.x + 12, 10, z0 - 10, 9, 8, 8, { color: '#c8904e' });
      // raised frames and sills around an opening on the front wall
      const framed = (left, bottom, fw, fh, color = trim) => {
        B.box(left - 1.4, bottom, z1, 1.4, fh, 2.2, { color }); B.box(left + fw, bottom, z1, 1.4, fh, 2.2, { color });
        B.box(left - 1.4, bottom + fh, z1, fw + 2.8, 1.6, 2.6, { color });
        B.box(left - 2.2, bottom - 1.6, z1, fw + 4.4, 1.6, 3.8, { color: winter ? '#f4f8ff' : '#8a6a4c' });
      };
      // side windows: sills and lintels where the wall texture paints them
      for (let y = 10; y < sideH - 22; y += 22) columns.forEach((c) => [[x0 - 2, 2], [x1, 2]].forEach(([x, d]) => {
        const top = sideH - y, za = z0 + (c - 7) * deep / sideW, len = 14 * deep / sideW;
        B.box(x, top - 14.4, za - 1, d, 1.6, len + 2, { color: winter ? '#f4f8ff' : '#8a6a4c' }); B.box(x, top, za - 0.5, d, 1.4, len + 1, { color: trim });
        [za - 0.5, za + len / 2 - 0.4, za + len - 0.5].forEach((z) => B.box(x + (d > 0 && x < b.x ? 1 : 0), top - 13, z, 1, 13, 1, { color: trim }));
      }));

      // glowing windows and door, matching where they are painted
      const glowRect = (px, py, pw, ph, e) => B.front(b.x - w / 2 + px, (h - py - ph) * VS, z1 + 0.25, pw, ph * VS, { tex, uv: uv(px, py, px + pw, py + ph), emit: e });
      const window3d = (px, py, pw, ph, e) => {
        glowRect(px, py, pw, ph, e); framed(b.x - w / 2 + px, (h - py - ph) * VS, pw, ph * VS);
        B.box(b.x - w / 2 + px + pw / 2 - 0.4, (h - py - ph) * VS, z1, 0.8, ph * VS, 1.2, { color: trim });
      };
      if (!isFlat) [8, w - 22].forEach((px) => window3d(px + 2, roofH + 10, 10, 10, 0.75));
      else {
        const cols = Math.floor((w - 12) / 12), rows = Math.floor((h - 44) / 12);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = Math.sin((r * 13 + c * 7 + w) * 127.1) * 43758.5453; if (v - Math.floor(v) > 0.35) window3d(7 + c * 12, roofH + 7 + r * 12, 6, 6, 0.7); }
      }
      const dx = (w - 14) >> 1, dy = h - 24;
      framed(dl, 1.6, 14, doorH - 1.6);
      B.box(b.x - 10, 0, z1, 20, 2, 7, { color: '#8a8478' });
      // striped awning sticking out over the door
      const ay = dy - 7, ax = b.x - w / 2 + dx - 5, aTop = (h - ay) * VS;
      B.quad([[ax, aTop, z1 + 0.5], [ax + 24, aTop, z1 + 0.5], [ax + 24, aTop - 7, z1 + 11], [ax, aTop - 7, z1 + 11]], { tex, uv: uv(dx - 5, ay, dx + 19, ay + 6) });
      B.front(ax, aTop - 10, z1 + 11, 24, 3, { color: winter ? '#f4f8ff' : '#d8c49a' });

      if (isFlat) {
        const top = wallH + roofH * VS;
        B.box(x0 - 2, wallH, z0 - 2, x1 - x0 + 4, roofH * VS, deep + 4, { color: winter ? '#f4f8ff' : '#383044', faces: { front: { tex, uv: uv(0, 0, w, roofH), color: '#ffffff' } } });
        B.box(b.x - 24, top, z0 + 6, 14, 8, 12, { color: '#4a4a58' }); B.box(b.x + 18, top, z0 + 8, 1.4, 26, 1.4, { color: '#6a708a' });
        // roof railing, a water tank, and air conditioners down the sides
        [[x0 - 1, z0 - 1, x1 - x0 + 2, 1], [x0 - 1, z0 - 1, 1, deep + 1], [x1, z0 - 1, 1, deep + 1]].forEach(([x, z, ww, dd]) => B.box(x, top + 7, z, ww, 1, dd, { color: '#6a708a' }));
        for (let x = x0 - 1; x <= x1 + 0.5; x += (x1 - x0 + 1) / 8) B.box(x, top, z0 - 1, 1, 7, 1, { color: '#6a708a' });
        for (let z = z0 + 9; z < z1; z += 11) [x0 - 1, x1].forEach((x) => B.box(x, top, z, 1, 7, 1, { color: '#6a708a' }));
        [-5, 3].forEach((ox) => [0, 7].forEach((oz) => B.box(b.x + ox, top, z1 - 26 + oz, 1, 7, 1, { color: '#3a3646' })));
        B.cyl(b.x - 1, top + 7, z1 - 22, 7, 11, { color: '#7a6250', seg: 12 }); B.cyl(b.x - 1, top + 18, z1 - 22, 7.6, 4, { color: winter ? '#f4f8ff' : '#4a4a58', top: 0.5, seg: 12 });
        [[x0 - 4, 0.4], [x1, 0.68]].forEach(([x, k]) => { B.box(x, 24, z0 + deep * k, 4, 7, 9, { color: '#b8bcc8' }); B.box(x + (x < b.x ? -0.3 : 4), 25.5, z0 + deep * k + 2, 0.3, 4, 5, { color: '#3a3646' }); });
        B.box(b.x + 17.5, top + 26, z0 + 7.5, 2.4, 2.4, 2.4, { color: '#ff5a5a', emit: 1, mat: MAT.UNLIT });
        const tube = (y, hh, x, ww) => B.box(x, y, z1 + 0.6, ww, hh, 1, { color: b.color || '#ffd98a', emit: 0.95, mat: MAT.UNLIT });
        tube(wallH - 2, 1.5, x0, x1 - x0); [x0 - 0.5, x1 - 1].forEach((x) => tube(38, wallH - 40, x, 1.5));
        B.front(b.x - 36, wallH - 28, z1 + 2, 72, 24, { tex: signs[i], emit: 0.7 });
      } else {
        // hip roof with the same silhouette and shingles as the sprite
        const top = wallH + roofH * VS, over = 6, inset = w * 0.2, mid = (z0 + z1) / 2;
        const L = b.x - w / 2, Rr = b.x + w / 2, roofUv = uv(0, 0, w, roofH), g = B.group(tex, false);
        const eave = [[L, wallH, z1 + over], [Rr, wallH, z1 + over], [Rr, wallH, z0 - over], [L, wallH, z0 - over]];
        const r0 = [L + inset, top, mid], r1 = [Rr - inset, top, mid];
        const u = (p) => (p - L) / w, V0 = roofUv[1] + 0.002, V1 = roofUv[3] - 0.004, white = [1, 1, 1];
        const slope = (a, c, d, e, n) => { B.tri(g, [a, c, d], n, [[u(a[0]), V0], [u(c[0]), V1], [u(d[0]), V1]], white, 0, 0); B.tri(g, [a, d, e], n, [[u(a[0]), V0], [u(d[0]), V1], [u(e[0]), V0]], white, 0, 0); };
        const len = Math.hypot(top - wallH, mid - z0 + over), ny = (mid - z0 + over) / len, nz = (top - wallH) / len;
        slope(r0, eave[0], eave[1], r1, [0, ny, nz]); slope(r1, eave[2], eave[3], r0, [0, ny, -nz]);
        B.tri(g, [r0, eave[3], eave[0]], [-0.7, 0.7, 0], [[0.5, V0], [0.2, V1], [0.8, V1]], white, 0, 0);
        B.tri(g, [r1, eave[1], eave[2]], [0.7, 0.7, 0], [[0.5, V0], [0.2, V1], [0.8, V1]], white, 0, 0);
        B.box(L, wallH - 2.5, z1 + over - 1.5, w, 2.5, 1.5, { color: trim });
        for (let x = L + 3; x < Rr - 4; x += 9) B.box(x, wallH - 4.6, z1, 2, 2.2, over - 1, { color: '#5a3a22' }); // rafter ends
        B.box(L + inset - 1, top - 1, mid - 1.5, w - inset * 2 + 2, 3, 3, { color: winter ? '#f4f8ff' : trim });
        B.box(Rr - inset - 10, top - 8, mid - 8, 7, 18, 7, { color: '#5a4a40' });
        steamSpots.push([Rr - inset - 6.5, top + 10, mid - 4.5]);
        B.box(b.x - 29, wallH - 19, z1 + 1, 58, 20, 3, { color: trim });
        B.front(b.x - 28, wallH - 18.5, z1 + 4.2, 56, 19, { tex: signs[i], emit: 0.55 });
      }
    });

    /* ----- trees, plants and street furniture ----- */
    const snow = '#eef4ff';
    const tree = (x, z, s = 1) => {
      B.cyl(x, 0, z, 3.6 * s, 34 * s, { color: '#4a2e1c', top: 2 * s, seg: 8 });
      [[-10, 33, 0, -0.9], [9, 38, 3, 0.8], [2, 40, -8, 0]].forEach(([dx, y, dz]) => { for (let k = 1; k <= 4; k++) B.box(x + dx * s * k / 4 - 1, (24 + (y - 24) * k / 4) * s, z + dz * s * k / 4 - 1, 2, 5 * s, 2, { color: '#4a2e1c' }); });
      if (winter) [[-11, 40, 0, 6], [10, 45, 3, 6], [2, 47, -8, 5], [0, 52, 2, 4]].forEach(([dx, y, dz, r]) => B.blob(x + dx * s, y * s, z + dz * s, r * s, r * 0.55 * s, r * s, { color: snow, mat: MAT.SWAY }));
      else [[0, 55, 0, 17, '#f4a7c0'], [-14, 45, 3, 12, '#d46e97'], [14, 46, -2, 12, '#e889ac'], [3, 44, 11, 11, '#f4a7c0'], [-4, 46, -11, 11, '#d46e97'], [6, 64, 3, 10, '#ffc4d8']].forEach(([dx, y, dz, r, c]) => B.blob(x + dx * s, y * s, z + dz * s, r * s, r * 0.78 * s, r * s, { color: c, emit: 0.08, mat: MAT.SWAY, seg: 11 }));
    };
    const pine = (x, z, s = 1) => {
      B.cyl(x, 0, z, 2.4 * s, 12 * s, { color: '#4a2e1c', seg: 7 });
      [[8, 17], [20, 14], [31, 11], [41, 8]].forEach(([y, r], i) => {
        B.cyl(x, y * s, z, r * s, 18 * s, { color: i % 2 ? '#2f5d36' : '#386b40', top: 0.4, seg: 10, mat: MAT.SWAY });
        if (winter) B.cyl(x, (y + 9) * s, z, r * 0.55 * s, 9.3 * s, { color: snow, top: 0.45, seg: 10, open: true, mat: MAT.SWAY });
      });
    };
    const bush = (x, z) => {
      B.blob(x - 4, 5, z, 7, 6.5, 6, { color: winter ? '#dfe8f6' : '#2f5d36', mat: MAT.SWAY }); B.blob(x + 4, 6, z + 1, 8, 7.5, 7, { color: winter ? snow : '#3f7a48', mat: MAT.SWAY });
      if (!winter) [[-5, 10, 4], [5, 12, 5], [1, 9, 6]].forEach(([dx, y, dz]) => B.blob(x + dx, y, z + dz, 1.3, 1.3, 1.3, { color: '#f4a7c0' }));
    };
    const bench = (x, z) => {
      [-12, 9].forEach((dx) => B.box(x + dx, 0, z - 6, 3, 9, 9, { color: '#3b2418' }));
      [-6, -2.4, 1.2].forEach((dz) => B.box(x - 14, 9, z + dz, 28, 1.8, 3, { color: '#b0773e' }));
      [14, 19].forEach((y) => B.box(x - 14, y, z - 7.5, 28, 3.4, 1.6, { color: '#8a5630' }));
      [-12, 10].forEach((dx) => B.box(x + dx, 9, z - 7.5, 2, 13, 1.6, { color: '#3b2418' }));
      if (winter) B.box(x - 13, 22.4, z - 7.7, 26, 1.4, 2, { color: snow });
    };
    const lampPost = (x, z) => {
      B.cyl(x, 0, z, 3.4, 4, { color: '#3b2d24' }); B.cyl(x, 4, z, 1.2, 43, { color: '#3b2d24', seg: 8 });
      B.box(x - 4.5, 46, z - 4.5, 9, 11, 9, { color: '#ffe6a8', emit: 0.95, mat: MAT.UNLIT });
      [[-5, -5], [4, -5], [-5, 4], [4, 4]].forEach(([a, c]) => B.box(x + a, 46, z + c, 1, 11, 1, { color: '#3b2d24' }));
      B.cyl(x, 57, z, 8, 4, { color: winter ? snow : '#3b2d24', top: 1.5, seg: 4 }); B.box(x - 5, 45, z - 5, 10, 1.5, 10, { color: '#3b2d24' });
    };
    const planter = (x, z) => {
      B.box(x - 10, 0, z - 8, 20, 10, 12, { color: '#6a4a34', faces: { top: { color: winter ? snow : '#3b2418' } } }); B.box(x - 11, 9, z - 9, 22, 2.4, 14, { color: '#8a6a4c' });
      B.blob(x - 4, 15, z - 2, 5, 5.5, 5, { color: winter ? snow : '#3f7a48', mat: MAT.SWAY }); B.blob(x + 4, 16, z - 2, 6, 6.5, 5.5, { color: winter ? '#dfe8f6' : '#4c8a4f', mat: MAT.SWAY });
      if (!winter) [[0, 22, 1], [-5, 18, 2], [6, 19, 3]].forEach(([dx, y, dz]) => B.blob(x + dx, y, z + dz, 1.5, 1.5, 1.5, { color: dx ? '#ffe0a0' : '#f4a7c0' }));
    };
    const stones = (cx, cz, rx, rz, n) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 3 + rnd(i) * 2.5; B.blob(cx + Math.cos(a) * rx, 1.2, cz + Math.sin(a) * rz, r, r * 0.65, r, { color: winter && i % 3 === 0 ? snow : i % 2 ? '#6e7278' : '#85888c', seg: 7 }); } };
    const pond = (x, z) => {
      const cz = z - 20; ellipse(x, 0.6, cz, 42, 20, winter ? '#a8c4e0' : '#2c4a70', MAT.WATER); stones(x, cz, 43, 21, 30);
      if (!winter) { ellipse(x + 17, 0.85, cz - 4, 5, 4, '#3f7a48', MAT.SOLID); B.blob(x + 17, 2, cz - 4, 1.8, 1.5, 1.8, { color: '#f4a7c0', emit: 0.2 }); }
    };

    def.decor.forEach((d) => {
      if (d.key === 'tree') tree(d.x, d.y - 4); else if (d.key === 'pine') pine(d.x, d.y - 4);
      else if (d.key === 'bush') bush(d.x, d.y - 4); else if (d.key === 'bench') bench(d.x, d.y - 2);
      else if (d.key === 'lamp_post') lampPost(d.x, d.y - 2); else if (d.key === 'planter') planter(d.x, d.y - 2);
      else if (d.key === 'pond') pond(d.x, d.y);
    });

    /* ----- bamboo ----- */
    const stalk = (x, z, h, seed) => {
      const green = rnd(seed) > 0.5 ? '#4f8a54' : '#6a9c5a', r = 1.5 + rnd(seed + 1);
      B.cyl(x, 0, z, r, h, { color: green, top: r * 0.75, seg: 7 });
      for (let y = 14; y < h - 4; y += 15) B.cyl(x, y, z, r + 0.35, 1.1, { color: '#2f5030', seg: 7, open: true });
      for (let i = 0; i < 4; i++) {
        const a = rnd(seed + i * 3) * 6.28, y = h - 4 - i * 9, len = 13 + rnd(seed + i) * 11, ex = x + Math.cos(a) * len, ez = z + Math.sin(a) * len, px = -Math.sin(a) * 2.4, pz = Math.cos(a) * 2.4;
        B.quad([[x, y, z], [(x + ex) / 2 + px, y + 2, (z + ez) / 2 + pz], [ex, y - 7, ez], [(x + ex) / 2 - px, y + 1, (z + ez) / 2 - pz]], { color: winter && i === 0 ? '#e4eef8' : i % 2 ? '#477c4c' : '#5e9456', mat: MAT.SWAY, emit: 0.05 });
      }
    };
    const grove = (x, z, i, count = 5) => { for (let k = 0; k < count; k++) stalk(x + (rnd(i * 7 + k) - 0.5) * 11, z - 6 + (rnd(i * 11 + k) - 0.5) * 10, (62 + (i % 4) * 9 + rnd(i + k * 5) * 28) * VS, i * 13 + k); };

    if (bamboo) {
      GROVES.forEach(([x, y], i) => grove(x, y, i));
      // dense forest around the clearing (outside the walkable area)
      let n = 100;
      for (let x = -80; x <= 1040; x += 27) for (let r = 0; r < 3; r++) { grove(x + rnd(n) * 16, 36 - r * 30 - rnd(n + 1) * 12, n++, 2); grove(x + rnd(n) * 16, 502 + r * 30 + rnd(n + 1) * 12, n++, 2); }
      for (let z = 50; z <= 490; z += 27) for (let r = 0; r < 3; r++) { grove(-8 - r * 30 - rnd(n) * 12, z, n++, 2); grove(972 + r * 30 + rnd(n) * 12, z, n++, 2); }
      LANTERNS.forEach(([x, z]) => {
        B.box(x - 4, 0, z - 4, 8, 4, 8, { color: '#6e7278' }); B.cyl(x, 4, z, 2.2, 14, { color: '#85888c', seg: 6 });
        B.box(x - 4, 18, z - 4, 8, 8, 8, { color: '#ffe0a0', emit: 0.9, mat: MAT.UNLIT });
        [[-4.5, -4.5], [3, -4.5], [-4.5, 3], [3, 3]].forEach(([a, c]) => B.box(x + a, 18, z + c, 1.5, 8, 1.5, { color: '#6e7278' }));
        B.cyl(x, 26, z, 9, 5, { color: winter ? snow : '#6e7278', top: 1, seg: 4 });
      });
      // cliff, waterfall and pool
      const rock = (x, y, z, rx, ry, rz, i) => B.blob(x, y, z, rx, ry, rz, { color: ['#596d59', '#67795f', '#75866b', '#4c5e4e'][i % 4], seg: 8 });
      B.box(696, 0, 236, 128, 74, 28, { color: '#4c5e4e' });
      for (let i = 0; i < 46; i++) { const left = i % 2 === 0, x = left ? 692 + rnd(i) * 32 : 796 + rnd(i) * 34; rock(x, rnd(i + 40) * 78, 250 + rnd(i + 80) * 16, 9 + rnd(i + 2) * 9, 7 + rnd(i + 3) * 7, 9, i); }
      for (let i = 0; i < 9; i++) rock(702 + i * 15, 76 + rnd(i) * 5, 252, 13, 7, 14, winter ? 2 : i);
      // rocks around the sides and back, so it reads as a cliff from every direction
      for (let i = 0; i < 28; i++) rock(i % 2 ? 696 : 824, 4 + rnd(i + 200) * 66, 238 + rnd(i + 230) * 22, 7 + rnd(i + 260) * 5, 8 + rnd(i + 290) * 7, 8, i + 1);
      for (let i = 0; i < 34; i++) rock(702 + rnd(i + 320) * 116, 4 + rnd(i + 360) * 68, 237, 9 + rnd(i + 400) * 8, 8 + rnd(i + 440) * 7, 6, i);
      if (winter) for (let i = 0; i < 8; i++) B.blob(704 + i * 16, 83, 252, 10, 3, 11, { color: snow });
      B.box(728, 72, 248, 64, 5, 18, { color: '#9ac9d5', mat: MAT.FALL });
      B.front(728, 0, 268, 64, 77, { color: '#6fb0c8', mat: MAT.FALL });
      B.front(737, 0, 268.8, 12, 75, { color: '#b8e4ec', mat: MAT.FALL });
      B.front(768, 0, 268.8, 9, 75, { color: '#a8d8e4', mat: MAT.FALL });
      ellipse(760, 0.9, 292, 63, 25, winter ? '#8ab8d0' : '#2f6c90', MAT.WATER); stones(760, 292, 65, 27, 34);
    }

    if (key === 'Town') {
      // the entrance to the bamboo trail
      [0, 13, 27, 42].forEach((dx, i) => { grove(657 + dx, 322 - (i % 2) * 5, 200 + i, 3); });
      const gate = painted(60, 14, (g) => { g.fillStyle = '#244332'; g.fillRect(0, 0, 60, 14); g.fillStyle = '#e7f4d5'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAMBOO TRAIL', 30, 7.5, 56); });
      [648, 701].forEach((x) => B.box(x, 0, 326, 3, 48, 3, { color: '#7d4a28' }));
      B.box(644, 45, 326, 64, 4, 3, { color: '#8a2f3a' });
      B.front(650, 31, 330, 52, 13, { tex: gate, emit: 0.45 });
    }

    /* ----- edges of the map and the distant view ----- */
    if (!bamboo) {
      const post = (x, z) => B.box(x - 1.5, 0, z - 1.5, 3, city ? 17 : 14, 3, { color: city ? '#4a4a58' : '#6a4428' });
      const rail = (x, z, w, d) => [7, 12].forEach((y) => B.box(x, y, z, w, 1.6, d, { color: city ? '#6a708a' : '#8a5630' }));
      for (let x = 2; x <= 958; x += 24) { post(x, 38); post(x, 490); }
      // the side fences open where the railway passes through
      const onLine = (z) => def.station && Math.abs(z - TRACK_Y) < 22;
      for (let z = 38; z <= 490; z += 24) if (!onLine(z)) { post(2, z); post(958, z); }
      rail(2, 37.2, 956, 1.6); rail(2, 489.2, 956, 1.6);
      [1.2, 957.2].forEach((x) => { if (!def.station) rail(x, 38, 1.6, 452); else { rail(x, 38, 1.6, TRACK_Y - 58); rail(x, TRACK_Y + 18, 1.6, 490 - TRACK_Y - 18); } });
    }
    if (def.station) buildLine(B, def.station, winter, stationSign);
    if (city) {
      const tower = (x, z, w, d, h, i, face) => {
        B.box(x, 0, z, w, h, d, { color: ['#242a48', '#2f3560', '#343054', '#1f2c46'][i % 4] });
        B.box(x + w * 0.2, h, z + d * 0.2, w * 0.6, 5 + rnd(i) * 12, d * 0.6, { color: '#1c2038' });
        if (i % 3 === 0) { B.box(x + w / 2 - 0.7, h, z + d / 2 - 0.7, 1.4, 34, 1.4, { color: '#6a708a' }); B.box(x + w / 2 - 1.4, h + 34, z + d / 2 - 1.4, 2.8, 2.8, 2.8, { color: '#ff5a5a', emit: 1, mat: MAT.UNLIT }); }
        if (i % 5 === 0) B.box(x - 0.5, h - 6, z - 0.5, w + 1, 2, d + 1, { color: i % 2 ? '#ff6ab8' : '#5ae0ff', emit: 0.95, mat: MAT.UNLIT });
        // lit windows on the side that faces the street
        const across = face === 'south' || face === 'north', span = across ? w : d;
        for (let y = 22; y < h - 9; y += 14) for (let k = 4; k < span - 5; k += 9) {
          const r = rnd(i * 31 + y * 7 + k); if (r < 0.62) continue;
          const o = { color: r > 0.93 ? '#9ae0ff' : r > 0.88 ? '#ff9ad0' : '#ffd98a', emit: 0.75, mat: MAT.UNLIT };
          if (face === 'south') B.front(x + k, y, z + d + 0.4, 4, 6, o);
          else if (face === 'north') B.quad([[x + k + 4, y + 6, z - 0.4], [x + k, y + 6, z - 0.4], [x + k, y, z - 0.4], [x + k + 4, y, z - 0.4]], o);
          else { const fx = face === 'east' ? x + w + 0.4 : x - 0.4; B.quad([[fx, y + 6, z + k + 4], [fx, y + 6, z + k], [fx, y, z + k], [fx, y, z + k + 4]], o); }
        }
      };
      // behind the shop fronts
      for (let i = 0; i < 22; i++) tower(-60 + i * 50 + rnd(i) * 14, -22 + rnd(i + 3) * 40, 28 + rnd(i + 5) * 18, 22, 150 + rnd(i + 9) * 150, i, 'south');
      // two blocks deep all around the district
      for (let row = 0; row < 2; row++) {
        const gap = row * 120;
        for (let i = 0; i < 24; i++) {
          const x = -240 + i * 62 + rnd(i + row * 50) * 16;
          tower(x, -140 - gap - rnd(i + 7) * 30, 36 + rnd(i + 2) * 20, 30, 170 + rnd(i + row * 9) * 180, i + 30 + row * 24, 'south');
          tower(x, 600 + gap + rnd(i + 8) * 40, 36 + rnd(i + 4) * 20, 30, 90 + rnd(i + 13 + row * 9) * 150, i + 80 + row * 24, 'north');
        }
        for (let i = 0; i < 11; i++) {
          const z = -90 + i * 66 + rnd(i + row * 31) * 16;
          if (z + 58 > TRACK_Y - 20 && z < TRACK_Y + 20) continue; // the railway runs through here
          tower(-160 - gap - rnd(i) * 40, z, 32, 38 + rnd(i + 5) * 18, 100 + rnd(i + 21 + row * 5) * 170, i + 130 + row * 11, 'east');
          tower(1090 + gap + rnd(i + 1) * 40, z, 32, 38 + rnd(i + 6) * 18, 100 + rnd(i + 27 + row * 5) * 170, i + 160 + row * 11, 'west');
        }
      }
    } else {
      // a tree line around the village and two rows of hills
      if (!bamboo) for (let i = 0; i < 170; i++) {
        const side = i % 4, t = rnd(i + 11), off = 28 + rnd(i + 23) * 150;
        const x = side < 2 ? -120 + t * 1200 : side === 2 ? -off : MAP_W + off;
        const z = side === 0 ? 36 - off : side === 1 ? MAP_H + off : -80 + t * 660;
        if (def.station && Math.abs(z - TRACK_Y) < 46) continue;
        if (i % 3) pine(x, z, 0.9 + rnd(i) * 0.7); else tree(x, z, 0.85 + rnd(i) * 0.5);
      }
      // two rings of rounded hills
      [[780, 130, winter ? '#8c9cc4' : '#2a3a52', 26], [960, 220, winter ? '#a8b8d8' : '#36466a', 22]].forEach(([radius, height, color, n], ring) => {
        for (let i = 0; i < n; i++) {
          const a = (i + ring * 0.5) / n * Math.PI * 2, size = 0.55 + rnd(i + ring * 57) * 0.45, wide = radius * Math.PI / n * 1.5;
          B.blob(480 + Math.cos(a) * radius, -8, 250 + Math.sin(a) * radius, wide, height * size, wide, { color, seg: 10, emit: 0.1 });
        }
      });
    }
    cats.forEach((c) => { B.box(c.x - 5, 0, c.z - 3.4, 10, 6, 6.6, { color: '#5a3a22' }); B.box(c.x - 5.4, 6, c.z - 3.6, 10.8, 1, 7, { color: winter ? '#f4f8ff' : '#8a6a4c' }); });
    return R.mesh(B);
  }

  const meshes = { spring: season('spring') };
  const smoke = steamSpots.slice();
  meshes.winter = season('winter');

  /* ----- soft contact shadows ----- */
  const aoRect = [-40, -40, MAP_W + 80, MAP_H + 80];
  const ao = (() => {
    const c = canvas(aoRect[2], aoRect[3]), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    const OFF = 3000; g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 14; g.shadowOffsetX = OFF; g.fillStyle = '#fff';
    const at = (x, z) => [x - aoRect[0] - OFF, z - aoRect[1]];
    def.buildings.forEach((b) => { const w = textures.get(`${b.key}_spring`).getSourceImage().width, deep = depthOf(b.key); g.fillRect(...at(b.x - w / 2, b.y - deep - 4), w, deep + 8); });
    def.decor.forEach((d) => { const r = { tree: 13, pine: 12, bush: 9, planter: 11, bench: 11, lamp_post: 4 }[d.key]; if (r) { g.beginPath(); g.arc(...at(d.x, d.y - 4), r, 0, 7); g.fill(); } });
    if (bamboo) { GROVES.forEach(([x, y]) => { g.beginPath(); g.arc(...at(x, y - 6), 10, 0, 7); g.fill(); }); g.fillRect(...at(696, 236), 128, 32); }
    return R.texture(c, { smooth: true });
  })();

  const ponds = bamboo ? [{ x: 760, y: 1.5, z: 292, rx: 52, rz: 20, count: 7 }] : def.decor.filter((d) => d.key === 'pond').map((d) => ({ x: d.x, y: 1.25, z: d.y - 20, rx: 36, rz: 16, count: 5 }));
  return { meshes, lights, halos, smoke, ao, aoRect, doors, lanterns, cats, ponds };
}
