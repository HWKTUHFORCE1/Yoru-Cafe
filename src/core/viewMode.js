// Helpers for switching an area between the 2D and first-person views while it is running.
export const YAW_FOR_DIR = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };

// runs `apply` whenever the player switches views, even while this scene is asleep or paused
export function onViewMode(scene, apply) {
  const f = () => apply();
  scene.game.events.on('view-mode', f);
  scene.events.once('shutdown', () => scene.game.events.off('view-mode', f));
}

// In first person the player is a little wider, which keeps the camera out of walls and furniture.
const BODY = { three: { w: 12, h: 10, ox: 2, oy: 16 }, flat: { w: 8, h: 6, ox: 4, oy: 18 } };
export const bodyFor = (three) => (three ? BODY.three : BODY.flat);
export function setBody(player, three) { const b = bodyFor(three); player.body.setSize(b.w, b.h); player.body.setOffset(b.ox, b.oy); }

// Walls can differ between the views. If the player is now inside one, move to the nearest clear floor.
// `area` is the world rectangle the player has to stay in.
export function unstick(scene, three, area) {
  const b = bodyFor(three), p = scene.player;
  const walls = scene.solids.filter((z) => !z.off).map((z) => z.getBounds());
  const clear = (x, y) => {
    const l = x - 8 + b.ox, t = y - 24 + b.oy; // the sprite is 16x24 with its origin at the feet
    if (l < area.x || l + b.w > area.x + area.w || t < area.y - 6 || t + b.h > area.y + area.h) return false;
    return !walls.some((r) => l < r.x + r.width && l + b.w > r.x && t < r.y + r.height && t + b.h > r.y);
  };
  if (clear(p.x, p.y)) return;
  for (let d = 2; d <= 160; d += 2) {
    for (let i = 0; i < 32; i++) {
      const a = Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 16; // try toward the front first
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (clear(x, y)) { if (p.body.reset) p.body.reset(x, y); else p.setPosition(x, y); return; }
    }
  }
}
