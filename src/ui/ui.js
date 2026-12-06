export const CJK = '"Noto Sans CJK JP","Noto Sans JP","Droid Sans Fallback",sans-serif';

export function panel(scene, x, y, w, h) {
  const key = `panel_${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w, h), c = t.getContext();
    c.fillStyle = '#24150f'; c.fillRect(1, 0, w - 2, h); c.fillRect(0, 1, w, h - 2);
    c.fillStyle = '#d9b98a'; c.fillRect(2, 1, w - 4, h - 2); c.fillRect(1, 2, w - 2, h - 4);
    c.fillStyle = '#7d4a28'; c.fillRect(3, 3, w - 6, h - 6);
    c.fillStyle = '#3a2416'; c.fillRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#4a2f1c'; for (let i = 6; i < h - 6; i += 4) c.fillRect(5, i, w - 10, 1);
    t.refresh();
  }
  return scene.add.image(x, y, key).setOrigin(0);
}

export function txt(scene, x, y, s, o = {}) {
  const t = scene.add.text(x, y, s, { fontFamily: o.jp ? CJK : 'monospace', fontSize: `${o.size || 8}px`, color: o.color || '#f1e2c0', align: o.align || 'left', wordWrap: o.wrap ? { width: o.wrap } : undefined });
  if (o.origin !== undefined) t.setOrigin(o.origin, o.originY ?? o.origin);
  return t;
}

export class Menu {
  constructor(scene, ctrl, x, y, items, o = {}) {
    this.scene = scene; this.ctrl = ctrl; this.x = x; this.y = y; this.gap = o.gap || 22; this.size = o.size || 12; this.center = o.center; this.active = o.active !== false; this.onHover = o.onHover; this.idx = 0; this.objs = [];
    this.set(items);
  }
  set(items) {
    this.objs.forEach((t) => t.destroy()); this.objs = []; this.items = items; this.idx = Math.min(this.idx, items.length - 1);
    items.forEach((it, i) => {
      const main = txt(this.scene, this.x, this.y + i * this.gap, it.label, { size: this.size, origin: this.center ? 0.5 : 0, originY: 0 });
      main.setInteractive({ useHandCursor: true });
      main.on('pointerover', () => { this.onHover?.(this); this.idx = i; this.draw(); });
      main.on('pointerdown', () => { this.onHover?.(this); this.idx = i; this.draw(); this.fire(); });
      this.objs.push(main);
      if (it.jp) this.objs.push(txt(this.scene, this.x + (this.center ? 110 : 150), this.y + i * this.gap + 1, it.jp, { jp: true, size: this.size - 3, color: '#c9a060', origin: 0, originY: 0 }));
    });
    this.draw();
  }
  draw() { let k = 0; this.items.forEach((it, i) => { const t = this.objs[k]; k += it.jp ? 2 : 1; const on = this.active && i === this.idx; t.setColor(it.disabled ? '#7a6a58' : (on ? '#ffd98a' : '#f1e2c0')); t.setText((on ? '> ' : '  ') + it.label); }); }
  fire() { const it = this.items[this.idx]; if (it && !it.disabled && it.fn) it.fn(); }
  update() {
    if (this.ctrl.pressed('up')) { this.idx = (this.idx + this.items.length - 1) % this.items.length; this.draw(); }
    if (this.ctrl.pressed('down')) { this.idx = (this.idx + 1) % this.items.length; this.draw(); }
    if (this.ctrl.pressed('act')) this.fire();
  }
  destroy() { this.objs.forEach((t) => t.destroy()); this.objs = []; }
}
