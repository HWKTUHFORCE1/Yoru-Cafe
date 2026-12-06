export const SUPPLIES = [
  { id: 'beans', name: 'Coffee beans', jp: 'コーヒー豆', pack: 20, price: 900 },
  { id: 'milk', name: 'Milk', jp: '牛乳', pack: 20, price: 500 },
  { id: 'matcha', name: 'Matcha powder', jp: '抹茶', pack: 15, price: 1000 },
  { id: 'tea', name: 'Tea leaves', jp: 'お茶', pack: 20, price: 600 },
  { id: 'sugar', name: 'Sugar', jp: '砂糖', pack: 30, price: 300 },
  { id: 'syrup', name: 'Syrups', jp: 'シロップ', pack: 20, price: 600 },
  { id: 'pearls', name: 'Tapioca pearls', jp: 'タピオカ', pack: 20, price: 700 },
  { id: 'flour', name: 'Flour', jp: '小麦粉', pack: 20, price: 500 },
  { id: 'butter', name: 'Butter', jp: 'バター', pack: 15, price: 700 },
  { id: 'eggs', name: 'Eggs', jp: '卵', pack: 24, price: 500 },
  { id: 'cups', name: 'Cups', jp: 'カップ', pack: 50, price: 600 },
  { id: 'packaging', name: 'Packaging', jp: '包装', pack: 50, price: 500 }
];
export const SPECIALS = [
  { id: 'petfood', name: 'Pet food', jp: 'ペットフード' }, { id: 'treats', name: 'Pet treats', jp: 'おやつ' },
  { id: 'yuzu', name: 'Yuzu', jp: '柚子' }, { id: 'hojicha', name: 'Hojicha leaves', jp: 'ほうじ茶' },
  { id: 'sakura', name: 'Sakura petals', jp: '桜' }, { id: 'anko', name: 'Red bean paste', jp: 'あんこ' },
  { id: 'sesame', name: 'Black sesame', jp: '黒ごま' }, { id: 'mango', name: 'Mango', jp: 'マンゴー' }
];
export const SUPPLY = Object.fromEntries([...SUPPLIES, ...SPECIALS].map((s) => [s.id, s]));
