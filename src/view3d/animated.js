// Things that move by themselves: beckoning cats, sliding shop doors, swaying lanterns,
// koi, a bamboo water rocker, ceiling fans, a pendulum and the city airship.
import { Builder, MAT, M4 } from './renderer.js';

// rotations about a local X or Z axis, placed at (x, y, z)
const rotX = (a, x = 0, y = 0, z = 0) => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, x, y, z, 1]);
const rotZ = (a, x = 0, y = 0, z = 0) => new Float32Array([Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, x, y, z, 1]);

let cache = null;
export function animatedMeshes(R) {
  if (cache?.R === R) return cache;
  const make = (fn) => { const b = new Builder(); fn(b); return R.mesh(b); };
  const white = '#f6efe0', red = '#c0392f', gold = '#e8b84a', ink = '#241410';
  cache = {
    R,
    // maneki-neko, facing -Z
    nekoBody: make((b) => {
      b.box(-4, 0, -3, 8, 1.2, 6.4, { color: red });
      b.blob(0, 4.6, 0.2, 3.8, 3.9, 3, { color: white });
      b.blob(0, 10.2, -0.2, 3.6, 3.2, 3, { color: white });
      [-1, 1].forEach((s) => { b.box(s * 2.2 - 1, 12.2, -0.8, 2, 2.4, 1.6, { color: white }); b.box(s * 2.2 - 0.5, 12.6, -1, 1, 1.4, 0.4, { color: '#f4a7c0' }); b.box(s * 1.3 - 0.45, 10.4, -3.35, 0.9, 0.9, 0.5, { color: ink, mat: MAT.UNLIT }); });
      b.box(-0.45, 9.3, -3.4, 0.9, 0.6, 0.4, { color: '#e06a6a' });
      b.box(-3.1, 7.2, -2.7, 6.2, 1.1, 5, { color: red }); b.blob(0, 6.6, -3.1, 1.1, 1.1, 1, { color: gold, emit: 0.35 });
      b.blob(0.2, 3.6, -3, 1.9, 2.4, 0.8, { color: gold, emit: 0.2 });
      b.box(-3.6, 3, -3.1, 1.9, 3.8, 2, { color: white });
    }),
    nekoArm: make((b) => { b.box(-1.1, -0.8, -1.1, 2.2, 6.4, 2.2, { color: white }); b.blob(0, 6, -0.2, 1.5, 1.5, 1.5, { color: white }); b.box(-0.6, 5.6, -1.8, 1.2, 1, 0.4, { color: '#f4a7c0' }); }),
    leaf: make((b) => { // one half of a sliding door, 7 wide and 29 tall
      b.box(-3.5, 1.4, -0.6, 7, 29.4, 1.2, { color: '#4a2c1a' });
      b.box(-2.4, 12, -0.8, 4.8, 15.6, 1.6, { color: '#ffe2a8', emit: 0.6, mat: MAT.UNLIT });
      [17.2, 22.4].forEach((y) => b.box(-2.4, y, -0.95, 4.8, 0.7, 1.9, { color: '#4a2c1a' }));
      b.box(-0.35, 12, -0.95, 0.7, 15.6, 1.9, { color: '#4a2c1a' });
    }),
    lantern: make((b) => { // hangs below its pivot
      b.box(-0.2, -2.4, -0.2, 0.4, 2.4, 0.4, { color: ink });
      b.cyl(0, -3.4, 0, 1.7, 1, { color: ink, seg: 9 });
      b.blob(0, -6.6, 0, 3, 3.5, 3, { color: '#e0503c', emit: 0.62, mat: MAT.UNLIT, seg: 10 });
      [-8.2, -6.6, -5].forEach((y) => b.cyl(0, y, 0, 2.95, 0.35, { color: '#6a1c12', open: true, seg: 10 }));
      b.cyl(0, -10.6, 0, 1.7, 1, { color: ink, seg: 9 }); b.box(-0.4, -13, -0.4, 0.8, 2.4, 0.8, { color: gold });
    }),
    koi: ['#f08030', '#f4ecdc', '#e8b020'].map((color, i) => make((b) => {
      b.blob(0, 0, -0.6, 1.5, 0.55, 3.6, { color, emit: 0.35 });
      if (i === 1) b.blob(0.2, 0.25, -1.6, 0.9, 0.4, 1.2, { color: '#e04830', emit: 0.35 });
    })),
    koiTail: make((b) => { b.blob(0, 0, 1.4, 0.55, 0.35, 1.7, { color: '#f4a860', emit: 0.35 }); b.blob(0, 0, 2.8, 1.5, 0.25, 0.9, { color: '#f4c890', emit: 0.35 }); }),
    scarerStand: make((b) => {
      [-3.2, 2].forEach((z) => b.box(-1, 0, z, 2, 12, 1.2, { color: '#5a4a30' }));
      b.cyl(12, 0, 0, 5, 3.4, { color: '#6e7278', top: 5.6, cap: '#2f6c90' });
      b.blob(-9, 1.4, 0, 3.6, 2.2, 3.6, { color: '#85888c', seg: 8 }); // the stone it knocks on
      b.cyl(15, 0, -4, 0.9, 20, { color: '#6a9c5a', seg: 8 }); b.box(11, 18, -4.8, 5, 1.6, 1.6, { color: '#79a96b' });
    }),
    scarerPipe: make((b) => {
      b.box(-10, -1.7, -1.7, 21, 3.4, 3.4, { color: '#8ab060' });
      [-7, 1.5].forEach((x) => b.box(x, -1.95, -1.95, 1.1, 3.9, 3.9, { color: '#4f7a3a' }));
      b.box(10.9, -1.2, -1.2, 0.4, 2.4, 2.4, { color: '#2f4020' });
    }),
    drop: make((b) => b.box(-0.35, -1.6, -0.35, 0.7, 3.2, 0.7, { color: '#bfe8f4', emit: 0.5, mat: MAT.UNLIT })),
    airship: make((b) => { // flies toward -Z
      b.blob(0, 0, 0, 17, 16, 46, { color: '#d8c49a', emit: 0.2, seg: 16 });
      [[-17.2, 0.6], [16.6, 0.6]].forEach(([x, w]) => { b.box(x, -4, -24, w, 8, 48, { color: '#ff6ab8', emit: 0.9, mat: MAT.UNLIT }); [-18, -8, 2, 12].forEach((z) => b.box(x - 0.1, -2, z, w + 0.2, 4, 6, { color: '#fff4c8', emit: 1, mat: MAT.UNLIT })); });
      b.box(-1, 8, 30, 2, 16, 14, { color: '#8a2f3a' }); b.box(-1, -24, 30, 2, 16, 14, { color: '#8a2f3a' }); b.box(-25, -1, 30, 50, 2, 14, { color: '#8a2f3a' });
      b.box(-5, -22, -12, 10, 7, 22, { color: '#3a3646' }); [-8, -1, 6].forEach((z) => b.box(-5.2, -20.4, z, 10.4, 3, 4, { color: '#ffd98a', emit: 0.9, mat: MAT.UNLIT }));
    }),
    beacon: make((b) => b.box(-2, -2, -2, 4, 4, 4, { color: '#ff5a5a', emit: 1, mat: MAT.UNLIT })),
    fanHub: make((b) => { b.box(-0.7, 3, -0.7, 1.4, 14, 1.4, { color: '#24150f' }); b.cyl(0, -1, 0, 4, 4.4, { color: '#6a4428' }); b.blob(0, -3, 0, 2.6, 2.4, 2.6, { color: '#ffe6a8', emit: 0.55, mat: MAT.UNLIT }); }),
    fanBlades: make((b) => {
      [[3.5, -3], [-3.5 - 20, -3]].forEach(([x]) => { b.box(x, 0.6, -3.4, 20, 0.8, 6.8, { color: '#8a5630' }); });
      [[3.5], [-23.5]].forEach(([z]) => { b.box(-3.4, 0.6, z, 6.8, 0.8, 20, { color: '#8a5630' }); });
    }),
    pendulum: make((b) => { b.box(-0.35, -13, -0.35, 0.7, 13, 0.7, { color: '#d9a24a' }); b.blob(0, -14, 0, 2.6, 2.6, 1, { color: '#e8b84a', emit: 0.25 }); })
  };
  return cache;
}

export function drawNeko(R, m, x, y, z, facing, t, scale = 1) {
  const root = M4.model(x, y, z, facing, scale);
  R.draw(m.nekoBody, root);
  R.draw(m.nekoArm, M4.mul(root, rotX(-0.18 - (Math.sin(t * 3.4 + x) * 0.5 + 0.5) * 0.85, 4.3, 6.6, -1.2)));
}

export function drawLantern(R, m, x, y, z, t, wind) {
  const k = x * 0.37 + z;
  R.draw(m.lantern, M4.mul(rotZ(Math.sin(t * 1.7 + k) * 0.07 * wind, x, y, z), rotX(Math.sin(t * 1.15 + k * 2) * 0.05 * wind)));
}

export function drawKoi(R, m, pond, t) {
  for (let i = 0; i < pond.count; i++) {
    const way = i % 2 ? -1 : 1, size = 0.5 + ((i * 7) % 5) * 0.07;
    const a = way * t * (0.22 + (i % 3) * 0.05) + i * 2.4, k = size + Math.sin(t * 0.31 + i * 1.9) * 0.08;
    const x = pond.x + Math.cos(a) * pond.rx * k, z = pond.z + Math.sin(a) * pond.rz * k;
    const facing = Math.atan2(-Math.sin(a) * pond.rx * way, -Math.cos(a) * pond.rz * way);
    const body = M4.model(x, pond.y, z, facing, 1.1);
    R.draw(m.koi[i % 3], body);
    R.draw(m.koiTail, M4.mul(body, M4.model(0, 0, 1.6, Math.sin(t * 7 + i * 3) * 0.5)));
  }
}

// fills slowly, tips out, swings back and knocks on its stone
export function scarerAngle(t) {
  const k = t % 6;
  if (k < 4.4) return 0.38 - 0.1 * (k / 4.4); // mouth up, catching water
  if (k < 4.75) return 0.28 - 0.78 * ((k - 4.4) / 0.35); // tips
  if (k < 5.3) return -0.5;
  if (k < 5.55) return -0.5 + 0.88 * ((k - 5.3) / 0.25); // swings back
  return 0.38 + Math.sin((k - 5.55) * 28) * 0.05 * (6 - k);
}
export function drawScarer(R, m, x, z, t) {
  R.draw(m.scarerStand, M4.model(x, 0, z));
  R.draw(m.scarerPipe, rotZ(scarerAngle(t), x, 12.5, z));
  for (let i = 0; i < 3; i++) { const k = (t * 1.9 + i / 3) % 1; R.draw(m.drop, M4.model(x + 11, 18 - k * k * 4.5, z - 4 + k * 4)); }
}

export function drawAirship(R, m, t) {
  const a = t * 0.055, x = 480 + Math.cos(a) * 470, z = 250 + Math.sin(a) * 340, y = 262 + Math.sin(t * 0.4) * 7;
  const facing = Math.atan2(-Math.sin(a) * 470, -Math.cos(a) * 340);
  R.draw(m.airship, M4.model(x, y, z, facing));
  if (t % 1.4 < 0.22) R.draw(m.beacon, M4.model(x, y - 26, z));
}

export function drawFan(R, m, x, y, z, t) { R.draw(m.fanHub, M4.model(x, y, z)); R.draw(m.fanBlades, M4.model(x, y, z, t * 2.6 + x)); }
export function drawPendulum(R, m, x, y, z, t) { R.draw(m.pendulum, rotZ(Math.sin(t * Math.PI) * 0.3, x, y, z)); }
