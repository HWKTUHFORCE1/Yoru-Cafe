// Moving things: people, pets, supply boxes and whatever the barista is holding.
// Models face -Z at facing 0, matching the camera yaw convention.
import { Builder, MAT } from './renderer.js';

const BARISTA = { skin: '#e8bd98', hair: '#17151b', shirt: '#2a2e38', apron: '#17191f', pants: '#20232b', shoe: '#090a0d', jacket: true };
const GUESTS = [
  { skin: '#f2c9a0', hair: '#6a3b1e', shirt: '#9a4a3a', apron: '#6a4a2a', pants: '#3a3a4a', shoe: '#2a1a10' },
  { skin: '#e8b88a', hair: '#1a1a22', shirt: '#4a7a8a', apron: '#2a4a6a', pants: '#4a3a2a', shoe: '#2a1a10' },
  { skin: '#f6d2b0', hair: '#c8903a', shirt: '#8a6aa8', apron: '#6a4a88', pants: '#2e3a5c', shoe: '#3a2418' },
  { skin: '#d9a577', hair: '#8a2a3a', shirt: '#5a9a6a', apron: '#3a6a48', pants: '#3a3a3a', shoe: '#2a1a10' }
];
const PETS = {
  cat: { b: '#d98a3d', d: '#a8601f', w: '#e6cfa4' }, dog: { b: '#d9a050', d: '#a8702c', w: '#e6cfa4' },
  rabbit: { b: '#d8c4a4', d: '#a89070', w: '#ece0c8' }, tanuki: { b: '#8a6a50', d: '#4a382c', w: '#d8c4a0' }
};

export function buildActors(R) {
  const make = (fn) => { const b = new Builder(); fn(b); return R.mesh(b); };

  const person = (p) => ({
    leg: make((b) => { b.box(-2.4, -15, -2.6, 4.8, 15, 5.2, { color: p.pants, faces: { bottom: null } }); b.box(-2.6, -17, -4.2, 5.2, 3, 7, { color: p.shoe }); }),
    arm: make((b) => { b.box(-2, -12, -2.2, 4, 13, 4.4, { color: p.shirt }); b.box(-1.7, -16, -1.8, 3.4, 4, 3.6, { color: p.skin }); }),
    torso: make((b) => {
      b.box(-7, 17, -4, 14, 18, 8, { color: p.shirt });
      if (p.jacket) { b.box(-1.6, 20, -4.4, 3.2, 15, 0.5, { color: '#555d68' }); b.box(-0.5, 20, -4.7, 1, 12, 0.4, { color: '#aeb5bf' }); }
      else { b.box(-5, 17, -4.5, 10, 12, 0.6, { color: p.apron }); [-4, 3].forEach((x) => b.box(x, 29, -4.4, 1, 6, 0.5, { color: p.apron })); }
      b.box(-2, 35, -2, 4, 2, 4, { color: p.skin });
    }),
    head: make((b) => {
      b.box(-6.5, 0, -6, 13, 12, 12, { color: p.skin });
      b.box(-7.2, 9, -6.8, 14.4, 5.4, 13.8, { color: p.hair }); b.box(-7.2, 1, 2.5, 14.4, 9, 4.5, { color: p.hair });
      [-7.2, 5.4].forEach((x) => b.box(x, 4, -4, 1.8, 6, 8, { color: p.hair }));
      b.box(-6.6, 7.6, -6.6, 6, 2, 1, { color: p.hair });
      [-3.8, 2].forEach((x) => { b.box(x, 4, -6.35, 1.8, 2.6, 0.4, { color: '#1a1020', mat: MAT.UNLIT }); b.box(x + 0.2, 5.6, -6.5, 0.6, 0.7, 0.2, { color: '#ffffff', mat: MAT.UNLIT }); });
      [-5.6, 3.4].forEach((x) => b.box(x, 2.2, -6.3, 2.2, 1.1, 0.3, { color: '#eba08c' }));
      b.box(-1, 1.7, -6.3, 2, 0.7, 0.3, { color: '#8a4a3a' });
    })
  });
  const people = { player: person(BARISTA), cust: GUESTS.map(person) };

  const pet = (kind) => {
    const c = PETS[kind] || PETS.cat;
    const head = (b, y, z) => {
      b.box(-4.5, y, z - 4, 9, 7.5, 7, { color: c.b });
      if (kind === 'rabbit') [-3, 1].forEach((x) => { b.box(x, y + 7, z - 1, 2, 7.5, 2, { color: c.b }); b.box(x + 0.5, y + 8, z - 1.3, 1, 5.5, 0.4, { color: '#e58a8a' }); });
      else if (kind === 'tanuki') [-4.5, 2].forEach((x) => b.box(x, y + 7, z - 1.5, 2.5, 2.5, 2, { color: c.d }));
      else [-4.5, 2].forEach((x) => { b.box(x, y + 7, z - 2, 2.5, 2, 2, { color: c.d }); b.box(x + 0.6, y + 9, z - 1.6, 1.3, 1.3, 1.3, { color: c.d }); });
      if (kind === 'tanuki') [-3.8, 1].forEach((x) => b.box(x, y + 3, z - 4.15, 2.8, 2.6, 0.3, { color: c.d }));
      b.box(-2.5, y + 0.5, z - 5.2, 5, 3, 1.4, { color: c.w }); b.box(-0.7, y + 2.6, z - 5.5, 1.4, 1, 0.4, { color: '#e58a8a' });
    };
    const eyes = (b, y, z, shut) => [-2.9, 1.6].forEach((x) => b.box(x, y + (shut ? 4.2 : 3.8), z - 4.35, 1.4, shut ? 0.5 : 1.7, 0.3, { color: '#1a1020', mat: MAT.UNLIT }));
    const tail = (b, y, z) => {
      if (kind === 'rabbit') b.blob(0, y, z, 2.4, 2.4, 2.4, { color: c.w });
      else if (kind === 'tanuki') [0, 1, 2].forEach((i) => b.blob(0, y + i * 1.4, z + i * 2.6, 2.8, 2.6, 2, { color: i % 2 ? c.d : c.b }));
      else { b.box(-1, y - 1, z, 2, 2, 5, { color: c.b }); b.box(-1, y + 1, z + 4, 2, 5, 2, { color: c.d }); }
    };
    return {
      body: make((b) => { b.box(-4.5, 4, -6, 9, 7, 13, { color: c.b }); b.box(-3, 3.7, -5, 6, 1, 10, { color: c.w }); [-1, 3].forEach((z) => b.box(-4.7, 7, z, 9.4, 4.2, 1.4, { color: c.d })); head(b, 8, -7); eyes(b, 8, -7); tail(b, 10, 7); }),
      leg: make((b) => b.box(-1.2, -4.5, -1.4, 2.4, 5, 2.8, { color: c.d })),
      sit: make((b) => { b.box(-4.5, 0, -1, 9, 7, 9, { color: c.b }); b.box(-4, 4, -4, 8, 9, 6, { color: c.b }); b.box(-2.6, 3, -4.4, 5.2, 8, 0.6, { color: c.w }); [-3.4, 1] .forEach((x) => b.box(x, 0, -5.5, 2.4, 5, 3, { color: c.w })); head(b, 12, -3); eyes(b, 12, -3); tail(b, 2, 8); }),
      sleep: make((b) => { b.blob(0, 3.5, 1.5, 6.5, 4.2, 8, { color: c.b }); b.box(-1, 1, 6, 8, 2.4, 2.4, { color: c.d }); head(b, 0.4, -5); eyes(b, 0.4, -5, true); })
    };
  };
  const pets = {}; Object.keys(PETS).forEach((k) => { pets[k] = pet(k); });

  const box = make((b) => {
    b.box(-9, 0, -7, 18, 13, 14, { color: '#c8964e', faces: { top: { color: '#e0b070' } } });
    b.box(-1.5, 0, -7.2, 3, 13.2, 14.4, { color: '#e8d29a' });
    b.box(-7, 5, 7, 5, 4, 0.5, { color: '#d8c49a' }); b.box(3, 4, 7, 4, 3, 0.5, { color: '#b8382f' });
  });

  const tinted = new Map();
  const cached = (key, fn) => { if (!tinted.has(key)) tinted.set(key, make(fn)); return tinted.get(key); };
  const cup = (color, pearls = false) => cached(`cup:${color}:${pearls}`, (b) => {
    if (pearls) { // a clear takeaway cup: the tea, with the tapioca showing in the bottom of it
      b.cyl(0, 0, 0, 3.4, 9, { color, top: 4.4, cap: color });
      for (let i = 0; i < 24; i++) { const a = i * Math.PI / 6 + (i > 11 ? 0.26 : 0), y = i > 11 ? 2.4 : 0.9, d = 3.4 + y / 9 - 0.42; b.blob(Math.cos(a) * d, y, Math.sin(a) * d, 0.66, 0.66, 0.66, { color: '#2a160e', seg: 7 }); }
      b.cyl(0, 9, 0, 4.7, 0.8, { color: '#d8f4f0', open: true });
      b.cyl(1.2, 7, 0.4, 0.9, 8, { color: '#b8382f' });
      return;
    }
    b.cyl(0, 0, 0, 3.4, 9, { color: '#f4ecdc', top: 4.4, cap: color });
    b.cyl(0, 2.4, 0, 3.9, 3.6, { color: '#8a5a30', top: 4.2, open: true });
    b.cyl(0, 9, 0, 4.7, 0.8, { color: '#d8c49a', open: true });
    b.cyl(1.2, 7, 0.4, 0.55, 7, { color: '#b8382f' });
  });
  const pastry = (color) => cached(`pastry:${color}`, (b) => {
    b.cyl(0, 0, 0, 7, 0.9, { color: '#efe4cc', top: 7.6 });
    b.blob(0, 2.6, 0, 4.8, 2.6, 4, { color }); b.blob(-1, 4.6, 0, 2, 0.8, 2, { color: '#fff0d0' });
  });
  const tray = (color, baked) => cached(`tray:${color}:${baked}`, (b) => {
    b.box(-11, 0, -7, 22, 1.4, 14, { color: '#8a8a96' });
    [[-6, -3], [4, -3], [-6, 3], [4, 3]].forEach(([x, z]) => b.blob(x + 1, 2.6, z, 3.8, baked ? 2.4 : 1.5, 2.6, { color: baked ? color : '#efe2c0' }));
  });
  const marker = make((b) => { b.cyl(0, -3, 0, 0.1, 3, { color: '#ffd98a', top: 2.2, emit: 1, mat: MAT.UNLIT, seg: 4, open: true }); b.cyl(0, 0, 0, 2.2, 3, { color: '#fff0c0', top: 0.1, emit: 1, mat: MAT.UNLIT, seg: 4, open: true }); });
  const bowl = [false, true].map((full) => make((b) => { b.cyl(0, 0, 0, 6, 4, { color: '#2b3a67', top: 8, cap: full ? '#8a5a30' : '#1c2547' }); if (full) b.blob(0, 4, 0, 4.5, 1.6, 4.5, { color: '#a8703c' }); }));

  return { people, pets, box, cup, pastry, tray, marker, bowl };
}
