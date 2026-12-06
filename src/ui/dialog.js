// Pop-ups that work with a keyboard, a mouse, a finger or a controller.
// (Electron does not support window.prompt(), and a controller cannot answer window.alert().)
import { input, virtual } from '../core/Input.js';
import { readPad, holdPadUntilRelease, BUTTON } from '../core/Pad.js';

const CHARS = ['ABCDEFGHIJ', 'KLMNOPQRST', 'UVWXYZ0123', '456789-_!?'];
const style = (el, s) => Object.assign(el.style, s);

// options.choices: [[text, value]] shows a list instead of a text box.
// options.quick: ready-made lines that fill the text box. options.message: only an OK button.
function open(label, value, options) {
  return new Promise((resolve) => {
    const back = document.createElement('div'), card = document.createElement('form'), text = document.createElement('div'), row = document.createElement('div');
    back.className = 'yoru-dialog';
    style(back, { position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: '10001', touchAction: 'manipulation' });
    style(card, { width: 'min(460px, 92vw)', maxHeight: '94vh', overflowY: 'auto', boxSizing: 'border-box', padding: '16px', background: '#3a2416', border: '3px solid #d9b98a', borderRadius: '6px', color: '#fff4c8', font: '14px monospace' });
    style(text, { whiteSpace: 'pre-wrap', marginBottom: '10px' }); text.textContent = label; card.appendChild(text);
    style(row, { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' });

    const rows = []; // rows of buttons, for moving around with a controller
    let focus = [0, 0], frame = 0;
    const button = (parent, name, fn, extra = {}) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
      style(b, { padding: '8px 12px', minHeight: '36px', background: '#7d4a28', color: '#fff4c8', border: '2px solid #d9b98a', borderRadius: '4px', font: '13px monospace', cursor: 'pointer', ...extra });
      b.onclick = fn; parent.appendChild(b); return b;
    };
    const lineOf = (extra = {}) => { const d = document.createElement('div'); style(d, { display: 'flex', gap: '4px', marginTop: '4px', ...extra }); card.appendChild(d); return d; };

    let field = null;
    const done = (result) => {
      cancelAnimationFrame(frame); back.remove(); input.dialogOpen = false; virtual.clear(); holdPadUntilRelease(); resolve(result);
    };
    const padDriven = input.device === 'pad';

    if (options.choices) {
      options.choices.forEach(([name, result]) => rows.push([button(lineOf(), name, () => done(result), { flex: '1', textAlign: 'left' })]));
    } else if (!options.message) {
      field = document.createElement('input'); field.value = value; field.maxLength = options.maxLength || 40;
      style(field, { boxSizing: 'border-box', width: '100%', padding: '9px', background: '#24150f', color: '#fff4c8', border: '2px solid #7d4a28', font: '16px monospace' });
      card.appendChild(field);
      (options.quick || []).reduce((out, q, i) => { if (i % 2 === 0) out.push([]); out[out.length - 1].push(q); return out; }, [])
        .forEach((pair) => { const line = lineOf(); rows.push(pair.map((q) => button(line, q, () => { field.value = q; }, { flex: '1' }))); });
      if (padDriven) { // an on-screen keyboard; touch screens bring up their own
        let lower = false;
        const keys = [];
        CHARS.forEach((chars) => {
          const line = lineOf();
          rows.push([...chars].map((ch) => { const b = button(line, ch, () => { if (field.value.length < field.maxLength) field.value += lower ? ch.toLowerCase() : ch; }, { flex: '1', padding: '6px 0' }); keys.push([b, ch]); return b; }));
        });
        const line = lineOf();
        rows.push([
          button(line, 'abc / ABC', () => { lower = !lower; keys.forEach(([b, ch]) => { b.textContent = lower ? ch.toLowerCase() : ch; }); }, { flex: '1' }),
          button(line, 'Space', () => { if (field.value.length < field.maxLength) field.value += ' '; }, { flex: '1' }),
          button(line, 'Delete (X)', () => { field.value = field.value.slice(0, -1); }, { flex: '1' })
        ]);
      }
    }
    card.appendChild(row);
    const footer = [];
    const cancel = options.message ? null : button(row, 'Cancel', () => done(null)); if (cancel) footer.push(cancel);
    const ok = options.choices ? null : button(row, 'OK', () => done(field ? field.value : true)); if (ok) footer.push(ok);
    rows.push(footer);
    card.onsubmit = (e) => { e.preventDefault(); done(field ? field.value : true); };
    // stop Phaser's key capture from swallowing what is typed
    ['keydown', 'keyup', 'keypress'].forEach((type) => back.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== 'keydown') return;
      if (e.key === 'Escape') done(null);
      if (e.key === 'Enter' && field && e.target === field) { e.preventDefault(); done(field.value); }
    }));
    back.appendChild(card); document.body.appendChild(back);
    input.dialogOpen = true; virtual.clear();

    /* controller: D-pad or left stick moves, A presses, B cancels, X deletes, Start accepts */
    const paint = () => rows.forEach((r, y) => r.forEach((b, x) => { b.style.outline = input.device === 'pad' && y === focus[0] && x === focus[1] ? '3px solid #ffd98a' : 'none'; }));
    if (ok && padDriven && !field) focus = [rows.length - 1, footer.indexOf(ok)];
    let was = null, repeatAt = 0;
    const poll = (now) => {
      frame = requestAnimationFrame(poll);
      const p = readPad(); if (!p) return;
      const cur = {
        up: p.b[BUTTON.UP] || p.ly < -0.5, down: p.b[BUTTON.DOWN] || p.ly > 0.5, left: p.b[BUTTON.LEFT] || p.lx < -0.5, right: p.b[BUTTON.RIGHT] || p.lx > 0.5,
        a: p.b[BUTTON.A], b: p.b[BUTTON.B], x: p.b[BUTTON.X], start: p.b[BUTTON.START]
      };
      if (!was) { was = cur; paint(); return; } // whatever was held when this opened does not count
      const tap = (n) => cur[n] && !was[n];
      const moving = ['up', 'down', 'left', 'right'].find((n) => cur[n]);
      if (moving && (tap(moving) || now > repeatAt)) {
        repeatAt = now + (tap(moving) ? 380 : 120);
        let [y, x] = focus;
        if (moving === 'up' || moving === 'down') {
          const at = (x + 0.5) / rows[y].length; y = (y + (moving === 'up' ? rows.length - 1 : 1)) % rows.length; x = Math.min(rows[y].length - 1, Math.floor(at * rows[y].length));
        } else x = (x + (moving === 'left' ? rows[y].length - 1 : 1)) % rows[y].length;
        focus = [y, x]; rows[y][x].scrollIntoView({ block: 'nearest' });
      }
      const was0 = was; was = cur; paint();
      if (cur.a && !was0.a) rows[focus[0]][focus[1]].click();
      else if (cur.b && !was0.b) done(null);
      else if (cur.x && !was0.x && field) field.value = field.value.slice(0, -1);
      else if (cur.start && !was0.start && ok) ok.click();
    };
    frame = requestAnimationFrame(poll); paint();
    if (field && !padDriven) { field.focus(); field.select(); }
  });
}

export const ask = (label, value = '', options = {}) => open(label, value, options);
export const choose = (label, choices) => open(label, '', { choices });
export const notify = (label) => open(label, '', { message: true });
