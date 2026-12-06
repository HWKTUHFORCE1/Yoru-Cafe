import { Save } from '../core/SaveManager.js';
let LEN = 150 + Math.random() * 90;
export function tickSeason(s) {
  const D = Save.data; D.seasonT += s;
  if (D.seasonT > LEN) { D.seasonT = 0; LEN = 150 + Math.random() * 90; return D.season === 'spring' ? 'winter' : 'spring'; }
  return null;
}
