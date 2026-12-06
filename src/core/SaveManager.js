const KEY = 'yoru-cafe-save-v2';
const defaults = () => ({
  money: 3000, day: 1, served: 0, rep: 0, season: 'spring', seasonT: 0, nightT: 0, earned: 0, spent: 0, started: false,
  stock: { beans: 10, milk: 10, matcha: 6, tea: 10, sugar: 20, syrup: 6, flour: 12, butter: 8, eggs: 12, cups: 30, packaging: 20, pearls: 8, petfood: 3, treats: 2, yuzu: 0, hojicha: 0, sakura: 0, anko: 0, sesame: 0, mango: 0 },
  display: {}, displayQ: {}, boxes: [], pending: [],
  pets: [{ kind: 'cat', name: 'Mochi', hunger: 0.2 }], bowl: 0, unlocked: [], arrive: 'cafe',
  audio: { lofi: { vol: 0.6, mute: false, play: true, src: 'auto' }, amb: { vol: 0.5, mute: false } },
  upgrades: [], furniture: null
});

export const Save = {
  data: defaults(),
  hasSave() { try { return !!JSON.parse(localStorage.getItem(KEY) || 'null')?.started; } catch (e) { return false; } },
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const j = JSON.parse(raw), d = defaults();
        this.data = { ...d, ...j, stock: { ...d.stock, ...j.stock }, audio: { lofi: { ...d.audio.lofi, ...(j.audio?.lofi) }, amb: { ...d.audio.amb, ...(j.audio?.amb) } } };
        if (!this.data.pets || !this.data.pets.length) this.data.pets = d.pets;
      }
    } catch (e) { /* ignore */ }
    return this.data;
  },
  reset() { this.data = defaults(); this.write(); },
  // While you visit someone's room, `data` is their café. Your own save stays as it was
  // (only your sound settings are carried over) and comes back when you leave.
  guest: false,
  beginGuest() { this.write(); this.guest = true; },
  endGuest() { if (!this.guest) return; this.guest = false; this.data = defaults(); this.load(); },
  write() {
    try {
      let out = this.data;
      if (this.guest) { const own = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!own) return; out = { ...own, audio: this.data.audio }; }
      localStorage.setItem(KEY, JSON.stringify(out));
    } catch (e) { /* ignore */ }
  },
  set(k, v) { this.data[k] = v; this.write(); }
};
