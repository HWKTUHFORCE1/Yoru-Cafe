import { SUPPLIES } from './supplies.js';

const quick = SUPPLIES.map((s) => ({ name: `${s.name} x${s.pack}`, desc: 'Packed by the General Store and shipped to your café. Pick up the delivery box and unpack it in STORAGE.', price: s.price, give: { [s.id]: s.pack }, delivery: true }));

export const SHOPS = {
  pet: { title: 'Pet Shop', jp: 'ペットショップ', items: [
    { name: 'Shiba Inu "Taro"', desc: 'A cheerful little dog who will live in your cafe. Happy pets mean bigger tips.', price: 4500, pet: { kind: 'dog', name: 'Taro' } },
    { name: 'Rabbit "Momo"', desc: 'A soft, sleepy rabbit. Loves a full food bowl.', price: 2800, pet: { kind: 'rabbit', name: 'Momo' } },
    { name: 'Pet food x10', desc: 'Fill the pet bowl in your cafe lounge. Hungry pets get sad!', price: 400, give: { petfood: 10 } },
    { name: 'Pet treats x5', desc: 'Hand a treat to a pet to cheer it up right away.', price: 200, give: { treats: 5 } }
  ] },
  general: { title: 'General Store', jp: '雑貨屋', items: quick },
  farm: { title: 'Farm Stand', jp: '農家', items: [
    { name: 'Fresh eggs x24', desc: 'Cheaper than the delivery service.', price: 420, give: { eggs: 24 } },
    { name: 'Fresh milk x20', desc: 'Straight from the farm next door.', price: 420, give: { milk: 20 } },
    { name: 'Farm butter x15', desc: 'Rich and creamy.', price: 600, give: { butter: 15 } },
    { name: 'Flour x20', desc: 'Stone-ground local flour.', price: 430, give: { flour: 20 } }
  ] },
  dept: { title: 'Department Store', jp: 'デパート', items: [
    { name: 'Yuzu x10', desc: 'Special ingredient for Yuzu Honey Tea.', price: 900, give: { yuzu: 10 } },
    { name: 'Hojicha leaves x10', desc: 'Special ingredient for Hojicha Latte.', price: 900, give: { hojicha: 10 } },
    { name: 'Sakura petals x10', desc: 'Special ingredient for Sakura Latte.', price: 1100, give: { sakura: 10 } },
    { name: 'Red bean paste x10', desc: 'Special ingredient for Daifuku and Taiyaki.', price: 900, give: { anko: 10 } },
    { name: 'Black sesame x10', desc: 'Nutty city ingredient for sesame drinks and cookies.', price: 1000, give: { sesame: 10 } },
    { name: 'Mango x10', desc: 'Fresh imported fruit for seasonal drinks and tarts.', price: 1200, give: { mango: 10 } },
    { name: 'Recipe: Sakura Latte', desc: 'Unlocks Sakura Latte at the espresso bar.', price: 3000, unlock: 'sakura' },
    { name: 'Recipe: Hojicha Latte', desc: 'Unlocks Hojicha Latte at the espresso bar.', price: 2500, unlock: 'hojicha' },
    { name: 'Recipe: Yuzu Honey Tea', desc: 'Unlocks Yuzu Honey Tea at the espresso bar.', price: 2500, unlock: 'yuzu' },
    { name: 'Recipe: Strawberry Daifuku', desc: 'Unlocks Daifuku at the prep table.', price: 3500, unlock: 'daifuku' },
    { name: 'Recipe: Taiyaki', desc: 'Unlocks Taiyaki at the prep table.', price: 3000, unlock: 'taiyaki' },
    { name: 'Recipe: Black Sesame', desc: 'Unlocks Black Sesame Latte and Cookies.', price: 4200, unlock: 'sesame' },
    { name: 'Recipe: Mango Specials', desc: 'Unlocks Mango Green Tea and Mango Tart.', price: 4500, unlock: 'mango' },
    { name: 'Recipe: Sakura Mochi', desc: 'Unlocks Sakura Mochi at the prep table.', price: 3200, unlock: 'sakura' },
    { name: 'Recipe: Yuzu Tea Cake', desc: 'Unlocks Yuzu Tea Cake at the prep table.', price: 3500, unlock: 'yuzu' }
  ] },
  equip: { title: 'Equipment Shop', jp: '機械屋', items: [
    { name: 'Pro Grinder', desc: 'Grinding, mixing and whisking fill up faster.', price: 6000, up: 'grinder' },
    { name: 'Pro Espresso Machine', desc: 'Timing minigames get a much wider green zone.', price: 8000, up: 'pro_machine' },
    { name: 'Convection Oven', desc: 'Pastries bake 35% faster.', price: 7000, up: 'oven_plus' },
    { name: 'Lantern Sign', desc: 'A glowing sign outside. Customers tip 15% more.', price: 3000, up: 'sign' },
    { name: 'Comfy Cushions', desc: 'Customers wait 30 seconds longer.', price: 2500, up: 'cushions' }
  ] },
  boutique: { title: 'Pet Boutique', jp: 'ペットブティック', items: [
    { name: 'Tanuki "Pon"', desc: 'A rare, round, very polite tanuki.', price: 9000, pet: { kind: 'tanuki', name: 'Pon' } },
    { name: 'Pet treats x10', desc: 'Hand a treat to a pet to cheer it up.', price: 350, give: { treats: 10 } },
    { name: 'Pet food x25', desc: 'A big bag for the bowl.', price: 900, give: { petfood: 25 } }
  ] }
};
