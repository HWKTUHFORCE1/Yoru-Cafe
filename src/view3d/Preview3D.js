// A small spinning 3D view that sits on top of a menu: the cup you are making,
// or the thing you are about to buy. It has its own canvas above the HUD.
import { Renderer, Builder, M4 } from './renderer.js';
import { buildActors } from './actors.js';
import { View3D } from './View3D.js';
import { DRINK_BY_ID, PASTRY_BY_ID, BOBAS } from '../data/recipes.js';

class PreviewClass {
  constructor() { this.owner = null; this.failed = false; }

  init(game) {
    if (this.R || this.failed) return !this.failed;
    try {
      this.canvas = document.createElement('canvas');
      Object.assign(this.canvas.style, { position: 'absolute', zIndex: '3', pointerEvents: 'none', display: 'none', border: '2px solid #d9b98a', borderRadius: '4px', boxSizing: 'border-box', imageRendering: 'auto', opacity: '0.995' }); // not fully opaque: stops some compositors blanking part of the view behind it
      game.canvas.parentElement.appendChild(this.canvas);
      const R = this.R = new Renderer(this.canvas);
      Object.assign(R.quality, { lights: 6, density: 0, bloomPasses: 1, rays: false, effects: false, aa: 1 });
      this.actors = buildActors(R); this.models = new Map();
      const black = document.createElement('canvas'); black.width = black.height = 2;
      const g = black.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2, 2);
      this.noShade = R.texture(black);
      this.lightPos = new Float32Array([40, 50, 40, 200, -50, 24, 20, 170, 0, 40, -50, 160]);
      this.lightCol = new Float32Array([1.0, 0.78, 0.5, 0.4, 0.45, 0.8, 0.8, 0.45, 0.55]);
      this.game = game;
    } catch (e) { console.error(e); this.failed = true; }
    return !this.failed;
  }

  mesh(key, fn) {
    if (!this.models.has(key)) { const b = new Builder(); fn(b); this.models.set(key, this.R.mesh(b)); }
    return this.models.get(key);
  }

  // rect is in the HUD's 640x360 space. paint(preview, time) draws the model.
  // Returns false when 3D is unavailable, so the caller can keep its flat picture.
  show(scene, rect, paint, view = {}) {
    if (!View3D.ready || !View3D.three || !this.init(scene.game)) return false;
    if (this.owner !== scene) scene.events.once('shutdown', () => this.hide(scene));
    this.owner = scene; this.rect = rect; this.paint = paint; this.look = { dist: 52, height: 24, aim: 7, ...view };
    if (!this.running) { this.running = true; this.last = 0; requestAnimationFrame((t) => this.frame(t)); }
    return true;
  }
  hide(scene) {
    if (scene && this.owner !== scene) return;
    this.owner = null; if (this.canvas) this.canvas.style.display = 'none';
  }

  frame(now) {
    if (!this.owner) { this.running = false; return; }
    requestAnimationFrame((t) => this.frame(t));
    if (now - this.last < 32) return; // a menu preview does not need more than 30 FPS
    this.last = now;
    const gc = this.game.canvas, k = gc.offsetWidth / 640, r = this.rect, c = this.canvas;
    Object.assign(c.style, { display: 'block', left: `${gc.offsetLeft + r.x * k}px`, top: `${gc.offsetTop + r.y * k}px`, width: `${r.w * k}px`, height: `${r.h * k}px` });
    const h = Math.max(64, Math.min(360, Math.round(r.h * k))), w = Math.round(h * r.w / r.h);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const R = this.R, t = now / 1000, L = this.look;
    R.makeTargets(w, h, 0);
    R.begin({ time: t, indoor: false, ao: this.noShade, aoRect: [-100, -100, 200, 200], fogColor: [0.1, 0.07, 0.12], fog: [900, 1000, 0], lightPos: this.lightPos, lightCol: this.lightCol, lightCount: 3, skyAmb: [0.5, 0.46, 0.6], groundAmb: [0.34, 0.26, 0.28] });
    const cam = [0, L.height, L.dist], pitch = -Math.atan2(L.height - L.aim, L.dist);
    const vp = M4.mul(M4.perspective(0.6, w / h, 1, 400), M4.view(...cam, 0, pitch));
    R.useScene(vp, cam);
    R.draw(this.mesh('stand', (b) => b.cyl(0, -3, 0, 17, 3, { color: '#7d4a28', cap: '#a06838', seg: 28 })));
    this.paint(this, t);
    R.end({ time: t, retro: false, bloom: 0.7, winter: false, fade: 1 });
  }

  /* ---------- the things that can be shown ---------- */
  // progress() runs 0..1 while you work through a recipe
  drink(recipe, boba, progress) {
    return (P, t) => {
      const R = P.R, spin = M4.model(0, 0, 0, t * 0.9), p = Math.max(0, Math.min(1, progress()));
      R.draw(P.mesh('saucer', (b) => b.cyl(0, 0, 0, 8.5, 1.2, { color: '#efe4cc', top: 10, seg: 24 })), spin);
      // Tapioca pearls sit inside the cup, so boba tea is see-through and drawn after them.
      if (boba) R.draw(P.mesh('pearls', (b) => {
        for (let i = 0; i < 22; i++) { const a = i * 2.4, d = 3.9 * Math.sqrt(((i % 11) + 0.5) / 11); b.blob(Math.cos(a) * d, 2.4 + Math.floor(i / 8) * 1.35 + (i % 3) * 0.25, Math.sin(a) * d, 1.05, 1.05, 1.05, { color: '#2a160e' }); }
      }), spin);
      const tall = new Float32Array([1, 0, 0, 0, 0, 13 * p, 0, 0, 0, 0, 1, 0, 0, 1.3, 0, 1]);
      if (p > 0.01 && !boba) R.draw(P.mesh(`liquid:${recipe.color}`, (b) => b.cyl(0, 0, 0, 5.2, 1, { color: recipe.color, top: 5.2, seg: 20 })), tall, { emit: 0.12 });
      if (p > 0.97) R.draw(P.mesh('foam', (b) => b.cyl(0, 14.3, 0, 5.2, 0.9, { color: '#f4e2c4', seg: 20 })));
      if (boba) R.draw(P.mesh('lip', (b) => b.cyl(0, 17, 0, 6.5, 1, { color: '#f4ecdc', top: 6.5, open: true, seg: 24 })), spin); // a takeaway cup has no handle
      else R.draw(P.mesh('rim', (b) => { b.cyl(0, 17, 0, 6.5, 1, { color: '#f4ecdc', top: 6.5, open: true, seg: 24 }); b.box(5.6, 5, -1, 4, 1.8, 2, { color: '#f4ecdc' }); b.box(8.2, 5, -1, 1.8, 8, 2, { color: '#f4ecdc' }); b.box(5.9, 11.5, -1, 4, 1.8, 2, { color: '#f4ecdc' }); }), spin);
      // boba gets a wide straw that reaches down to the pearls
      if (p >= 1) R.draw(boba ? P.mesh('bobastraw', (b) => b.cyl(1.4, 4, 0, 1.1, 22, { color: '#b8382f', seg: 10 })) : P.mesh('straw', (b) => b.cyl(2, 11, 0, 0.65, 14, { color: '#b8382f', seg: 8 })), spin);
      R.beginBlend();
      if (p > 0.01 && boba) R.draw(P.mesh(`tea:${recipe.color}`, (b) => b.cyl(0, 0, 0, 5.2, 1, { color: recipe.color, top: 5.2, seg: 20, blend: true })), tall, { blendPass: true, alpha: 0.46, emit: 0.12 });
      R.draw(P.mesh('glass', (b) => b.cyl(0, 1.1, 0, 5.6, 16.4, { color: '#d8f4f0', top: 6.4, open: true, blend: true, seg: 24 })), M4.identity(), { blendPass: true, alpha: 0.22 }); R.endBlend();
    };
  }
  pastries(color, progress) {
    return (P, t) => {
      const R = P.R, p = Math.max(0, Math.min(1, progress()));
      R.draw(P.mesh('plate', (b) => b.cyl(0, 0, 0, 12, 1.2, { color: '#8a8a96', top: 14, seg: 28 })), M4.model(0, 0, 0, t * 0.6));
      const shown = Math.min(4, Math.floor(p * 4 + 1.001));
      for (let i = 0; i < shown; i++) {
        const a = t * 0.6 + i * Math.PI / 2, grow = i < shown - 1 || p >= 1 ? 1 : 0.5 + ((p * 4) % 1) * 0.5;
        R.draw(P.mesh(`bun:${color}`, (b) => { b.blob(0, 2.6, 0, 4.4, 2.8, 4, { color }); b.blob(-1, 4.8, 0, 1.8, 0.8, 1.8, { color: '#fff0d0' }); }), M4.model(Math.cos(a) * 6.5, 1, Math.sin(a) * 6.5, a, grow));
      }
    };
  }
  spinning(mesh, scale = 1) { return (P, t) => P.R.draw(mesh, M4.model(0, 0, 0, Math.PI + t * 0.9, scale)); }

  forShopItem(item) {
    const A = this.actors;
    if (item.pet) return { paint: this.spinning((A.pets[item.pet.kind] || A.pets.cat).sit), view: { aim: 10, height: 28, dist: 56 } };
    if (item.unlock) {
      const boba = BOBAS.find((b) => b.id === item.unlock), drink = boba || DRINK_BY_ID[item.unlock];
      if (drink) return { paint: this.drink(drink, !!boba, () => 1) };
      const pastry = PASTRY_BY_ID[item.unlock];
      if (pastry) return { paint: this.pastries(pastry.color, () => 1), view: { aim: 3, height: 30 } };
    }
    if (item.up) return { paint: this.spinning(this.mesh('upgrade', (b) => {
      b.box(-9, 0, -7, 18, 13, 14, { color: '#b8382f' }); b.box(-9.5, 13, -7.5, 19, 3, 15, { color: '#e0654a' });
      b.box(-1.5, 0, -7.7, 3, 16.2, 15.4, { color: '#ffd98a' }); b.box(-9.7, 0, -1.5, 19.4, 16.2, 3, { color: '#ffd98a' });
      [-3.5, 3.5].forEach((x) => b.blob(x, 18, 0, 3.4, 2, 2, { color: '#ffd98a', emit: 0.25 }));
    })), view: { aim: 8, height: 28, dist: 58 } };
    return { paint: this.spinning(A.box), view: { aim: 6, height: 28, dist: 56 } };
  }
}

export const Preview3D = new PreviewClass();
