'use strict';
/* ===================== ÇİFTLİK DİYARI - OYUN VERİLERİ ===================== */
const ITEMS = {};
function defItem(key, o) { ITEMS[key] = Object.assign({ key, hue: 0, store: 'barn', xp: 1, value: 1, lvl: 1 }, o); }

const RES = 'assets/shared-models/resources/', UI_PATH = 'assets/shared-models/ui/', SLC = 'assets/sliced/';

/* ---------- EKİNLER (Silo) ---------- */
const CROPS = {
  wheat:      { name: 'Buğday',       icon: '🌾', lvl: 1,  time: 30,   value: 2,  xp: 1 },
  corn:       { name: 'Mısır',        icon: '🌽', lvl: 2,  time: 90,   value: 4,  xp: 1 },
  carrot:     { name: 'Havuç',        icon: '🥕', lvl: 4,  time: 150,  value: 5,  xp: 2 },
  soybean:    { name: 'Soya',         icon: '🥜', lvl: 5,  time: 240,  value: 6,  xp: 2 },
  sugarcane:  { name: 'Şeker Kamışı', icon: '🎋', lvl: 7,  time: 360,  value: 8,  xp: 3 },
  watermelon: { name: 'Karpuz',       icon: '🍉', img: RES + 'icon_019.png', lvl: 8,  time: 420,  value: 11, xp: 3 },
  pineapple:  { name: 'Ananas',       icon: '🍍', img: RES + 'icon_027.png', lvl: 9,  time: 480,  value: 12, xp: 4 },
  cotton:     { name: 'Pamuk',        icon: '☁️', lvl: 10, time: 540,  value: 10, xp: 3 },
  tomato:     { name: 'Domates',      icon: '🍅', lvl: 12, time: 480,  value: 10, xp: 3 },
  strawberry: { name: 'Çilek',        icon: '🍓', lvl: 14, time: 720,  value: 13, xp: 4 },
  potato:     { name: 'Patates',      icon: '🥔', lvl: 16, time: 900,  value: 13, xp: 4 },
  pumpkin:    { name: 'Balkabağı',    icon: '🎃', lvl: 18, time: 1200, value: 18, xp: 5 },
  chili:      { name: 'Acı Biber',    icon: '🌶️', lvl: 20, time: 1500, value: 20, xp: 6 },
  eggplant:   { name: 'Patlıcan',     icon: '🍆', lvl: 22, time: 1800, value: 22, xp: 6 },
  sunflower:  { name: 'Ayçiçeği',     icon: '🌻', lvl: 25, time: 2400, value: 26, xp: 7 },
};
for (const k in CROPS) defItem(k, Object.assign({}, CROPS[k], { cat: 'crop', store: 'silo' }));

/* ---------- AĞAÇLAR & KOVAN ---------- */
const TREES = {
  apple:   { name: 'Elma Ağacı',    icon: '🌳', fruit: 'apple',  lvl: 8,  time: 900,  cost: 150, harvests: 5, yield: 2 },
  cherry:  { name: 'Vişne Ağacı',   icon: '🌳', fruit: 'cherry', lvl: 13, time: 1200, cost: 280, harvests: 5, yield: 2 },
  lemon:   { name: 'Limon Ağacı',   icon: '🌳', fruit: 'lemon',  lvl: 17, time: 1500, cost: 420, harvests: 5, yield: 2 },
  beehive: { name: 'Arı Kovanı',    icon: '🐝', fruit: 'honey',  lvl: 19, time: 1200, cost: 600, harvests: 0, yield: 1 },
  peach:   { name: 'Şeftali Ağacı', icon: '🌳', fruit: 'peach',  lvl: 21, time: 1800, cost: 600, harvests: 5, yield: 2 },
  grape:   { name: 'Üzüm Asması',   icon: '🌿', fruit: 'grape',  lvl: 24, time: 2100, cost: 800, harvests: 6, yield: 2 },
};
const FRUITS = {
  apple:  { name: 'Elma',   icon: '🍎', value: 12, xp: 3 },
  cherry: { name: 'Vişne',  icon: '🍒', value: 16, xp: 4 },
  lemon:  { name: 'Limon',  icon: '🍋', value: 20, xp: 5 },
  honey:  { name: 'Bal',    icon: '🍯', value: 25, xp: 6 },
  peach:  { name: 'Şeftali',icon: '🍑', value: 24, xp: 6 },
  grape:  { name: 'Üzüm',   icon: '🍇', value: 28, xp: 7 },
};
for (const t in TREES) { const f = TREES[t].fruit; defItem(f, Object.assign({}, FRUITS[f], { cat: 'fruit', lvl: TREES[t].lvl, src: t })); }

/* ---------- HAYVANLAR ---------- */
const ANIMALS = {
  chicken: { name: 'Tavuk', icon: '🐔', img: SLC + 'chicken.png', feed: 'chicken_feed', product: 'egg',       time: 120, lvl: 1,  cost: 20 },
  cow:     { name: 'İnek',  icon: '🐄', img: SLC + 'cow.png',     feed: 'cow_feed',     product: 'milk',      time: 300, lvl: 6,  cost: 80 },
  pig:     { name: 'Domuz', icon: '🐷', img: SLC + 'pig.png',     feed: 'pig_feed',     product: 'bacon',     time: 420, lvl: 10, cost: 160 },
  sheep:   { name: 'Koyun', icon: '🐑',                           feed: 'sheep_feed',   product: 'wool',      time: 600, lvl: 15, cost: 250 },
  goat:    { name: 'Keçi',  icon: '🐐',                           feed: 'goat_feed',    product: 'goat_milk', time: 720, lvl: 23, cost: 500 },
};
const PENS = {
  coop:      { name: 'Kümes',       animal: 'chicken', cap: 6, lvl: 1,  cost: 60 },
  cowshed:   { name: 'İnek Ahırı',  animal: 'cow',     cap: 5, lvl: 6,  cost: 220 },
  pigpen:    { name: 'Domuz Ağılı', animal: 'pig',     cap: 5, lvl: 10, cost: 380 },
  sheepfold: { name: 'Koyun Ağılı', animal: 'sheep',   cap: 5, lvl: 15, cost: 600 },
  goatpen:   { name: 'Keçi Ağılı',  animal: 'goat',    cap: 5, lvl: 23, cost: 1000 },
};
const APRODUCTS = { egg: ['Yumurta', '🥚'], milk: ['Süt', '🥛'], bacon: ['Pastırma', '🥓'], wool: ['Yün', '🧶'], goat_milk: ['Keçi Sütü', '🍼'] };
for (const a in ANIMALS) { const p = ANIMALS[a].product; defItem(p, { name: APRODUCTS[p][0], icon: APRODUCTS[p][1], cat: 'animal', lvl: ANIMALS[a].lvl, src: a, value: 0, xp: 0 }); }

/* ---------- BALIKLAR ---------- */
const FISH = {
  hamsi:   { name: 'Hamsi',   icon: '🐟', value: 8,  xp: 2 },
  levrek:  { name: 'Levrek',  icon: '🐠', value: 14, xp: 3 },
  karides: { name: 'Karides', icon: '🦐', value: 18, xp: 4 },
  yengec:  { name: 'Yengeç',  icon: '🦀', value: 26, xp: 6 },
  istakoz: { name: 'Istakoz', icon: '🦞', value: 45, xp: 10 },
};
for (const k in FISH) defItem(k, Object.assign({}, FISH[k], { cat: 'fish', lvl: 9 }));

/* ---------- ALETLER ---------- */
const TOOLS = {
  bolt:     { name: 'Cıvata',   icon: '🔩', group: 'barn' },
  plank:    { name: 'Tahta',    icon: '🪵', img: RES + 'icon_128.png', group: 'barn' },
  tape:     { name: 'Bant',     icon: '🩹', group: 'barn' },
  nail:     { name: 'Çivi',     icon: '📌', group: 'silo' },
  screw:    { name: 'Vida',     icon: '🔧', group: 'silo' },
  panel:    { name: 'Panel',    icon: '🧱', group: 'silo' },
  deed:     { name: 'Tapu',     icon: '📜', group: 'land' },
  mallet:   { name: 'Tokmak',   icon: '🔨', group: 'land' },
  stake:    { name: 'Kazık',    icon: '📍', group: 'land' },
  axe:      { name: 'Balta',    icon: '🪓', img: RES + 'icon_158.png', group: 'clear' },
  pickaxe:  { name: 'Kazma',    icon: '⛏️', img: RES + 'icon_157.png', group: 'clear' },
  dynamite: { name: 'Dinamit',  icon: '🧨', group: 'mine' },
  shovel:   { name: 'Kürek',    icon: '🪏', group: 'mine' },
  lure:     { name: 'Solucan',  icon: '🐛', group: 'fish' },
};
for (const k in TOOLS) defItem(k, Object.assign({}, TOOLS[k], { cat: 'tool', value: k === 'lure' ? 4 : 30, xp: 0 }));

/* ---------- CEVHERLER (Maden) ---------- */
const ORES = {
  coal:      { name: 'Kömür',         icon: '⚫', img: RES + 'icon_3190.png', value: 10, xp: 3, lvl: 11 },
  iron_ore:  { name: 'Demir Cevheri', icon: '🪨', img: RES + 'icon_126.png',  value: 14, xp: 4, lvl: 11 },
  silver_ore:{ name: 'Gümüş Cevheri', icon: '🥈', img: RES + 'icon_126.png',  value: 18, xp: 5, lvl: 11, hue: 190 },
  gold_ore:  { name: 'Altın Cevheri', icon: '🥇', img: RES + 'icon_126.png',  value: 25, xp: 6, lvl: 11, hue: 35 },
  plat_ore:  { name: 'Platin Cevheri',icon: '💠', img: RES + 'icon_3190.png', value: 38, xp: 9, lvl: 14, hue: 180 },
};
for (const k in ORES) defItem(k, Object.assign({}, ORES[k], { cat: 'ore' }));

/* ---------- ÜRETİM BİNALARI ---------- */
const BUILDINGS = {
  feedmill:  { name: 'Yem Fabrikası',          short: 'Yem',      icon: '🥣', color: '#8e6e53', lvl: 1,  cost: 100 },
  bakery:    { name: 'Fırın',                  short: 'Fırın',    icon: '🍞', color: '#d35400', lvl: 2,  cost: 80 },
  dairy:     { name: 'Mandıra',                short: 'Mandıra',  icon: '🧀', color: '#2e86de', lvl: 6,  cost: 220 },
  sugarmill: { name: 'Şeker Fabrikası',        short: 'Şeker',    icon: '🍬', color: '#a569bd', lvl: 7,  cost: 280 },
  popcorn:   { name: 'Patlamış Mısır Makinesi',short: 'Mısırcı',  icon: '🍿', color: '#e74c3c', lvl: 8,  cost: 320 },
  grill:     { name: 'Izgara',                 short: 'Izgara',   icon: '🍳', color: '#34495e', lvl: 10, cost: 420 },
  smelter:   { name: 'İzabe Fırını',           short: 'İzabe',    icon: '🔥', color: '#7f8c8d', lvl: 11, cost: 500 },
  pieoven:   { name: 'Turta Fırını',           short: 'Turta',    icon: '🥧', color: '#a0522d', lvl: 14, cost: 600 },
  loom:      { name: 'Dokuma Tezgahı',         short: 'Dokuma',   icon: '🧵', color: '#8e44ad', lvl: 15, cost: 700 },
  juice:     { name: 'Meyve Sıkacağı',         short: 'Sıkacak',  icon: '🧃', color: '#f39c12', lvl: 16, cost: 800 },
  sewing:    { name: 'Dikiş Makinesi',         short: 'Dikiş',    icon: '👕', color: '#e84393', lvl: 17, cost: 900 },
  jeweler:   { name: 'Kuyumcu',                short: 'Kuyumcu',  icon: '💍', color: '#16a085', lvl: 18, cost: 1050 },
  cakeoven:  { name: 'Pasta Fırını',           short: 'Pasta',    icon: '🎂', color: '#fd79a8', lvl: 19, cost: 1100 },
  icecream:  { name: 'Dondurma Makinesi',      short: 'Dondurma', icon: '🍨', color: '#74b9ff', lvl: 21, cost: 1300 },
  jam:       { name: 'Reçel Kazanı',           short: 'Reçel',    icon: '🏺', color: '#b33939', lvl: 22, cost: 1500 },
  candle:    { name: 'Mum Atölyesi',           short: 'Mum',      icon: '🕯️', color: '#d4ac0d', lvl: 25, cost: 2000 },
};

/* [anahtar, ad, ikon, bina, girdiler, çıktı, süre(sn), seviye, seçenekler] */
const RECIPE_LIST = [
  ['chicken_feed', 'Tavuk Yemi', '🥣', 'feedmill', { wheat: 3 }, 3, 60, 1, { noOrder: 1 }],
  ['cow_feed', 'İnek Yemi', '🥣', 'feedmill', { corn: 2, soybean: 1 }, 3, 120, 6, { noOrder: 1, hue: 200 }],
  ['pig_feed', 'Domuz Yemi', '🥣', 'feedmill', { carrot: 2, soybean: 1 }, 3, 135, 10, { noOrder: 1, hue: 330 }],
  ['sheep_feed', 'Koyun Yemi', '🥣', 'feedmill', { wheat: 2, carrot: 2 }, 3, 150, 15, { noOrder: 1, hue: 100 }],
  ['goat_feed', 'Keçi Yemi', '🥣', 'feedmill', { corn: 2, carrot: 1, soybean: 2 }, 3, 180, 23, { noOrder: 1, hue: 280 }],

  ['bread', 'Ekmek', '🍞', 'bakery', { wheat: 3 }, 1, 120, 2],
  ['corn_bread', 'Mısır Ekmeği', '🥖', 'bakery', { corn: 2, egg: 2 }, 1, 180, 4],
  ['simit', 'Simit', '🥨', 'bakery', { wheat: 3, egg: 1, brown_sugar: 1 }, 1, 240, 8],
  ['cookie', 'Kurabiye', '🍪', 'bakery', { wheat: 2, egg: 2, brown_sugar: 1 }, 1, 300, 9],
  ['pizza', 'Pizza', '🍕', 'bakery', { bread: 1, cheese: 1, tomato: 2 }, 1, 600, 13],

  ['cream', 'Krema', '🍶', 'dairy', { milk: 1 }, 1, 150, 6],
  ['butter', 'Tereyağı', '🧈', 'dairy', { milk: 2 }, 1, 240, 7],
  ['cheese', 'Peynir', '🧀', 'dairy', { milk: 3 }, 1, 360, 9],
  ['goat_cheese', 'Keçi Peyniri', '🧀', 'dairy', { goat_milk: 2 }, 1, 480, 23, { hue: 40 }],

  ['brown_sugar', 'Esmer Şeker', '🍬', 'sugarmill', { sugarcane: 1 }, 1, 180, 7],
  ['white_sugar', 'Toz Şeker', '🧂', 'sugarmill', { sugarcane: 2 }, 1, 300, 12],
  ['lokum', 'Lokum', '🍡', 'sugarmill', { white_sugar: 2, lemon: 1 }, 1, 600, 18],

  ['popcorn', 'Patlamış Mısır', '🍿', 'popcorn', { corn: 2 }, 1, 180, 8],
  ['caramel_popcorn', 'Karamelli Mısır', '🍿', 'popcorn', { corn: 2, brown_sugar: 1 }, 1, 300, 10, { hue: 30 }],
  ['chili_popcorn', 'Acılı Mısır', '🍿', 'popcorn', { corn: 2, chili: 2 }, 1, 420, 20, { hue: 320 }],

  ['pancake', 'Pankek', '🥞', 'grill', { egg: 3, brown_sugar: 1 }, 1, 240, 10],
  ['bacon_eggs', 'Pastırmalı Yumurta', '🍳', 'grill', { bacon: 2, egg: 3 }, 1, 300, 10],
  ['hamsi_tava', 'Hamsi Tava', '🍤', 'grill', { hamsi: 3, corn: 1 }, 1, 300, 11],
  ['menemen', 'Menemen', '🍳', 'grill', { egg: 3, tomato: 2 }, 1, 300, 12],
  ['burger', 'Hamburger', '🍔', 'grill', { bread: 2, cheese: 1, tomato: 1 }, 1, 600, 14],
  ['fries', 'Patates Kızartması', '🍟', 'grill', { potato: 3, butter: 1 }, 1, 420, 16],
  ['levrek_izgara', 'Levrek Izgara', '🍽️', 'grill', { levrek: 2, lemon: 1 }, 1, 480, 18],
  ['karniyarik', 'Karnıyarık', '🥘', 'grill', { eggplant: 2, tomato: 2, chili: 1 }, 1, 720, 22],
  ['seafood', 'Deniz Mahsulleri', '🦪', 'grill', { karides: 2, yengec: 1, tomato: 2 }, 1, 720, 22],

  ['carrot_pie', 'Havuçlu Turta', '🥧', 'pieoven', { carrot: 3, egg: 1, wheat: 2 }, 1, 360, 14],
  ['apple_pie', 'Elmalı Turta', '🥧', 'pieoven', { apple: 3, egg: 1, wheat: 2 }, 1, 420, 15, { hue: 330 }],
  ['borek', 'Peynirli Börek', '🥟', 'pieoven', { wheat: 3, cheese: 1, egg: 1, butter: 1 }, 1, 480, 17],
  ['pumpkin_pie', 'Balkabağı Turtası', '🥧', 'pieoven', { pumpkin: 2, egg: 2, wheat: 2 }, 1, 600, 18, { hue: 30 }],

  ['fabric', 'Kumaş', '🧵', 'loom', { cotton: 3 }, 1, 300, 15],
  ['kilim', 'Kilim', '🟥', 'loom', { wool: 3, fabric: 1 }, 1, 900, 17],

  ['carrot_juice', 'Havuç Suyu', '🧃', 'juice', { carrot: 3 }, 1, 240, 16],
  ['watermelon_juice', 'Karpuz Kokteyli', '🍉', 'juice', { watermelon: 2, brown_sugar: 1 }, 1, 270, 16, { img: RES + 'icon_019.png' }],
  ['pineapple_juice', 'Ananas Suyu', '🍍', 'juice', { pineapple: 2 }, 1, 300, 16, { img: RES + 'icon_027.png' }],
  ['apple_juice', 'Elma Suyu', '🧃', 'juice', { apple: 3 }, 1, 300, 16, { hue: 60 }],
  ['tomato_juice', 'Domates Suyu', '🥤', 'juice', { tomato: 3 }, 1, 300, 17],
  ['lemonade', 'Limonata', '🍹', 'juice', { lemon: 2, brown_sugar: 1 }, 1, 360, 18],
  ['cherry_juice', 'Vişne Suyu', '🍷', 'juice', { cherry: 3 }, 1, 360, 19],
  ['grape_juice', 'Üzüm Suyu', '🧃', 'juice', { grape: 3 }, 1, 420, 24, { hue: 260 }],
  ['sunflower_oil', 'Ayçiçek Yağı', '🧴', 'juice', { sunflower: 3 }, 1, 600, 25],

  ['shirt', 'Tişört', '👕', 'sewing', { fabric: 2 }, 1, 600, 17],
  ['sweater', 'Kazak', '🧥', 'sewing', { wool: 2, fabric: 1 }, 1, 720, 18],
  ['scarf', 'Atkı', '🧣', 'sewing', { wool: 2 }, 1, 480, 19],
  ['hat', 'Şapka', '👒', 'sewing', { fabric: 1, wool: 1 }, 1, 540, 20],
  ['dress', 'Elbise', '👗', 'sewing', { fabric: 3, wool: 1 }, 1, 900, 22],

  ['cream_cake', 'Kremalı Pasta', '🍰', 'cakeoven', { cream: 1, egg: 2, wheat: 2, brown_sugar: 1 }, 1, 600, 19],
  ['strawberry_cake', 'Çilekli Pasta', '🎂', 'cakeoven', { strawberry: 3, cream: 1, egg: 2, wheat: 2 }, 1, 900, 20],
  ['cupcake', 'Ballı Kek', '🧁', 'cakeoven', { wheat: 2, egg: 2, butter: 1, honey: 1 }, 1, 720, 21],
  ['baklava', 'Baklava', '🥮', 'cakeoven', { wheat: 3, butter: 2, honey: 1, white_sugar: 1 }, 1, 1200, 22],

  ['vanilla_ice', 'Vanilyalı Dondurma', '🍨', 'icecream', { milk: 2, cream: 1, white_sugar: 1 }, 1, 480, 21],
  ['strawberry_ice', 'Çilekli Dondurma', '🍧', 'icecream', { strawberry: 2, milk: 1, white_sugar: 1 }, 1, 540, 21],
  ['cherry_ice', 'Vişneli Dondurma', '🍦', 'icecream', { cherry: 2, milk: 1, cream: 1 }, 1, 600, 22],
  ['peach_ice', 'Şeftalili Dondurma', '🍨', 'icecream', { peach: 2, milk: 1, white_sugar: 1 }, 1, 600, 23, { hue: 30 }],

  ['apple_jam', 'Elma Reçeli', '🏺', 'jam', { apple: 3, brown_sugar: 1 }, 1, 600, 22],
  ['cherry_jam', 'Vişne Reçeli', '🏺', 'jam', { cherry: 3, brown_sugar: 1 }, 1, 660, 22, { hue: 320 }],
  ['strawberry_jam', 'Çilek Reçeli', '🏺', 'jam', { strawberry: 3, brown_sugar: 1 }, 1, 660, 22, { hue: 300 }],
  ['peach_jam', 'Şeftali Reçeli', '🏺', 'jam', { peach: 3, brown_sugar: 1 }, 1, 720, 23, { hue: 20 }],
  ['pekmez', 'Üzüm Pekmezi', '🏺', 'jam', { grape: 4 }, 1, 900, 24, { hue: 240 }],

  ['candle', 'Bal Mumu', '🕯️', 'candle', { honey: 2 }, 1, 600, 25],
  ['scented_candle', 'Kokulu Mum', '🕯️', 'candle', { honey: 2, lemon: 1, sunflower: 1 }, 1, 900, 25, { hue: 90 }],

  ['iron_bar', 'Demir Külçe', '🧱', 'smelter', { iron_ore: 3, coal: 1 }, 1, 480, 11, { img: RES + 'icon_3080.png', hue: 195 }],
  ['silver_bar', 'Gümüş Külçe', '🪙', 'smelter', { silver_ore: 3 }, 1, 600, 11, { img: RES + 'icon_3080.png', hue: 170 }],
  ['gold_bar', 'Altın Külçe', '🧈', 'smelter', { gold_ore: 3 }, 1, 720, 12, { img: RES + 'icon_3080.png', hue: 15 }],
  ['plat_bar', 'Platin Külçe', '💎', 'smelter', { plat_ore: 3 }, 1, 900, 14, { img: RES + 'icon_3080.png', hue: 245 }],
  ['helmet', 'Demir Miğfer', '🪖', 'smelter', { iron_bar: 2, coal: 2 }, 1, 660, 13, { img: RES + 'icon_212.png' }],

  ['pauldron', 'İşlemeli Zırh', '🛡️', 'jeweler', { iron_bar: 2, silver_bar: 1 }, 1, 720, 18, { img: RES + 'icon_242.png' }],
  ['bracelet', 'Gümüş Bilezik', '📿', 'jeweler', { silver_bar: 2, gold_bar: 1 }, 1, 600, 18],
  ['necklace', 'Altın Kolye', '🏅', 'jeweler', { gold_bar: 2, silver_bar: 1, plat_bar: 1 }, 1, 900, 19],
  ['ring', 'Kraliyet Yüzüğü', '💍', 'jeweler', { plat_bar: 2, gold_bar: 2 }, 1, 1200, 21],
];
const RECIPES = {}, BLD_RECIPES = {};
for (const r of RECIPE_LIST) {
  const [key, name, icon, b, inp, out, time, lvl, opt = {}] = r;
  RECIPES[key] = { key, name, icon, b, in: inp, out, time, lvl };
  (BLD_RECIPES[b] = BLD_RECIPES[b] || []).push(key);
  defItem(key, { name, icon, img: opt.img || null, cat: 'product', lvl, hue: opt.hue || 0, noOrder: !!opt.noOrder, value: 0, xp: 0 });
}

/* ---------- Değer hesaplama (girdilere ve süreye göre) ---------- */
function calcValue(k, d = 0) {
  const it = ITEMS[k];
  if (it.value) return it.value;
  if (d > 12) return 5;
  if (it.cat === 'product') {
    const R = RECIPES[k]; let s = 0;
    for (const i in R.in) s += calcValue(i, d + 1) * R.in[i];
    it.value = Math.max(1, Math.ceil((s * 1.15 + R.time / 40) / R.out));
    it.xp = Math.max(1, Math.round(it.value / 3.5));
  } else if (it.cat === 'animal') {
    const A = ANIMALS[it.src];
    it.value = Math.ceil(calcValue(A.feed, d + 1) * 1.2 + A.time / 40);
    it.xp = Math.max(1, Math.round(it.value / 3));
  }
  return it.value;
}
for (const k in ITEMS) calcValue(k);

/* ---------- DEKORASYON ---------- */
const DECOR = {
  tulip:        { name: 'Lale Tarhı',            icon: '🌷', lvl: 1,  cost: 30,   beauty: 5 },
  solar_panel:  { name: 'Güneş Paneli',          icon: '☀️', lvl: 2,  cost: 90,   beauty: 25, epBonus: 10 },
  bouquet:      { name: 'Çiçek Buketi',          icon: '💐', lvl: 3,  cost: 60,   beauty: 8 },
  rain_barrel:  { name: 'Yağmur Suyu Tankı',     icon: '💧', lvl: 3,  cost: 130,  beauty: 32, epBonus: 12 },
  flag:         { name: 'Bayrak',                icon: '🚩', lvl: 4,  cost: 80,   beauty: 10 },
  bench:        { name: 'Bank',                  icon: '🪑', lvl: 5,  cost: 120,  beauty: 14 },
  wind_turbine: { name: 'Rüzgar Türbini',        icon: '🌬️', lvl: 5,  cost: 260,  beauty: 65, epBonus: 20 },
  mailbox:      { name: 'Posta Kutusu',          icon: '📮', lvl: 6,  cost: 150,  beauty: 16 },
  dog:          { name: 'Köpek',                 icon: '🐕', lvl: 7,  cost: 300,  beauty: 30 },
  lantern:      { name: 'Fener',                 icon: '🏮', lvl: 8,  cost: 200,  beauty: 20 },
  hydro_dam:    { name: 'Hidroelektrik Barajı',  icon: '🌊', lvl: 8,  cost: 480,  beauty: 110, epBonus: 35 },
  cat:          { name: 'Kedi',                  icon: '🐈', lvl: 9,  cost: 300,  beauty: 30 },
  fountain: { name: 'Süs Havuzu',     icon: '⛲', lvl: 10, cost: 500,  beauty: 50 },
  xmas:     { name: 'Süslü Çam',      icon: '🎄', lvl: 11, cost: 400,  beauty: 40 },
  tent:     { name: 'Panayır Çadırı', icon: '🎪', lvl: 12, cost: 700,  beauty: 60 },
  palm:     { name: 'Palmiye',        icon: '🌴', lvl: 13, cost: 600,  beauty: 55 },
  statue:   { name: 'Heykel',         icon: '🗿', lvl: 14, cost: 900,  beauty: 75 },
  horse:    { name: 'At',             icon: '🐎', lvl: 16, cost: 1200, beauty: 90 },
  rabbit:   { name: 'Tavşan',         icon: '🐇', lvl: 18, cost: 1000, beauty: 80 },
  rainbow:  { name: 'Gökkuşağı',      icon: '🌈', lvl: 20, cost: 2000, beauty: 150 },
  peacock:  { name: 'Tavus Kuşu',     icon: '🦚', lvl: 22, cost: 2500, beauty: 180 },
  castle:   { name: 'Şato Maketi',    icon: '🏰', lvl: 25, cost: 5000, beauty: 300 },
};

/* ---------- ENGELLER ---------- */
const OBS = {
  tree: { name: 'Yabani Ağaç', icon: '🌲', logImg: RES + 'icon_128.png', tool: 'axe',     xp: 8,  coins: 15 },
  rock: { name: 'Kaya',        icon: '🪨', img: RES + 'icon_126.png',    tool: 'pickaxe', xp: 10, coins: 20 },
  coal_rock: { name: 'Kömür Kayası', icon: '⚫', img: RES + 'icon_3190.png', tool: 'pickaxe', xp: 12, coins: 25 },
  bush: { name: 'Çalılık',     icon: '🌿', tool: null, cost: 15, xp: 3, coins: 0 },
};

/* ---------- ÖZEL YAPILAR ---------- */
const SPECIALS = {
  house:  { name: 'Çiftlik Evi', icon: '🏡' },
  orders: { name: 'Siparişler',  icon: '📋' },
  shop:   { name: 'Dükkan',      icon: '🏪' },
  market: { name: 'Pazar',       icon: '📰' },
  silo:   { name: 'Silo',        icon: '🌾', roof: '#2e86de' },
  barn:   { name: 'Ambar',       icon: '📦', roof: '#c0392b' },
  dock:   { name: 'Nehir İskelesi', icon: '🚢', lvl: 7, cost: 260 },
  pond:   { name: 'Balık Göleti',   icon: '🎣', lvl: 9, cost: 300 },
  mine:   { name: 'Maden Ocağı',    icon: '⛏️', lvl: 11, cost: 450 },
};

/* ---------- CANLI ETKİNLİKLER ---------- */
const EVENTS = [
  { k: 'sunny',   name: 'Güneşli Gün',         icon: '☀️', desc: 'Çiftlikte huzurlu ve güneşli bir gün.' },
  { k: 'bloom',   name: 'Bereketli Topraklar', icon: '🌻', desc: 'Yeni ekilen tüm ekinler 2 kat hızlı büyür!' },
  { k: 'truck2x', name: 'Kamyon Festivali',    icon: '🚚', desc: 'Sipariş panosu teslimatları 2 kat Altın verir!' },
  { k: 'vis2x',   name: 'Komşu Şenliği',       icon: '🎉', desc: 'Ziyaretçiler %50 daha fazla Altın ve 2 kat XP verir!' },
  { k: 'boat2x',  name: 'Nehir Ticareti Günü', icon: '🚢', desc: 'Gemi kasaları %50 ekstra Altın ve XP kazandırır!' },
  { k: 'fish2x',  name: 'Balık Akını',         icon: '🐟', desc: 'Gölette altın yakalama bölgesi 2 kat geniş!' },
];

const NAMES = ['Ayşe Teyze', 'Mehmet Amca', 'Fatma Hanım', 'Ali Usta', 'Zeynep', 'Hasan Dayı', 'Elif', 'Mustafa Bey', 'Emine Nine', 'Can', 'Hatice Abla', 'Osman Ağa', 'Selin', 'Burak', 'Kemal Dede', 'Derya', 'Murat', 'Gül Teyze', 'Yusuf', 'Esra'];
const VISITOR_ICONS = ['👩‍🌾', '👨‍🌾', '👵', '👴', '👩‍🍳', '👨‍🍳', '🧕', '👨‍🏫', '👩‍🎨', '👮', '🧒', '👱‍♀️', '🧔', '👷'];

/* ---------- BAŞARIMLAR ---------- */
const ACH = [
  { k: 'harvest',     name: 'Çiftçi',        icon: '🌾', d: 'Hasat yap',                t: [50, 500, 5000] },
  { k: 'planted',     name: 'Ekinci',        icon: '🌱', d: 'Tohum ek',                 t: [50, 500, 5000] },
  { k: 'animal',      name: 'Hayvansever',   icon: '🐔', d: 'Hayvan ürünü topla',       t: [25, 250, 2500] },
  { k: 'fed',         name: 'Bakıcı',        icon: '🥣', d: 'Hayvan besle',             t: [25, 250, 2500] },
  { k: 'produce',     name: 'Usta Üretici',  icon: '🏭', d: 'Üretim yap',               t: [25, 250, 2500] },
  { k: 'orders',      name: 'Tüccar',        icon: '📋', d: 'Sipariş tamamla',          t: [10, 100, 500] },
  { k: 'sales',       name: 'Esnaf',         icon: '🏪', d: 'Dükkanında satış yap',     t: [10, 100, 1000] },
  { k: 'visitors',    name: 'Misafirperver', icon: '👵', d: 'Ziyaretçi memnun et',      t: [5, 50, 300] },
  { k: 'fish',        name: 'Balıkçı',       icon: '🎣', d: 'Balık yakala',             t: [10, 100, 500] },
  { k: 'coinsEarned', name: 'Zengin',        icon: '🪙', d: 'Altın kazan',              t: [1000, 25000, 250000] },
  { k: 'cleared',     name: 'Temizlikçi',    icon: '🪓', d: 'Engel temizle',            t: [5, 25, 80] },
  { k: 'expansions',  name: 'Toprak Ağası',  icon: '🗺️', d: 'Çiftliği genişlet',        t: [1, 4, 8] },
  { k: 'boats',       name: 'Kaptan',        icon: '🚢', d: 'Gemi sevkiyatı tamamla',   t: [3, 25, 100] },
  { k: 'mined',       name: 'Madenci',       icon: '⛏️', d: 'Madenden cevher çıkar',    t: [15, 150, 1000] },
];
const ACH_REWARD = [{ gems: 2, coins: 50 }, { gems: 5, coins: 500 }, { gems: 15, coins: 3000 }];

/* ---------- GÜNLÜK ÖDÜLLER ---------- */
const DAILY = [
  { coins: 50 }, { coins: 80, tool: 1 }, { coins: 120 }, { gems: 2 },
  { coins: 200, tool: 1 }, { gems: 3, coins: 100 }, { coins: 400, gems: 5, tool: 2 },
];

/* ---------- GÖREVLER (rehber zinciri) ---------- */
const QUESTS = [
  { t: 'Hazır buğday tarlalarını hasat et (3 tarla)', type: 'stat', s: 'harvest', n: 3, r: { coins: 20, xp: 5 } },
  { t: 'Tarlalara buğday ek (3 kez)', type: 'stat', s: 'planted', n: 3, r: { coins: 15 } },
  { t: 'Yem Fabrikası\'nda Tavuk Yemi üret', type: 'made', k: 'chicken_feed', n: 3, r: { coins: 20, xp: 5 } },
  { t: 'Tavukları besle (3 kez)', type: 'stat', s: 'fed', n: 3, r: { coins: 20 } },
  { t: '3 yumurta topla', type: 'made', k: 'egg', n: 3, r: { coins: 25, xp: 5 } },
  { t: 'Sipariş panosundan 1 sipariş tamamla', type: 'stat', s: 'orders', n: 1, r: { coins: 40, gems: 1 } },
  { t: 'Mağazadan yeni bir tarla satın al', type: 'count', kind: 'plot', n: 7, r: { coins: 20 } },
  { t: 'Seviye 2\'ye ulaş', type: 'level', n: 2, r: { coins: 30 } },
  { t: 'Fırın inşa et', type: 'own', b: 'bakery', r: { xp: 10 } },
  { t: '2 ekmek pişir', type: 'made', k: 'bread', n: 2, r: { coins: 40 } },
  { t: 'Yol kenarı dükkanında bir ürün sat', type: 'stat', s: 'sales', n: 1, r: { coins: 30, xp: 10 } },
  { t: '4 mısır hasat et', type: 'made', k: 'corn', n: 4, r: { coins: 20 } },
  { t: 'Bir ziyaretçinin isteğini karşıla', type: 'stat', s: 'visitors', n: 1, r: { gems: 2 } },
  { t: 'Bir engeli temizle (çalı, ağaç veya kaya)', type: 'stat', s: 'cleared', n: 1, r: { coins: 50 } },
  { t: 'Kümesindeki tavuk sayısını 4\'e çıkar', type: 'animals', a: 'chicken', n: 4, r: { coins: 30 } },
  { t: 'Seviye 5\'e ulaş', type: 'level', n: 5, r: { gems: 3 } },
  { t: '5 sipariş daha tamamla', type: 'stat', s: 'orders', n: 5, r: { coins: 100 } },
  { t: 'Ahır inşa et ve bir inek al', type: 'animals', a: 'cow', n: 1, r: { coins: 50, xp: 20 } },
  { t: 'Mandıra inşa et', type: 'own', b: 'dairy', r: { coins: 50 } },
  { t: '3 krema üret', type: 'made', k: 'cream', n: 3, r: { coins: 60 } },
  { t: 'Silo veya Ambarı geliştir', type: 'fn', f: () => S.siloLvl + S.barnLvl >= 1, r: { gems: 3 } },
  { t: 'Şeker Fabrikası inşa et', type: 'own', b: 'sugarmill', r: { coins: 80 } },
  { t: 'Nehir İskelesi inşa et (Mağaza > Üretim)', type: 'fn', f: () => S.objects.some(o => o.kind === 'sp' && o.type === 'dock'), r: { coins: 90, xp: 20 } },
  { t: '1 Gemi sevkiyatı tamamla', type: 'stat', s: 'boats', n: 1, r: { coins: 120, gems: 2 } },
  { t: 'Seviye 8\'e ulaş', type: 'level', n: 8, r: { gems: 3 } },
  { t: 'Bir Elma Ağacı dik', type: 'fn', f: () => S.objects.some(o => o.kind === 'tree' && o.type === 'apple'), r: { coins: 80 } },
  { t: 'Balık Göleti inşa et', type: 'fn', f: () => S.objects.some(o => o.kind === 'sp' && o.type === 'pond'), r: { coins: 50, tool: 1 } },
  { t: '5 balık yakala', type: 'stat', s: 'fish', n: 5, r: { coins: 100 } },
  { t: 'Çiftliğini genişlet', type: 'stat', s: 'expansions', n: 1, r: { gems: 5 } },
  { t: 'Seviye 11\'e ulaş', type: 'level', n: 11, r: { gems: 5 } },
  { t: 'Maden Ocağı inşa et ve 5 cevher çıkar', type: 'stat', s: 'mined', n: 5, r: { coins: 160, gems: 2 } },
  { t: 'İzabe Fırını inşa et', type: 'own', b: 'smelter', r: { coins: 150 } },
  { t: 'Izgara inşa et', type: 'own', b: 'grill', r: { coins: 150 } },
  { t: '20 sipariş daha tamamla', type: 'stat', s: 'orders', n: 20, r: { coins: 300, gems: 3 } },
  { t: '3 dekorasyon yerleştir', type: 'count', kind: 'decor', n: 3, r: { coins: 100 } },
  { t: '10 ziyaretçiyi memnun et', type: 'stat', s: 'visitors', n: 10, r: { gems: 5 } },
  { t: 'Seviye 15\'e ulaş', type: 'level', n: 15, r: { gems: 5 } },
  { t: 'Dokuma Tezgahı inşa et', type: 'own', b: 'loom', r: { coins: 300 } },
  { t: 'Kuyumcu inşa et (Sv.18)', type: 'own', b: 'jeweler', r: { coins: 400, gems: 3 } },
  { t: '50 balık yakala', type: 'stat', s: 'fish', n: 50, r: { gems: 5 } },
  { t: 'Seviye 20\'ye ulaş', type: 'level', n: 20, r: { gems: 10 } },
  { t: 'Dondurma Makinesi inşa et', type: 'own', b: 'icecream', r: { coins: 800 } },
  { t: 'Seviye 25\'e ulaş', type: 'level', n: 25, r: { gems: 15 } },
  { t: 'Mum Atölyesi inşa et', type: 'own', b: 'candle', r: { gems: 10 } },
  { t: 'Seviye 30\'a ulaş - Efsane Çiftçi!', type: 'level', n: 30, r: { gems: 30 } },
];
