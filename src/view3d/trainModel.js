// The station train and the stretch of line it runs on.
import { Builder, MAT, M4 } from './renderer.js';
import { TRACK_Y, CAR } from '../core/Rail.js';

const BODY = '#2f5d54', TRIM = '#e8d9b0', DARK = '#1c1a22', WINDOW = '#ffd98a';
const HALF = CAR.length / 2, DOOR_AT = [-24, 24]; // door centres along a car

export function buildTrain(R) {
  const make = (fn) => { const b = new Builder(); fn(b); return R.mesh(b); };
  const car = (front) => make((b) => {
    b.box(-HALF, 7, -11, CAR.length, 31, 22, { color: BODY });
    b.box(-HALF - 0.6, 14, -11.5, CAR.length + 1.2, 2.2, 23, { color: TRIM });
    b.box(-HALF - 0.6, 33.5, -11.5, CAR.length + 1.2, 1.4, 23, { color: TRIM });
    b.box(-HALF + 3, 38, -9, CAR.length - 6, 4, 18, { color: '#3a4450' });
    b.box(-HALF + 10, 42, -5, 20, 2.5, 10, { color: '#6a708a' }); b.box(14, 42, -5, 22, 2.5, 10, { color: '#6a708a' });
    // lit windows on both sides, between the doors
    [[-42, 10], [-12, 7], [3, 9], [32, 10]].forEach(([x, w]) => [-11.5, 11.1].forEach((z) => {
      b.box(x - 0.8, 19.2, z, w + 1.6, 12.6, 0.4, { color: DARK });
      b.box(x, 20, z - 0.15, w, 11, 0.7, { color: WINDOW, emit: 0.85, mat: MAT.UNLIT });
    }));
    // the doorway behind the sliding doors, on the platform side
    DOOR_AT.forEach((x) => b.box(x - 7, 8, -11.45, 14, 25, 0.4, { color: '#ffb866', emit: 0.55, mat: MAT.UNLIT }));
    b.box(-HALF + 4, 3, -8, CAR.length - 8, 4, 16, { color: DARK });
    [-34, -22, 22, 34].forEach((x) => [-8.6, 7.4].forEach((z) => { b.box(x - 4.5, 1.2, z, 9, 6, 1.4, { color: '#0e0d12' }); b.box(x - 1.5, 3, z - 0.2, 3, 3, 1.8, { color: '#8a8a96' }); }));
    if (front) { // the leading end (it travels toward -X)
      b.box(-HALF - 1.2, 22, -8, 1.4, 11, 16, { color: '#ffe9b8', emit: 0.7, mat: MAT.UNLIT });
      [-8, 5].forEach((z) => b.box(-HALF - 1.6, 11, z, 1.6, 3.4, 3.4, { color: '#fff6d8', emit: 1, mat: MAT.UNLIT }));
    } else b.box(HALF, 9, -6, CAR.gap, 24, 12, { color: DARK }); // concertina to the next car
  });
  const leaf = make((b) => {
    b.box(-3.5, 8, -0.5, 7, 25, 1, { color: '#3c7568' });
    b.box(-2.2, 20, -0.75, 4.4, 10, 0.4, { color: WINDOW, emit: 0.8, mat: MAT.UNLIT });
  });
  return { cars: [car(true), car(false), car(false)], leaf, tail: make((b) => b.box(-0.8, 12, -9, 1.6, 3, 3, { color: '#ff5a5a', emit: 1, mat: MAT.UNLIT })) };
}

export const carX = (rail, i) => rail.x + (i - (CAR.count - 1) / 2) * (CAR.length + CAR.gap);

export function drawTrain(R, meshes, rail, t) {
  if (!rail.visible) return;
  const shake = Math.sin(t * 31) * 0.25 * rail.speed;
  for (let i = 0; i < CAR.count; i++) {
    const x = carX(rail, i);
    R.draw(meshes.cars[i === CAR.count - 1 ? 2 : i], M4.model(x, shake, TRACK_Y));
    DOOR_AT.forEach((at) => [-1, 1].forEach((side) => R.draw(meshes.leaf, M4.model(x + at + side * (3.5 + rail.door * 6.4), shake, TRACK_Y - 12.1))));
    R.queueShadow(x - 22, TRACK_Y, 24); R.queueShadow(x + 22, TRACK_Y, 24);
  }
  R.draw(meshes.tail, M4.model(carX(rail, CAR.count - 1) + HALF + 1, shake, TRACK_Y + 5));
}

// rails, sleepers and the platform, added to a station map's static mesh
export function buildLine(B, stationX, winter, sign) {
  const z = TRACK_Y, from = -720, to = 1680;
  B.top(from, 0.5, z - 15, to - from, 30, { color: winter ? '#aab4c8' : '#4a4448' });
  for (let x = from; x < to; x += 13) B.box(x, 0.5, z - 11, 5, 0.9, 22, { color: '#4a3226' });
  [-7.8, 6.2].forEach((dz) => B.box(from, 1.4, z + dz, to - from, 1.4, 1.6, { color: '#9aa0b4' }));
  // platform with a safety line, low enough to step along
  const x0 = stationX - 168, w = 336;
  B.box(x0, 0, z - 36, w, 1.3, 21, { color: winter ? '#dfe6f2' : '#8a8478' });
  B.box(x0, 1.3, z - 18.5, w, 0.35, 2.4, { color: '#ffd24a', emit: 0.25 });
  // fence along the rest of the line
  for (let x = 6; x <= 954; x += 18) {
    if (x > x0 - 8 && x < x0 + w + 8) continue;
    B.box(x - 1, 0, z - 19, 2, 11, 2, { color: '#6a4a34' });
  }
  [[6, x0 - 14], [x0 + w + 14, 954]].forEach(([a, b]) => { if (b > a) B.box(a, 8, z - 18.8, b - a, 1.6, 1.2, { color: '#8a6a4c' }); });
  // a post at each end of the platform, with the station name
  [x0 + 6, x0 + w - 6].forEach((x) => {
    B.cyl(x, 0, z - 33, 1.3, 40, { color: '#3b2d24', seg: 8 });
    B.box(x - 4, 40, z - 37, 8, 7, 8, { color: '#ffe6a8', emit: 0.95, mat: MAT.UNLIT });
  });
  B.box(stationX + 78, 0, z - 31, 2, 20, 2, { color: '#3b2d24' }); B.box(stationX + 116, 0, z - 31, 2, 20, 2, { color: '#3b2d24' });
  B.box(stationX + 74, 18, z - 31.5, 48, 17, 2.4, { color: '#24150f' });
  B.front(stationX + 75.5, 19.5, z - 29, 45, 14, { tex: sign, emit: 0.55 });
  // the same sign faces the town side
  B.quad([[stationX + 120.5, 33.5, z - 31.7], [stationX + 75.5, 33.5, z - 31.7], [stationX + 75.5, 19.5, z - 31.7], [stationX + 120.5, 19.5, z - 31.7]], { tex: sign, emit: 0.55 });
}
