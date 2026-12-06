export function makeGrid(w, h) { return { w, h, d: new Array(w * h).fill(null) }; }
export function rect(g, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < g.w && j < g.h) g.d[j * g.w + i] = c;
}
export function dot(g, x, y, c) { rect(g, x, y, 1, 1, c); }
export function disc(g, cx, cy, r, c) {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) dot(g, cx + i, cy + j, c);
}
export function outline(g, c) {
  const o = g.d.slice();
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (g.d[y * g.w + x] !== null) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
      const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < g.w && Y < g.h && g.d[Y * g.w + X] !== null;
    });
    if (n) o[y * g.w + x] = c;
  }
  g.d = o;
}
export function paint(ctx, g, ox = 0, oy = 0) {
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const c = g.d[y * g.w + x]; if (c) { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); }
  }
}
export function sprite(scene, key, w, h, fn, out = '#24150f') {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = makeGrid(w, h); fn(g); if (out) outline(g, out);
  const t = scene.textures.createCanvas(key, w, h); paint(t.getContext(), g); t.refresh(); return t;
}
