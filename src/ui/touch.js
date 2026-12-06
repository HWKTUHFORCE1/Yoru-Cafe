// Touch controls, drawn as real page buttons over the whole window so that several
// fingers work at once and the buttons can use the space beside the picture.
import { input, virtual } from '../core/Input.js';

// which buttons each situation needs
const LAYOUTS = {
  play: ['stick', 'act', 'drop', 'menu'],
  menu: ['pad', 'ok', 'close', 'closeTop'],
  craft: ['work', 'close'],
  ride: ['skip'],
  none: []
};
const SPECS = {
  act: { n: 'act', text: 'ACT', css: { right: '18px', bottom: '22px', width: '84px', height: '84px', borderRadius: '50%' } },
  drop: { n: 'back', text: 'DROP', css: { right: '112px', bottom: '16px', width: '60px', height: '60px', borderRadius: '50%' } },
  menu: { n: 'menu', text: 'MENU', css: { right: '8px', top: '12%', width: '62px', height: '38px' } },
  chat: { text: '💬 CHAT', css: { right: '8px', top: '26%', width: '84px', height: '44px' } },
  ok: { n: 'act', text: 'OK', css: { right: '12px', bottom: '12px', width: '68px', height: '68px', borderRadius: '50%' } },
  close: { n: 'back', text: 'BACK', css: { right: '90px', bottom: '12px', width: '56px', height: '56px', borderRadius: '50%' } },
  closeTop: { n: 'back', text: '✕', css: { right: '8px', top: '8px', width: '44px', height: '40px' } },
  work: { n: 'act', text: 'TAP / HOLD', css: { right: '16px', bottom: '16px', width: '104px', height: '104px', borderRadius: '50%' } },
  skip: { n: 'act', text: 'SKIP', css: { right: '16px', bottom: '16px', width: '78px', height: '78px', borderRadius: '50%' } }
};

const sizes = [['Small', 0.85], ['Medium', 1], ['Large', 1.2]];
let size = 1;
try { size = Math.min(2, Math.max(0, Number(localStorage.getItem('yoru-touch-size') ?? 1) || 0)); } catch (e) { /* ignore */ }
export const touchSize = {
  get name() { return sizes[size][0]; },
  next() { size = (size + 1) % 3; try { localStorage.setItem('yoru-touch-size', String(size)); } catch (e) { /* ignore */ } touch.rebuild(); }
};

class Touch {
  constructor() { this.root = null; this.key = ''; this.onChat = null; this.onSlot = null; }

  ensure() {
    if (this.root || typeof document === 'undefined') return;
    this.root = document.createElement('div'); this.root.className = 'yoru-touch';
    Object.assign(this.root.style, { position: 'fixed', inset: '0', zIndex: '20', pointerEvents: 'none', userSelect: 'none', webkitUserSelect: 'none' });
    document.body.appendChild(this.root);
    window.addEventListener('blur', () => virtual.clear());
  }
  rebuild() { this.key = ''; }

  // context: play | menu | craft | ride | none. info: { chat, slots: [names] | null, slot }
  set(context, info = {}) {
    this.ensure(); if (!this.root) return;
    if (input.device !== 'touch' || input.dialogOpen) context = 'none';
    const slots = context === 'play' && info.slots ? info.slots : null;
    const key = `${context}|${!!info.chat}|${slots ? slots.join(',') + info.slot : ''}`;
    if (key === this.key) return;
    const sameShape = this.key.split('|')[0] === context && this.key.split('|')[1] === String(!!info.chat);
    this.key = key;
    // redrawing only the hotbar keeps a finger that is on the stick working
    if (sameShape) { this.hotbar(slots, info.slot); return; }
    virtual.clear(); this.root.textContent = ''; this.bar = null;
    const parts = [...(LAYOUTS[context] || [])]; if (context === 'play' && info.chat) parts.push('chat');
    parts.forEach((p) => { if (p === 'stick') this.stick(); else if (p === 'pad') this.arrows(); else this.button(SPECS[p], p); });
    this.hotbar(slots, info.slot);
  }

  make(css, text, parent = this.root) {
    const el = document.createElement('div'); el.textContent = text;
    Object.assign(el.style, { position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', pointerEvents: 'auto', touchAction: 'none', background: 'rgba(36,21,15,0.55)', border: '2px solid rgba(255,244,200,0.6)', borderRadius: '8px', color: '#fff4c8', font: 'bold 13px monospace', boxSizing: 'border-box', ...css });
    parent.appendChild(el); return el;
  }
  scaled(css) {
    const k = sizes[size][1], out = { ...css };
    ['width', 'height'].forEach((n) => { if (out[n]) out[n] = `${Math.round(parseInt(out[n], 10) * k)}px`; });
    return out;
  }
  // press while a finger is on it, even if the finger slides a little
  hold(el, name) {
    const up = (e) => { e.preventDefault(); virtual.release(name); el.style.background = 'rgba(36,21,15,0.55)'; };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } virtual.press(name); el.style.background = 'rgba(224,160,64,0.75)'; });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, up));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  button(spec, id) {
    // keep the two rows of corner buttons from overlapping when they are made larger
    const css = this.scaled(spec.css), k = sizes[size][1];
    if (css.bottom && css.right && parseInt(spec.css.right, 10) > 50) css.right = `${Math.round(parseInt(spec.css.right, 10) * k)}px`;
    const el = this.make(css, spec.text); el.dataset.button = id;
    if (spec.n) this.hold(el, spec.n);
    else el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onChat?.(); });
  }
  stick() {
    const k = sizes[size][1], R = 58 * k;
    const base = this.make(this.scaled({ left: '16px', bottom: '16px', width: '124px', height: '124px', borderRadius: '50%' }), '');
    base.dataset.button = 'stick';
    const knob = this.make({ left: '50%', top: '50%', width: '48px', height: '48px', marginLeft: '-24px', marginTop: '-24px', borderRadius: '50%', background: 'rgba(255,244,200,0.35)', pointerEvents: 'none' }, '', base);
    let id = null;
    const move = (e) => {
      const r = base.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const v = Math.min(1, m / (R * 0.8)); virtual.move = m < 8 ? { x: 0, y: 0 } : { x: dx / Math.hypot(dx, dy) * v, y: dy / Math.hypot(dx, dy) * v };
    };
    const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; virtual.move = { x: 0, y: 0 }; };
    base.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { base.setPointerCapture(id); } catch (err) { /* ignore */ } move(e); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => base.addEventListener(t, end));
  }
  arrows() {
    const k = sizes[size][1], s = Math.round(46 * k);
    [['up', '▲', 1, 2], ['left', '◀', 0, 1], ['right', '▶', 2, 1], ['down', '▼', 1, 0]].forEach(([n, glyph, cx, cy]) => {
      const el = this.make({ left: `${8 + cx * s}px`, bottom: `${8 + cy * s}px`, width: `${s}px`, height: `${s}px` }, glyph);
      el.dataset.button = n; this.hold(el, n);
    });
  }
  // tap a slot to take that item in your hands
  hotbar(names, active) {
    if (this.bar) { this.bar.remove(); this.bar = null; }
    if (!names) return;
    this.bar = document.createElement('div');
    Object.assign(this.bar.style, { position: 'absolute', left: '50%', bottom: '6px', transform: 'translateX(-50%)', display: 'flex', gap: '4px' });
    this.root.appendChild(this.bar);
    const k = sizes[size][1];
    names.forEach((name, i) => {
      const el = this.make({ position: 'relative', width: `${Math.round(46 * k)}px`, height: `${Math.round(38 * k)}px`, font: 'bold 9px monospace', overflow: 'hidden', borderColor: i === active ? '#ffd98a' : 'rgba(255,244,200,0.35)', background: i === active ? 'rgba(125,74,40,0.9)' : 'rgba(36,21,15,0.55)' }, `${i + 1}\n${name || ''}`, this.bar);
      el.style.whiteSpace = 'pre'; el.dataset.button = `slot${i + 1}`; this.hold(el, `slot${i + 1}`);
      el.style.background = i === active ? 'rgba(125,74,40,0.9)' : 'rgba(36,21,15,0.55)';
    });
  }
}

export const touch = new Touch();
