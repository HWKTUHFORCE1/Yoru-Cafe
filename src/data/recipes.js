import { Save } from '../core/SaveManager.js';

export const STEP_DEFS = {
  grind: { type: 'mash', label: 'Grind the beans', color: 0x4a2c1c },
  brew: { type: 'timing', label: 'Brew espresso', color: 0x2b1810 },
  steam: { type: 'hold', label: 'Steam the milk', color: 0xd9c9a0 },
  whisk: { type: 'mash', label: 'Whisk the matcha', color: 0x78a050 },
  ice: { type: 'mash', label: 'Add ice and stir', color: 0x9ac4d0 },
  tea: { type: 'timing', label: 'Steep the tea', color: 0xb07a3c },
  pearls: { type: 'hold', label: 'Cook tapioca pearls', color: 0x1a0f0a },
  shake: { type: 'mash', label: 'Shake it up!', color: 0xc8a070 },
  pour: { type: 'timing', label: 'Pour and assemble', color: 0xc09060 },
  mix: { type: 'mash', label: 'Mix the batter', color: 0xe8d3a2 },
  shape: { type: 'timing', label: 'Shape the dough', color: 0xe8d3a2 },
  decorate: { type: 'hold', label: 'Add the finishing touch', color: 0xf4a7c0 }
};

export const SIZES = [{ n: 'Small', m: 0.85 }, { n: 'Medium', m: 1 }, { n: 'Large', m: 1.25 }];
export const MILKS = [{ n: 'Whole milk', x: 0 }, { n: 'Oat milk', x: 40 }, { n: 'No milk', x: 0, none: true }];
export const SYRUPS = [{ n: 'No syrup', x: 0 }, { n: 'Vanilla', x: 50 }, { n: 'Caramel', x: 50 }, { n: 'Hazelnut', x: 50 }];

export const DRINKS = [
  { id: 'espresso', name: 'Espresso', price: 280, uses: { beans: 1, cups: 1 }, steps: ['grind', 'brew'], color: '#4a2c1c' },
  { id: 'americano', name: 'Americano', price: 320, uses: { beans: 1, cups: 1 }, steps: ['grind', 'brew', 'pour'], color: '#5a3a24' },
  { id: 'latte', name: 'Latte', price: 420, uses: { beans: 1, milk: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#b8895a', milky: true },
  { id: 'cappuccino', name: 'Cappuccino', price: 420, uses: { beans: 1, milk: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#a8784a', milky: true },
  { id: 'mocha', name: 'Mocha', price: 480, uses: { beans: 1, milk: 1, syrup: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#6a4030', milky: true },
  { id: 'matcha', name: 'Matcha Latte', price: 480, uses: { matcha: 1, milk: 1, cups: 1 }, steps: ['whisk', 'steam', 'pour'], color: '#8ab060', milky: true },
  { id: 'iced', name: 'Iced Coffee', price: 380, uses: { beans: 1, cups: 1, sugar: 1 }, steps: ['grind', 'brew', 'ice', 'pour'], color: '#6a4a34' },
  { id: 'jiced', name: 'Japanese Iced Coffee', price: 450, uses: { beans: 1, cups: 1 }, steps: ['grind', 'brew', 'ice', 'pour'], color: '#7a5238' },
  { id: 'sakuralatte', name: 'Sakura Latte', price: 620, unlock: 'sakura', uses: { beans: 1, milk: 1, sakura: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#e8a0b8', milky: true },
  { id: 'hojicha', name: 'Hojicha Latte', price: 540, unlock: 'hojicha', uses: { hojicha: 1, milk: 1, cups: 1 }, steps: ['tea', 'steam', 'pour'], color: '#9a6a40', milky: true },
  { id: 'yuzutea', name: 'Yuzu Honey Tea', price: 500, unlock: 'yuzu', uses: { yuzu: 1, tea: 1, sugar: 1, cups: 1 }, steps: ['tea', 'pour'], color: '#e8c050' },
  { id: 'flatwhite', name: 'Flat White', price: 460, uses: { beans: 2, milk: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#bd936a', milky: true },
  { id: 'vanillacoldbrew', name: 'Vanilla Cold Brew', price: 520, uses: { beans: 1, syrup: 1, cups: 1, sugar: 1 }, steps: ['grind', 'brew', 'ice', 'pour'], color: '#9a704e' },
  { id: 'blacksesame', name: 'Black Sesame Latte', price: 650, unlock: 'sesame', uses: { beans: 1, milk: 1, sesame: 1, cups: 1 }, steps: ['grind', 'brew', 'steam', 'pour'], color: '#77717b', milky: true },
  { id: 'mangotea', name: 'Mango Green Tea', price: 590, unlock: 'mango', uses: { tea: 1, mango: 1, sugar: 1, cups: 1 }, steps: ['tea', 'ice', 'pour'], color: '#e6b64d' }
];
export const BOBAS = [
  { id: 'boba', name: 'Brown Sugar Boba Tea', short: 'Brown Sugar Boba', price: 520, uses: { tea: 1, milk: 1, syrup: 1, pearls: 1, cups: 1 }, steps: ['tea', 'pearls', 'shake', 'pour'], color: '#a8703c', milky: true },
  { id: 'bobamilk', name: 'Classic Milk Tea Boba', short: 'Milk Tea Boba', price: 480, uses: { tea: 1, milk: 1, sugar: 1, pearls: 1, cups: 1 }, steps: ['tea', 'pearls', 'shake', 'pour'], color: '#c8a070', milky: true },
  { id: 'bobamatcha', name: 'Matcha Boba Latte', short: 'Matcha Boba', price: 560, uses: { matcha: 1, milk: 1, pearls: 1, cups: 1 }, steps: ['whisk', 'pearls', 'shake', 'pour'], color: '#8ab060', milky: true }
];
export const PASTRIES = [
  { id: 'croissant', name: 'Croissant', price: 350, uses: { flour: 2, butter: 1, eggs: 1 }, steps: ['mix', 'shape'], bake: 20, batch: 4, color: '#e0a24c' },
  { id: 'matchacookie', name: 'Matcha Cookie', price: 300, uses: { flour: 1, matcha: 1, butter: 1, sugar: 1, eggs: 1 }, steps: ['mix', 'shape'], bake: 16, batch: 4, color: '#8ab060' },
  { id: 'shortcake', name: 'Strawberry Shortcake', price: 550, uses: { flour: 1, eggs: 2, sugar: 1, milk: 1, butter: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 24, batch: 4, color: '#f4a7c0' },
  { id: 'melonpan', name: 'Melon Pan', price: 320, uses: { flour: 2, sugar: 1, butter: 1, eggs: 1 }, steps: ['mix', 'shape'], bake: 22, batch: 4, color: '#e8c36a' },
  { id: 'dorayaki', name: 'Dorayaki', price: 340, uses: { flour: 1, eggs: 2, sugar: 1 }, steps: ['mix', 'decorate'], bake: 14, batch: 4, color: '#a86a2c' },
  { id: 'cheesecake', name: 'Cheesecake', price: 520, uses: { flour: 1, eggs: 2, butter: 1, milk: 2, sugar: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 26, batch: 4, color: '#f0dca0' },
  { id: 'daifuku', name: 'Strawberry Daifuku', price: 480, unlock: 'daifuku', uses: { anko: 1, flour: 1, sugar: 1 }, steps: ['mix', 'shape'], bake: 12, batch: 4, color: '#f4c0d0' },
  { id: 'taiyaki', name: 'Taiyaki', price: 420, unlock: 'taiyaki', uses: { anko: 1, flour: 1, eggs: 1 }, steps: ['mix', 'decorate'], bake: 16, batch: 4, color: '#d8a050' },
  { id: 'sesamecookie', name: 'Black Sesame Cookies', price: 430, unlock: 'sesame', uses: { flour: 1, butter: 1, sugar: 1, sesame: 1, eggs: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 18, batch: 5, color: '#8a8490' },
  { id: 'mangotart', name: 'Mango Tart', price: 620, unlock: 'mango', uses: { flour: 1, butter: 1, eggs: 1, mango: 1, sugar: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 22, batch: 4, color: '#edbd62' },
  { id: 'sakuramochi', name: 'Sakura Mochi', price: 560, unlock: 'sakura', uses: { flour: 1, sakura: 1, anko: 1, sugar: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 12, batch: 4, color: '#e9a9bd' },
  { id: 'yuzucake', name: 'Yuzu Tea Cake', price: 590, unlock: 'yuzu', uses: { flour: 1, butter: 1, eggs: 1, yuzu: 1, sugar: 1 }, steps: ['mix', 'shape', 'decorate'], bake: 21, batch: 4, color: '#e9cf70' }
];
export const ALL_DRINKS = [...DRINKS, ...BOBAS];
export const DRINK_BY_ID = Object.fromEntries(ALL_DRINKS.map((d) => [d.id, d]));
export const PASTRY_BY_ID = Object.fromEntries(PASTRIES.map((d) => [d.id, d]));
export const isUnlocked = (r) => !r.unlock || Save.data.unlocked.includes(r.unlock);
