'use strict';
/* ===================== GÜNEŞLİ VADİ · ÇİFTLİK DİYARI - OYUN MOTORU ===================== */
const GW = 20, GH = 15, PAD = 4, SAVE_KEY = 'ciftlik_diyari_save_v1';
let S = null, grid = [], mode = { type: null }, modal = null, levelQueue = [], drag = null, hover = null;
let storageTab = 'silo', storageSel = null, shopTab = 'field', shopForm = null, farmTab = 'stats';
const tileEls = [], tileCache = [];
let fish = { state: 'idle', pos: 0, dir: 1, speed: 1, zone: [40, 60], gold: [48, 52], raf: 0, msg: '' };
let TS = 92, hoverEl = null;

/* ---------- yardımcılar ---------- */
const $ = s => document.querySelector(s);
const now = () => Date.now();
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function wpick(o) { let t = 0; for (const k in o) t += o[k]; let r = Math.random() * t; for (const k in o) { r -= o[k]; if (r <= 0) return k; } return Object.keys(o)[0]; }
function fmtT(ms) { let s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; if (h) return `${h}sa ${m}dk`; if (m) return (`${m}dk ` + (ss ? ss + 'sn' : '')).trim(); return ss + 'sn'; }
const fmtN = n => Math.floor(n).toLocaleString('tr-TR');
function ic(k, cls = '') {
  const it = ITEMS[k]; if (!it) return '❓';
  const st = it.hue ? ` style="filter:hue-rotate(${it.hue}deg)"` : '';
  const inner = it.img ? `<img class="res-img" src="${it.img}" alt="${it.name}">` : it.icon;
  return `<span class="ic ${cls}"${st} title="${it.name}">${inner}</span>`;
}
function aniIcon(aKey, cls = 'ani-img') {
  const A = ANIMALS[aKey];
  return A.img ? `<img class="${cls}" src="${A.img}" alt="${A.name}">` : A.icon;
}
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; }
const dayStr = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

/* ---------- envanter ---------- */
const cap = st => 50 + (st === 'silo' ? S.siloLvl : S.barnLvl) * 25;
function used(st) { let n = 0; for (const k in S.items) if (ITEMS[k] && ITEMS[k].store === st) n += S.items[k]; return n; }
const space = st => cap(st) - used(st);
const canAdd = (k, q = 1) => space(ITEMS[k].store) >= q;
const cnt = k => S.items[k] || 0;
function addI(k, q) { S.items[k] = (S.items[k] || 0) + q; if (S.items[k] <= 0) delete S.items[k]; }
function gainI(k, q) { addI(k, q); S.made[k] = (S.made[k] || 0) + q; }
function hasAll(req) { for (const k in req) if (cnt(k) < req[k]) return false; return true; }
function takeAll(req) { for (const k in req) addI(k, -req[k]); }
function stat(k, n = 1) { S.stats[k] = (S.stats[k] || 0) + n; }
const xpNeed = L => Math.round(10 * Math.pow(L, 1.7) + 10);
function addXP(n) { if (n <= 0) return; S.xp += n; while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; levelQueue.push(S.level); } }
function addCoins(n) { S.coins += n; if (n > 0) stat('coinsEarned', n); }
function randomTool() { const g = wpick({ silo: 3, barn: 3, land: 2, clear: 2, mine: S && S.level >= 11 ? 2 : 0 }); return pick(Object.keys(TOOLS).filter(k => TOOLS[k].group === g)); }
function maybeDrop(ch, x, y) {
  if (Math.random() < ch) { const k = randomTool(); if (canAdd(k, 1)) { addI(k, 1); float(x, y, `+1 ${ic(k)}`, 0.4); toast(`🎁 ${ic(k)} ${ITEMS[k].name} buldun!`, 'good'); } }
  if (Math.random() < 0.004) { S.gems++; float(x, y, '+1 💎', 0.7); toast('💎 Bir elmas buldun!', 'good'); }
}
function giveReward(r) {
  if (r.coins) addCoins(r.coins); if (r.gems) S.gems += r.gems; if (r.xp) addXP(r.xp);
  const got = [];
  for (let i = 0; i < (r.tool || 0); i++) { const k = randomTool(); addI(k, 1); got.push(ic(k)); }
  return got;
}
const rewardStr = r => [r.coins ? `${r.coins}🪙` : '', r.gems ? `${r.gems}💎` : '', r.xp ? `${r.xp}⭐` : '', r.tool ? `${r.tool}🎁 alet` : ''].filter(Boolean).join(' ');

/* ---------- harita ---------- */
function rebuildGrid() { grid = new Array(GW * GH).fill(null); for (const o of S.objects) grid[o.y * GW + o.x] = o; }
const objAt = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH) ? null : grid[y * GW + x];
const inGrid = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH;
const zoneOf = (x, y) => Math.floor(x / 5) + Math.floor(y / 5) * 4;
const isUnlocked = (x, y) => S.unlocked.includes(zoneOf(x, y));
const byId = id => S.objects.find(o => o.id === id);
function newObj(kind, props, x, y) { const o = Object.assign({ id: S.nextId++, kind, x, y }, props); S.objects.push(o); rebuildGrid(); return o; }
function removeObj(o) { S.objects = S.objects.filter(q => q !== o); rebuildGrid(); }

/* ---------- limitler ---------- */
const maxPlots = () => Math.min(90, 6 + S.level * 2);
const countKind = (kind, type) => S.objects.filter(o => o.kind === kind && (type === undefined || o.type === type)).length;
const plotCost = () => Math.max(10, 10 + (countKind('plot') - 6) * 8);
function maxPens(type) { const L = PENS[type].lvl; return S.level < L ? 0 : 1 + (S.level >= L + 5 ? 1 : 0) + (S.level >= L + 12 ? 1 : 0); }
function animalCount(a) { let n = 0; for (const o of S.objects) if (o.kind === 'pen' && PENS[o.type].animal === a) n += o.animals.length; return n; }
function animalCap(a) { let n = 0; for (const o of S.objects) if (o.kind === 'pen' && PENS[o.type].animal === a) n += PENS[o.type].cap; return n; }
const animalCost = a => Math.round(ANIMALS[a].cost * (1 + 0.25 * animalCount(a)));
const beauty = () => S.objects.reduce((s, o) => s + (o.kind === 'decor' ? DECOR[o.type].beauty : 0), 0);
const orderSlots = () => Math.min(9, 3 + Math.floor(S.level / 2));
const gemCost = ms => Math.max(1, Math.ceil(ms / 120000));
const slotCost = o => 3 + (o.slots - 2) * 3;
const maxVisitors = () => Math.min(4, 1 + Math.floor(S.level / 8));
const hasPond = () => S.objects.some(o => o.kind === 'sp' && o.type === 'pond');
const hasDock = () => S.objects.some(o => o.kind === 'sp' && o.type === 'dock');
const hasMine = () => S.objects.some(o => o.kind === 'sp' && o.type === 'mine');
const curEv = () => (S && S.event && EVENTS.find(e => e.k === S.event.k)) || EVENTS[0];

/* ---------- yeni oyun ---------- */
function defaults() {
  return {
    v: 3, farmName: 'Güneşli Vadi', coins: 150, gems: 10, xp: 0, level: 1, items: { wheat: 6, chicken_feed: 3 }, siloLvl: 0, barnLvl: 0,
    objects: [], nextId: 1, unlocked: [1, 2, 5, 6], expansions: 0, orders: [], shop: { slots: 4, list: [null, null, null, null] },
    market: { offers: [], refreshAt: 0 }, visitors: [], nextVisitorAt: now() + 90000, stats: {}, made: {}, ach: {},
    boat: null, wheel: { lastFree: '', spins: 0 }, helper: { state: 'ready', k: null, offers: null, readyAt: 0 },
    event: { k: 'sunny', endAt: now() + 300000 }, fox: { x: 9, y: 3 },
    quest: { i: 0, base: 0 }, daily: { last: '', streak: 0 }, settings: { sound: true, ts: 72, questMin: false }, created: now(), lastSave: now(),
  };
}
function newGame() {
  S = defaults();
  newObj('sp', { type: 'house' }, 9, 1);
  newObj('sp', { type: 'orders' }, 7, 1);
  newObj('sp', { type: 'shop' }, 5, 2);
  newObj('sp', { type: 'silo' }, 11, 1);
  newObj('sp', { type: 'barn' }, 12, 1);
  newObj('sp', { type: 'market' }, 14, 2);
  newObj('bld', { type: 'feedmill', queue: [], slots: 2 }, 11, 4);
  newObj('pen', { type: 'coop', animals: [{ end: null }, { end: null }, { end: null }] }, 13, 5);
  for (let y = 4; y <= 6; y++) for (let x = 6; x <= 7; x++) newObj('plot', { crop: y < 6 ? 'wheat' : null, end: now() - 1000, w: false }, x, y);
  for (let z = 0; z < 12; z++) {
    const init = S.unlocked.includes(z), n = init ? 3 : ri(5, 8);
    for (let i = 0; i < n; i++) for (let tr = 0; tr < 30; tr++) {
      const x = (z % 4) * 5 + ri(0, 4), y = Math.floor(z / 4) * 5 + ri(0, 4);
      if (objAt(x, y)) continue;
      if (init && (y <= 3 || (x >= 5 && x <= 14 && y <= 7))) continue;
      newObj('obs', { type: wpick({ tree: 4, rock: 3, coal_rock: 2, bush: 3 }) }, x, y); break;
    }
  }
  for (let i = 0; i < orderSlots(); i++) S.orders.push(genOrder());
  refreshMarket();
}
function migrate() {
  const d = defaults();
  for (const k in d) if (S[k] === undefined) S[k] = d[k];
  S.settings = Object.assign({}, d.settings, S.settings);
  if (S.settings.ts > 124 || S.settings.ts < 46) S.settings.ts = 72;
  if (!S.fox) S.fox = { x: 9, y: 3 };
  while (S.shop.list.length < S.shop.slots) S.shop.list.push(null);
  S.objects = S.objects.filter(o => (o.kind !== 'bld' || BUILDINGS[o.type]) && (o.kind !== 'tree' || TREES[o.type]) && (o.kind !== 'decor' || DECOR[o.type]) && (o.kind !== 'obs' || OBS[o.type]));
  for (const k in S.items) if (!ITEMS[k]) delete S.items[k];
}
function getBridge() {
  try {
    return (window.parent && window.parent !== window && window.parent.__ENERJI_CIFTLIK_BRIDGE__) || null;
  } catch (e) { return null; }
}
let _saveTimer = 0;
function save() {
  if (!S) return;
  S.lastSave = now();
  const br = getBridge();
  const isGuest = br && br.getInitialContext && br.getInitialContext().isGuest;
  if (!isGuest) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { }
  }
  if (br && typeof br.onSave === 'function') {
    try { br.onSave(JSON.parse(JSON.stringify(S))); } catch (e) { }
  }
}
function saveSoon() {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(save, 260);
}
function earnParentEP(pts, msg) {
  if (!pts || pts <= 0) return;
  const br = getBridge();
  if (br && typeof br.onEarnEp === 'function') {
    try {
      const nextTotal = br.onEarnEp(pts, (S ? S.level * 100 + (S.stats.harvest || 0) : pts), msg || '');
      const el = $('#epVal');
      if (el && typeof nextTotal === 'number') el.textContent = fmtN(nextTotal) + ' EP';
    } catch (e) { }
  }
}
function load() {
  const br = getBridge();
  if (br && typeof br.getInitialContext === 'function') {
    try {
      const ctx = br.getInitialContext() || {};
      if (ctx.initialState && Array.isArray(ctx.initialState.objects)) {
        S = JSON.parse(JSON.stringify(ctx.initialState));
        migrate(); rebuildGrid();
        return true;
      }
      if (ctx.isGuest) return false;
    } catch (e) { console.error(e); }
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.objects)) {
        S = parsed; migrate(); rebuildGrid(); save(); return true;
      }
    }
  } catch (e) { console.error(e); }
  return false;
}

/* ---------- siparişler / ziyaretçi / pazar ---------- */
function ownsSource(k) {
  const it = ITEMS[k];
  switch (it.cat) {
    case 'crop': return true;
    case 'product': return S.objects.some(o => o.kind === 'bld' && o.type === RECIPES[k].b);
    case 'animal': return S.objects.some(o => o.kind === 'pen' && PENS[o.type].animal === it.src && o.animals.length > 0);
    case 'fruit': return S.objects.some(o => o.kind === 'tree' && o.type === it.src && !o.dead);
    case 'fish': return hasPond();
    case 'ore': return hasMine();
  }
  return false;
}
function canMake(k, d = 0) {
  const it = ITEMS[k]; if (!it || it.lvl > S.level || d > 8 || !ownsSource(k)) return false;
  if (it.cat === 'product') for (const i in RECIPES[k].in) if (!canMake(i, d + 1)) return false;
  if (it.cat === 'animal' && !canMake(ANIMALS[it.src].feed, d + 1)) return false;
  return true;
}
function requestItems(maxTypes, mult) {
  const list = Object.keys(ITEMS).filter(k => ITEMS[k].cat !== 'tool' && !ITEMS[k].noOrder && canMake(k));
  if (!list.length) list.push('wheat');
  const n = Math.min(list.length, ri(1, maxTypes)), items = {};
  const pool = list.slice();
  for (let i = 0; i < n; i++) {
    const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], it = ITEMS[k];
    const maxQ = it.cat === 'crop' ? 10 : it.value < 15 ? 5 : 3;
    items[k] = clamp(Math.round(rnd(10, 30 + S.level * 2) * mult / it.value), 1, maxQ);
  }
  let val = 0, xp = 0; for (const k in items) { val += ITEMS[k].value * items[k]; xp += ITEMS[k].xp * items[k]; }
  return { items, val, xp };
}
function genOrder() {
  const r = requestItems(Math.min(3, 1 + Math.floor(S.level / 3)), 1);
  return { items: r.items, coins: Math.round(r.val * rnd(1.25, 1.6)), xp: Math.round(r.xp * 1.3 + 2), tool: Math.random() < 0.15 ? randomTool() : null };
}
function genVisitor() {
  const r = requestItems(2, 0.7), bm = 1 + Math.min(0.5, beauty() / 1000);
  return { name: pick(NAMES), icon: pick(VISITOR_ICONS), items: r.items, coins: Math.round(r.val * 1.6 * bm), xp: Math.round(r.xp * 1.5 + 3), tool: Math.random() < 0.2 ? randomTool() : null };
}
function refreshMarket() {
  const list = Object.keys(ITEMS).filter(k => ITEMS[k].cat !== 'tool' && ITEMS[k].lvl <= S.level);
  const offers = [];
  for (let i = 0; i < 8; i++) {
    if (Math.random() < 0.16) { const k = randomTool(); offers.push({ k, qty: 1, price: ri(60, 110), seller: pick(NAMES), sold: false }); continue; }
    const k = pick(list), it = ITEMS[k], qty = it.cat === 'crop' ? ri(3, 10) : ri(1, 3);
    offers.push({ k, qty, price: Math.ceil(it.value * qty * rnd(0.9, 1.35)), seller: pick(NAMES), sold: false });
  }
  S.market = { offers, refreshAt: now() + 300000 };
}

/* ---------- İZOMETRİK GEOMETRİ (Hay Day tarzı çapraz bakış) ---------- */
function geo() { TS = S.settings.ts; }
const ISO_NX = GW + PAD * 2, ISO_NY = GH + PAD * 2;
const isoA = () => TS * 0.70711, isoB = () => TS * 0.353555;
const isoOX = () => ISO_NY * isoA() + TS * 0.2, isoOY = () => TS * 1.5;
const isoX = (u, v) => isoOX() + (u - v) * isoA();
const isoY = (u, v) => isoOY() + ((u + PAD) + (v + PAD)) * isoB();
const farmW = () => (ISO_NX + ISO_NY) * isoA() + TS * 0.4;
const farmH = () => (ISO_NX + ISO_NY) * isoB() + TS * 2;
function tileAt(cx, cy) {
  const r = $('#farm').getBoundingClientRect();
  const p = (cx - r.left - isoOX()) / isoA(), q = (cy - r.top - isoOY()) / isoB();
  return [Math.round((p + q) / 2) - PAD, Math.round((q - p) / 2) - PAD];
}
function posEl(el, x, y) { el.style.left = (isoX(x, y) - TS / 2) + 'px'; el.style.top = (isoY(x, y) - TS * 0.8) + 'px'; }
function placeEl(el, x, y, zAdd = 0) { posEl(el, x, y); el.style.zIndex = 100 + Math.round((x + y) * 3) + zAdd; }

function grassVariant(x, y) {
  const h = hash(x, y);
  return h > 0.84 ? 2 : h > 0.62 ? 1 : 0;
}
function isPathTile(x, y) {
  return (y === 2 && x >= 5 && x <= 14) || (x === 9 && y >= 2 && y <= 5) || (x === 10 && y === 2);
}

/* ---------- çiftliği kur ---------- */
function ringContent(x, y) {
  const h = hash(x, y), h2 = hash(y + 31, x + 17);
  if (y <= -2 && y >= -3 && x <= GW + 1) {
    let prop = '';
    if (y === -2 && x === 6) prop = `<div class="prop-stand big">🚢</div>`;
    else if (h > 0.9) prop = `<div class="prop-stand lily">🪷</div>`;
    return `<div class="tbg water ${h > 0.5 ? 'w2' : ''}"></div>${prop}`;
  }
  if (y === -1 && x <= GW + 1) return `<div class="tbg bank"></div>${h > 0.75 ? isoTuft(h2) : ''}`;
  if ((y === GH + 1 && x >= -PAD) || (x === GW + 1 && y >= -1)) {
    let prop = '';
    if (y === GH + 1 && x === 7) prop = `<div class="prop-stand big">🚚</div>`;
    if (x === GW + 1 && y === 5) prop = `<div class="prop-stand big">🚜</div>`;
    return `<div class="tbg path road"></div>${prop}`;
  }
  let prop = '';
  if (h < 0.42) prop = h < 0.2 ? isoPine(0.95 + h2 * 0.3) : isoTree(Math.floor(h2 * 3), 0.9 + h2 * 0.3);
  else if (h < 0.55) prop = isoBush(Math.floor(h2 * 3));
  else if (h < 0.7) prop = isoFlowers(h2);
  else if (h < 0.85) prop = isoTuft(h2);
  return `<div class="tbg grass-${grassVariant(x, y)}"></div>${prop}`;
}
function buildFarm() {
  geo();
  isoInstallDefs();
  const f = $('#farm'); f.innerHTML = '';
  document.documentElement.style.setProperty('--ts', TS + 'px');
  f.style.width = farmW() + 'px';
  f.style.height = farmH() + 'px';

  // Zemin (çimen, nehir, kum, yol) tek bir tuvale bir kez çizilir — karo başına 3B katman yok
  const gc = document.createElement('canvas'); gc.id = 'ground'; f.appendChild(gc);
  ringGround = {};
  for (let y = -PAD; y < GH + PAD; y++) for (let x = -PAD; x < GW + PAD; x++) {
    if (inGrid(x, y)) continue;
    const html = ringContent(x, y);
    const m = /class="tbg ([^"]*)"/.exec(html);
    ringGround[x + ',' + y] = m ? m[1].trim() : 'grass-0';
    const prop = html.replace(/<div class="tbg [^"]*"><\/div>/, '');
    if (!prop.trim()) continue; // boş çimen karosu için DOM öğesi oluşturma
    const el = document.createElement('div'); el.className = 'tile ring'; el._gx = x; el._gy = y; placeEl(el, x, y);
    el.innerHTML = prop;
    f.appendChild(el);
  }
  groundSig = '';

  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const el = document.createElement('div'); el.className = 'tile'; el._gx = x; el._gy = y; placeEl(el, x, y); f.appendChild(el);
    tileEls[y * GW + x] = el; tileCache[y * GW + x] = '';
  }


  const c = document.createElement('div'); c.id = 'cursor'; f.appendChild(c);
  const p = document.createElement('div'); p.id = 'pop'; f.appendChild(p);
}

/* ---------- Zemin tuvali ---------- */
let ringGround = {}, groundSig = '', groundTS = 0;
const GROUND_COL = {
  'grass-0': ['#8fd257', '#84c74e'], 'grass-1': ['#97d75d', '#88cb52'], 'grass-2': ['#9edb64', '#8dcf57'],
  'ring-0': ['#7cc24a', '#71b542'], 'ring-1': ['#78bd47', '#6db03f'], 'ring-2': ['#82c74d', '#76ba45'],
};
function groundKind(x, y) {
  if (!inGrid(x, y)) {
    const k = ringGround[x + ',' + y] || 'grass-0';
    if (k.startsWith('grass-')) return 'ring-' + k.slice(6);
    return k;
  }
  return isPathTile(x, y) && !objAt(x, y) ? 'path' : 'grass-' + grassVariant(x, y);
}
function paintGround(force) {
  const c = $('#ground'); if (!c) return;
  const sig = TS + '|' + S.objects.filter(o => isPathTile(o.x, o.y)).map(o => o.x + ',' + o.y).join(';');
  if (!force && sig === groundSig) return;
  groundSig = sig;
  const W = Math.ceil(farmW()), H = Math.ceil(farmH());
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const A = isoA(), B = isoB();
  const dia = (cx, cy, sc, fill) => {
    g.beginPath();
    g.moveTo(cx, cy - B * sc - 0.6); g.lineTo(cx + A * sc + 0.8, cy); g.lineTo(cx, cy + B * sc + 0.6); g.lineTo(cx - A * sc - 0.8, cy);
    g.closePath(); g.fillStyle = fill; g.fill();
  };
  // arka-önden çiz: üstteki karolar önce
  for (let sum = -2 * PAD; sum <= GW + GH + 2 * PAD; sum++) {
    for (let x = -PAD; x < GW + PAD; x++) {
      const y = sum - x; if (y < -PAD || y >= GH + PAD) continue;
      const cx = isoX(x, y), cy = isoY(x, y), k = groundKind(x, y), h = hash(x, y), h2 = hash(y + 7, x + 3);
      if (k.startsWith('water')) {
        dia(cx, cy, 1, k.includes('w2') ? '#5ec0ec' : '#6ccbf3');
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = Math.max(1.5, TS * 0.025); g.lineCap = 'round';
        if (h > 0.45) { g.beginPath(); g.moveTo(cx - A * 0.35 + h2 * A * 0.2, cy - B * 0.1); g.lineTo(cx - A * 0.05 + h2 * A * 0.2, cy + B * 0.05); g.stroke(); }
      } else if (k === 'bank') {
        dia(cx, cy, 1, '#ecd69c');
        dia(cx, cy + B * 0.12, 0.8, '#f3e1ad');
      } else if (k.includes('road')) {
        dia(cx, cy, 1, '#d9b77b');
        dia(cx, cy, 0.84, '#e4c68e');
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.ellipse(cx, cy, A * 0.12, B * 0.12, 0, 0, Math.PI * 2); g.fill();
      } else if (k === 'path') {
        dia(cx, cy, 1, GROUND_COL['grass-0'][0]);
        dia(cx, cy, 0.92, '#d9b97f');
        dia(cx, cy, 0.8, '#efd7a4');
      } else {
        const col = GROUND_COL[k] || GROUND_COL['grass-0'];
        dia(cx, cy, 1, col[0]);
        // hafif çimen dokusu
        g.strokeStyle = col[1]; g.lineWidth = Math.max(1, TS * 0.018); g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const ox = (hash(x * 3 + i, y * 5) - 0.5) * A * 1.1, oy = (hash(y * 3 + i, x * 7) - 0.5) * B * 1.1;
          g.beginPath(); g.moveTo(cx + ox, cy + oy); g.lineTo(cx + ox - TS * 0.025, cy + oy - TS * 0.06); g.stroke();
          g.beginPath(); g.moveTo(cx + ox + TS * 0.02, cy + oy); g.lineTo(cx + ox + TS * 0.035, cy + oy - TS * 0.05); g.stroke();
        }
      }
    }
  }
  // çiftlik arazisinin kenarına yumuşak bir çerçeve
  g.strokeStyle = 'rgba(70,120,30,.35)'; g.lineWidth = Math.max(2, TS * 0.03); g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(isoX(-0.5, -0.5), isoY(-0.5, -0.5)); g.lineTo(isoX(GW - 0.5, -0.5), isoY(GW - 0.5, -0.5));
  g.lineTo(isoX(GW - 0.5, GH - 0.5), isoY(GW - 0.5, GH - 0.5)); g.lineTo(isoX(-0.5, GH - 0.5), isoY(-0.5, GH - 0.5));
  g.closePath(); g.stroke();
}

function cropCluster(k, cls) {
  const unit = ic(k);
  return `<div class="crop-grid ${cls}">${unit}${unit}${unit}${unit}</div>`;
}
function pixelBldHTML(variant, signInner, tall = false, door = true) {
  return `<div class="pbld ${variant} ${tall ? 'tall' : ''}"><div class="pbld-roof"></div><div class="pbld-body">${door ? '<div class="pbld-door"></div>' : ''}<div class="pbld-sign">${signInner}</div></div></div>`;
}

const bar = p => `<div class="bar"><i style="width:${Math.round(clamp(p, 0, 1) * 100)}%"></i></div>`;
const bubble = (inner, n) => `<div class="bubble">${inner}${n > 1 ? `<b>×${n}</b>` : ''}</div>`;
const ANI_POS = [[26, 48], [72, 46], [50, 65], [26, 76], [74, 76], [50, 42]];
const ANI_ISO = [[-0.22, -0.18], [0.2, -0.2], [0, 0.02], [-0.26, 0.22], [0.24, 0.2], [0.02, -0.34]].map(([s, t]) => isoLocal(s, t));
const PEN_GROUND = { coop: 'dirt', pigpen: 'mud', cowshed: 'meadow', sheepfold: 'meadow', goatpen: 'dirt' };
function bsign(inner, top) { return `<div class="bsign" style="top:${top}%">${inner}</div>`; }

function tileContent(x, y, t) {
  const o = objAt(x, y), unl = isUnlocked(x, y);
  const hv = hash(x, y), hv2 = hash(y + 31, x + 17);
  let h = `<div class="tbg ${unl && !o && isPathTile(x, y) ? 'path' : 'grass-' + grassVariant(x, y)}"></div>`;
  if (!o && !isPathTile(x, y)) h += hv > 0.86 ? isoFlowers(hv2) : hv > 0.7 ? isoTuft(hv2) : '';

  if (o) switch (o.kind) {
    case 'plot': {
      if (!o.crop) {
        h += `<div class="tbg framed"></div>`;
      } else {
        const c = CROPS[o.crop], dur = (o.dur || c.time * 1000), p = 1 - (o.end - t) / dur;
        if (t >= o.end) {
          h += `<div class="tbg framed ready-soil"></div>` + isoCropIcons(ic(o.crop), 'ready');
        } else {
          h += `<div class="tbg framed growing ${o.w ? 'watered' : ''}"></div>`;
          h += p < 0.5 ? isoSprouts(clamp(p * 2, 0, 1)) : isoCropIcons(ic(o.crop), 'grow');
          if (o.w) h += `<span class="water-drop">💧</span>`;
          h += bar(p);
        }
      }
      break;
    }
    case 'bld': {
      const B = BUILDINGS[o.type], done = o.queue.filter(q => q.end <= t).length, cur = o.queue.find(q => q.end > t && q.start <= t);
      h += `<div class="tbg stone-pad"></div>`;
      const st = prodStyle(o.type, B.color);
      if (cur) st.smoke = true; else st.smoke = false;
      h += isoBuilding(st) + bsign(B.icon, 80 - (st.H + st.RH) * 1.35 - 12);
      if (done) h += bubble(ic(o.queue[0].r), done);
      if (cur) { h += `<div class="mini">${ic(cur.r)}</div>` + bar((t - cur.start) / (cur.end - cur.start)); }
      h += `<div class="lbl">${B.short}</div>`;
      break;
    }
    case 'pen': {
      const P = PENS[o.type], A = ANIMALS[P.animal];
      const r = o.animals.filter(a => a.end && a.end <= t).length, hungry = o.animals.filter(a => a.end === null).length;
      h += `<div class="tbg pen-ground ${PEN_GROUND[o.type] || 'meadow'}"></div>` + isoFence('back');
      h += '<div class="ani">' + o.animals.map((a, i) => {
        const [px, py] = ANI_ISO[i % 6];
        const jit = ((Math.floor(t / 3500) + i * 7) % 5 - 2) * 2.5;
        return `<span class="ani-unit ${A.img ? '' : 'emoji'} ${a.end === null ? 'hungry' : a.end <= t ? 'ready' : ''}" style="left:${(px + jit).toFixed(1)}%;top:${py.toFixed(1)}%;z-index:${Math.round(py)}">${aniIcon(P.animal)}</span>`;
      }).join('') + '</div>' + isoFence('front');
      if (r) h += bubble(ic(A.product), r);
      else if (hungry && o.animals.length) h += `<div class="bubble need">${ic(A.feed)}</div>`;
      const prod = o.animals.filter(a => a.end && a.end > t);
      if (prod.length && !r) { const a = prod.reduce((m, q) => q.end < m.end ? q : m); h += bar(1 - (a.end - t) / (A.time * 1000)); }
      h += `<div class="lbl">${P.name} ${o.animals.length}/${P.cap}</div>`;
      break;
    }
    case 'tree': {
      const T = TREES[o.type];
      if (o.dead) {
        h += `<div class="prop-stand"><img src="assets/shared-models/resources/icon_128.png" alt="Kurumuş"></div>`;
      } else {
        const ready = t >= o.end, fi = ITEMS[T.fruit].icon;
        h += T.icon === '🌳' ? isoTree(o.id % 3, 0.95) : `<div class="prop-stand">${T.icon}</div>`;
        if (ready) h += `<div class="tree-fruits"><span>${fi}</span><span>${fi}</span><span>${fi}</span><span>${fi}</span></div>`;
        else { if (o.w) h += `<span class="water-drop">💧</span>`; h += bar(1 - (o.end - t) / ((o.dur || T.time * 1000))); }
      }
      break;
    }
    case 'decor': {
      const D = DECOR[o.type];
      h += o.type === 'xmas' ? isoPine(1) : `<div class="prop-stand">${D.icon}</div>`;
      break;
    }
    case 'obs': {
      if (o.type === 'tree') h += isoPine(0.9 + hv2 * 0.25);
      else if (o.type === 'rock') h += isoRock(false);
      else if (o.type === 'coal_rock') h += isoRock(true);
      else if (o.type === 'bush') h += isoBush(o.id % 3);
      else h += `<div class="prop-stand">${OBS[o.type].icon}</div>`;
      break;
    }
    case 'sp': {
      const SP = SPECIALS[o.type];
      if (o.type === 'pond') {
        h += `<div class="tbg pond-water"></div><div class="prop-stand small">🎣</div><div class="lbl">Gölet</div>`;
        break;
      }
      if (o.type === 'dock') {
        h += `<div class="tbg dock-water"></div><div class="tbg dock-plank"></div><div class="prop-stand big">${S.boat && !S.boat.arriveAt ? '🚢' : '⚓'}</div>`;
      } else if (o.type === 'mine') {
        h += isoMine();
      } else if (o.type === 'house') {
        h += `<div class="tbg wood-pad"></div>` + isoBuilding(BLD_STYLE.house);
      } else if (o.type === 'barn') {
        h += `<div class="tbg stone-pad"></div>` + isoBuilding(BLD_STYLE.barn);
      } else if (o.type === 'silo') {
        h += isoSilo();
      } else if (o.type === 'shop') {
        h += `<div class="tbg wood-pad"></div>` + isoBuilding(BLD_STYLE.shop) + bsign('🏪', 80 - 38 * 1.35 - 12);
      } else if (o.type === 'orders') {
        h += `<div class="tbg path"></div>` + isoOrderBoard();
      } else if (o.type === 'market') {
        h += `<div class="tbg wood-pad"></div>` + isoBuilding(BLD_STYLE.market) + bsign('📰', 80 - 40 * 1.35 - 12);
      } else {
        h += `<div class="tbg stone-pad"></div>` + isoBuilding(BLD_STYLE.wood) + bsign(SP.icon, 80 - 46 * 1.35 - 12);
      }
      let badge = 0;
      if (o.type === 'orders') badge = S.orders.filter(q => !q.cool && hasAll(q.items)).length;
      if (o.type === 'shop') badge = S.shop.list.filter(l => l && l.sold).length;
      if (o.type === 'dock' && S.boat && !S.boat.arriveAt) badge = S.boat.crates.filter(c => !c.done && cnt(c.k) >= c.qty).length;
      if (badge) h += `<div class="badge2">${o.type === 'shop' ? '💰' : badge}</div>`;
      if ((o.type === 'silo' || o.type === 'barn') && space(o.type) <= 0) h += `<div class="badge2">!</div>`;
      h += `<div class="lbl">${o.type === 'house' ? S.farmName : SP.name}</div>`;
      break;
    }
  }

  if (!unl) {
    h += `<div class="tbg locked-veil"></div>`;
    if (x % 5 === 2 && y % 5 === 2) h += `<div class="lockic">${zoneAdjacent(zoneOf(x, y)) ? '🪧<small>Satılık Arazi</small>' : '🔒'}</div>`;
  }
  if (mode.type === 'edit' && o && mode.sel === o.id) h += `<div class="tbg sel-ring"></div>`;
  return h;
}
function renderFarm() {
  rebuildGrid(); const t = now();
  paintGround(false);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, h = tileContent(x, y, t);
    if (tileCache[i] !== h) { tileCache[i] = h; tileEls[i].innerHTML = h; }
  }
}

/* ---------- efektler ---------- */
function float(x, y, txt, delay = 0) {
  const d = document.createElement('div'); d.className = 'float'; d.innerHTML = txt;
  d.style.left = (isoX(x, y) + rnd(-8, 8)) + 'px'; d.style.top = (isoY(x, y) - TS * 0.85) + 'px';
  d.style.animationDelay = delay + 's'; d.style.opacity = 0;
  $('#farm').appendChild(d); setTimeout(() => d.remove(), 1500 + delay * 1000);
}
function toast(msg, type = '') {
  const box = $('#toasts'), d = document.createElement('div'); d.className = 'toast ' + type; d.innerHTML = msg; box.appendChild(d);
  setTimeout(() => d.classList.add('out'), 2600); setTimeout(() => d.remove(), 3200);
  while (box.children.length > 4) box.firstChild.remove();
  if (type === 'err') snd('err');
}
function confetti() {
  const c = $('#confetti');
  for (let i = 0; i < 45; i++) { const s = document.createElement('span'); s.textContent = pick(['🎉', '✨', '⭐', '🌟', '🎊', '💛']); s.style.left = rnd(0, 100) + '%'; s.style.animationDuration = rnd(1.8, 3.5) + 's'; s.style.animationDelay = rnd(0, .6) + 's'; c.appendChild(s); setTimeout(() => s.remove(), 4500); }
}
let AC = null;
function snd(type) {
  if (!S || !S.settings.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const seqs = { pop: [[520, .05], [780, .07]], plant: [[330, .05]], coin: [[988, .07], [1319, .14]], click: [[660, .04]], err: [[180, .16]], level: [[523, .1], [659, .1], [784, .1], [1047, .3]], fish: [[400, .05], [600, .05], [900, .12]], splash: [[260, .07], [380, .08]] };
    let tt = AC.currentTime;
    for (const [f, d] of (seqs[type] || seqs.click)) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type === 'err' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.13, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + d);
      o.connect(g).connect(AC.destination); o.start(tt); o.stop(tt + d + 0.03); tt += d * 0.9;
    }
  } catch (e) { }
}

/* ---------- popover ---------- */
function showPop(x, y, html) {
  const p = $('#pop'); p.innerHTML = html; p.style.display = 'block';
  p._gx = x; p._gy = y;
  p.style.left = isoX(x, y) + 'px'; p.style.top = (isoY(x, y) - TS * 0.55) + 'px';
  updateTimers();
}
function hidePop() { const p = $('#pop'); if (p) p.style.display = 'none'; }

/* ---------- mod ---------- */
function setMode(m) { mode = m || { type: null }; hidePop(); $('#bEdit').classList.toggle('on', mode.type === 'edit'); renderModeBar(); }
function objName(o) {
  switch (o.kind) {
    case 'plot': return 'Tarla'; case 'bld': return BUILDINGS[o.type].name; case 'pen': return PENS[o.type].name;
    case 'tree': return TREES[o.type].name; case 'decor': return DECOR[o.type].name; case 'obs': return OBS[o.type].name; case 'sp': return SPECIALS[o.type].name;
  }
  return '';
}
function placeInfo() {
  const { kind, place } = mode;
  if (kind === 'plot') return ['Tarla', plotCost()]; if (kind === 'bld') return [BUILDINGS[place].name, BUILDINGS[place].cost];
  if (kind === 'pen') return [PENS[place].name, PENS[place].cost]; if (kind === 'tree') return [TREES[place].name, TREES[place].cost];
  if (kind === 'decor') return [DECOR[place].name, DECOR[place].cost]; if (kind === 'sp') return [SPECIALS[place].name, SPECIALS[place].cost];
  return ['', 0];
}
function renderModeBar() {
  const b = $('#modebar'); let h = '';
  if (mode.type === 'seed') { const c = CROPS[mode.seed]; h = `<span class="mi">${ic(mode.seed)}</span><b>${c.name}</b> ekiliyor · Stok: <b>${cnt(mode.seed)}</b> <small>(sürükle/tıkla)</small>`; }
  else if (mode.type === 'place') { const [n, c] = placeInfo(); h = `🏗️ <b>${n}</b> (${c}🪙) — boş çimen karoya tıkla`; }
  else if (mode.type === 'edit') {
    const s = mode.sel && byId(mode.sel);
    h = s ? `✏️ <b>${objName(s)}</b> seçildi → yeni yerine tıkla ${['plot', 'decor', 'tree'].includes(s.kind) ? `<button class="btn sm r" data-act="removeObj" data-id="${s.id}">${s.kind === 'decor' ? `Sat (+${Math.floor(DECOR[s.type].cost / 2)}🪙)` : 'Kaldır'}</button>` : ''}` : '✏️ Düzenleme: taşımak istediğin nesneye tıkla';
  }
  if (h) h += ` <button class="btn sm r" data-act="cancelMode">✖</button>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h; }
  b.style.display = h ? 'flex' : 'none';
}

/* ---------- Çiftlik kısayolları (karakter yok — çiftliği doğrudan yönetirsin) ---------- */
const WATER_CD = 3 * 60 * 1000; // sulama kovası 3 dakikada bir dolar
function waterReadyIn() { return Math.max(0, (S.waterAt || 0) - now()); }
function waterAll() {
  const left = waterReadyIn();
  if (left) { toast(`💧 Sulama kovası doluyor: ${fmtT(left)}`); return; }
  const t = now(); let n = 0;
  for (const o of S.objects) {
    if (!isUnlocked(o.x, o.y)) continue;
    if ((o.kind === 'plot' && o.crop && o.end > t && !o.w) || (o.kind === 'tree' && !o.dead && o.end > t && !o.w)) {
      const saveMs = Math.round((o.end - t) * 0.25);
      o.end -= saveMs; o.w = true; n++;
      if (n <= 12) float(o.x, o.y, '💧', n * 0.04);
    }
  }
  if (!n) { toast('💧 Sulanacak büyüyen ekin yok.'); return; }
  S.waterAt = t + WATER_CD;
  snd('splash'); toast(`💧 ${n} ekin sulandı — %25 daha hızlı büyüyecek!`, 'good');
}
function harvestAll() {
  const t = now(); let n = 0, full = false;
  for (const o of S.objects) {
    if (o.kind !== 'plot' || !o.crop || t < o.end || !isUnlocked(o.x, o.y)) continue;
    if (!canAdd(o.crop, 2)) { full = true; break; }
    if (harvest(o)) n++;
  }
  if (n) toast(`🌾 ${n} tarla hasat edildi!`, 'good');
  else if (!full) toast('🌾 Hasada hazır tarla yok.');
}
function renderQuickBar() {
  const w = $('#qbWater'), h = $('#qbHarvest'); if (!w || !h) return;
  const t = now();
  const ready = S.objects.filter(o => o.kind === 'plot' && o.crop && t >= o.end && isUnlocked(o.x, o.y)).length;
  const left = waterReadyIn();
  const hTxt = ready ? `🌾 Topla <b>${ready}</b>` : '🌾 Topla';
  const wTxt = left ? `💧 ${fmtT(left)}` : '💧 Sula';
  if (h._t !== hTxt) { h._t = hTxt; h.innerHTML = hTxt; }
  if (w._t !== wTxt) { w._t = wTxt; w.innerHTML = wTxt; }
  h.classList.toggle('hot', ready > 0);
  w.classList.toggle('wait', left > 0);
}

/* ---------- etkileşim ---------- */
function harvest(o) {
  const k = o.crop, c = CROPS[k];
  if (!canAdd(k, 2)) { toast('Silo dolu! Siloyu geliştir veya ürün sat.', 'err'); return false; }
  gainI(k, 2); addXP(c.xp); stat('harvest');
  if ((S.stats.harvest || 0) % 3 === 0) { earnParentEP(4, 'Hasat Bonusu'); float(o.x, o.y, '+4 ⚡EP', 0.22); }
  float(o.x, o.y, `+2 ${ic(k)}`); o.crop = null; o.end = 0; o.w = false; snd('pop'); maybeDrop(0.035, o.x, o.y);
  return true;
}
function plant(o, k) {
  const c = CROPS[k]; if (!c || c.lvl > S.level) return false;
  if (cnt(k) > 0) addI(k, -1);
  else if (S.coins >= c.value) { S.coins -= c.value; float(o.x, o.y, `-${c.value}🪙`); }
  else { toast(`${c.name} tohumu kalmadı ve altının yetmiyor!`, 'err'); setMode(null); return false; }
  const dur = Math.round(c.time * 1000 * (curEv().k === 'rain' ? 0.5 : 1));
  o.crop = k; o.dur = dur; o.end = now() + dur; o.w = false; stat('planted'); snd('plant');
  return true;
}
function onTile(x, y) {
  hidePop();
  if (!inGrid(x, y)) { if (mode.type === 'seed') setMode(null); return; }
  const o = objAt(x, y), unl = isUnlocked(x, y);
  if (mode.type === 'place') { if (!unl || o) { toast('Buraya yerleştirilemez', 'err'); return; } doPlace(x, y); return; }
  if (mode.type === 'edit') { editClick(x, y, o, unl); return; }
  if (!unl) { openExpansion(zoneOf(x, y)); return; }
  if (mode.type === 'seed' && (!o || o.kind !== 'plot')) setMode(null);
  if (!o) return;
  switch (o.kind) {
    case 'plot': plotClick(o); break;
    case 'bld': if (!collectBld(o)) openBld(o.id); break;
    case 'pen': penClick(o); break;
    case 'tree': treeClick(o); break;
    case 'obs': obsClick(o); break;
    case 'decor': showPop(o.x, o.y, `<b>${DECOR[o.type].icon} ${DECOR[o.type].name}</b><br>Güzellik +${DECOR[o.type].beauty}<br><small>Ziyaretçi gelirini artırır</small>`); break;
    case 'sp': spClick(o); break;
  }
}
function plotClick(o) {
  const t = now();
  if (!o.crop) { if (mode.type === 'seed') plant(o, mode.seed); else openSeeds(o.id); return; }
  if (t >= o.end) { harvest(o); return; }
  const c = CROPS[o.crop];
  showPop(o.x, o.y, `<b>${ic(o.crop)} ${c.name}</b><br>⏳ <span class="tm" data-end="${o.end}"></span><br>${!o.w ? `<button class="btn sm" data-act="waterOne" data-id="${o.id}">💧 Sula (-%25)</button> ` : ''}<button class="btn sm b" data-act="speedPlot" data-id="${o.id}">💎${gemCost(o.end - t)} Bitir</button>`);
}
function collectBld(o) {
  const t = now(); let n = 0;
  while (o.queue.length && o.queue[0].end <= t) {
    const q = o.queue[0], R = RECIPES[q.r];
    if (!canAdd(q.r, R.out)) { toast('Ambar dolu! Ambarı geliştir veya ürün sat.', 'err'); break; }
    gainI(q.r, R.out); addXP(ITEMS[q.r].xp * R.out); stat('produce', R.out);
    float(o.x, o.y, `+${R.out} ${ic(q.r)}`, n * 0.25); o.queue.shift(); n++; maybeDrop(0.03, o.x, o.y);
  }
  if (n) snd('pop');
  return n > 0;
}
function penAction(o) {
  const A = ANIMALS[PENS[o.type].animal], t = now(); let got = 0, fed = 0, full = false, noFeed = false;
  for (const a of o.animals) if (a.end && a.end <= t) {
    if (canAdd(A.product, 1)) { gainI(A.product, 1); addXP(ITEMS[A.product].xp); stat('animal'); a.end = null; got++; maybeDrop(0.02, o.x, o.y); } else full = true;
  }
  for (const a of o.animals) if (a.end === null) {
    if (cnt(A.feed) > 0) { addI(A.feed, -1); a.end = t + A.time * 1000; fed++; stat('fed'); } else noFeed = true;
  }
  if (got) float(o.x, o.y, `+${got} ${ic(A.product)}`);
  if (fed) float(o.x, o.y, `${ic(A.feed)} ${fed} beslendi`, 0.3);
  if (full) toast('Ambar dolu!', 'err');
  if (got || fed) snd('pop');
  return { got, fed, noFeed };
}
function penClick(o) {
  const r = penAction(o);
  if (!r.got && !r.fed) {
    openPen(o.id);
    if (r.noFeed) toast(`${ITEMS[ANIMALS[PENS[o.type].animal].feed].name} yok! Yem Fabrikası'nda üret.`, 'err');
  }
}
function treeClick(o) {
  const T = TREES[o.type], t = now();
  if (o.dead) {
    showPop(o.x, o.y, `<b>🪵 Kurumuş ${T.name}</b><br><button class="btn sm" data-act="treeRevive" data-id="${o.id}">Canlandır ${Math.round(T.cost * 0.3)}🪙</button> <button class="btn sm r" data-act="treeRemove" data-id="${o.id}">Kaldır</button>`);
    return;
  }
  if (t >= o.end) {
    if (!canAdd(T.fruit, T.yield)) { toast('Ambar dolu!', 'err'); return; }
    gainI(T.fruit, T.yield); addXP(ITEMS[T.fruit].xp * T.yield); stat('harvest');
    float(o.x, o.y, `+${T.yield} ${ic(T.fruit)}`); o.done = (o.done || 0) + 1; o.w = false; snd('pop'); maybeDrop(0.04, o.x, o.y);
    if (T.harvests && o.done >= T.harvests) { o.dead = true; toast(`${T.name} kurudu. Canlandırabilir veya kaldırabilirsin.`); }
    else { o.dur = T.time * 1000; o.end = t + o.dur; }
    return;
  }
  showPop(o.x, o.y, `<b>${T.icon} ${T.name}</b><br>⏳ <span class="tm" data-end="${o.end}"></span><br>Hasat: ${o.done || 0}/${T.harvests || '∞'}<br><button class="btn sm b" data-act="speedTree" data-id="${o.id}">💎${gemCost(o.end - t)} Bitir</button>`);
}
function obsClick(o) {
  const B = OBS[o.type];
  const need = B.tool ? `${ic(B.tool)} ${ITEMS[B.tool].name} gerekir (sende: ${cnt(B.tool)})` : `Temizleme: ${B.cost}🪙`;
  showPop(o.x, o.y, `<b>${B.name}</b><br>${need}<br><small>Ödül: ${B.xp}⭐ ${B.coins ? B.coins + '🪙' : ''}</small><br><button class="btn sm" data-act="clearObs" data-id="${o.id}">Temizle</button>`);
}
function spClick(o) {
  switch (o.type) {
    case 'house': openFarm(); break;
    case 'orders': openOrders(); break;
    case 'shop': if (!collectShopAll()) openRoadside(); break;
    case 'market': openMarket(); break;
    case 'silo': case 'barn': storageTab = o.type; storageSel = null; openStorage(); break;
    case 'pond': openFishing(); break;
    case 'dock': openBoat(); break;
    case 'mine': openMine(); break;
  }
}
function editClick(x, y, o, unl) {
  const sel = mode.sel && byId(mode.sel);
  if (sel) {
    if (!o && unl) { sel.x = x; sel.y = y; mode.sel = null; rebuildGrid(); snd('click'); renderModeBar(); return; }
    if (o && o.id === sel.id) { mode.sel = null; renderModeBar(); return; }
  }
  if (o && o.kind !== 'obs') { mode.sel = o.id; snd('click'); renderModeBar(); }
  else if (o) toast('Engeller taşınamaz, temizlenmeleri gerekir.', 'err');
}
function placeCost(kind, type) {
  return kind === 'plot' ? plotCost() : kind === 'bld' ? BUILDINGS[type].cost : kind === 'pen' ? PENS[type].cost : kind === 'tree' ? TREES[type].cost : kind === 'decor' ? DECOR[type].cost : SPECIALS[type].cost;
}
function placeCheck(kind, type) {
  if (kind === 'plot' && countKind('plot') >= maxPlots()) return `Tarla limiti (${maxPlots()}) doldu. Seviye atla!`;
  if (kind === 'bld' && countKind('bld', type) >= 1) return 'Bu binaya zaten sahipsin.';
  if (kind === 'pen' && countKind('pen', type) >= maxPens(type)) return 'Bu barınaktan daha fazla alamazsın (seviye atla).';
  if (kind === 'sp' && countKind('sp', type) >= 1) return 'Buna zaten sahipsin.';
  if (S.coins < placeCost(kind, type)) return 'Yeterli altının yok!';
  return null;
}
function doPlace(x, y) {
  const { kind, place } = mode, err = placeCheck(kind, place);
  if (err) { toast(err, 'err'); setMode(null); return; }
  const cost = placeCost(kind, place); S.coins -= cost;
  if (kind === 'plot') newObj('plot', { crop: null, end: 0, w: false }, x, y);
  else if (kind === 'bld') { newObj('bld', { type: place, queue: [], slots: 2 }, x, y); addXP(10); }
  else if (kind === 'pen') { newObj('pen', { type: place, animals: [] }, x, y); addXP(10); toast(`Şimdi Mağaza'dan ${ANIMALS[PENS[place].animal].name.toLowerCase()} satın al!`); }
  else if (kind === 'tree') newObj('tree', { type: place, dur: TREES[place].time * 1000, end: now() + TREES[place].time * 1000, done: 0, w: false }, x, y);
  else if (kind === 'decor') {
    newObj('decor', { type: place }, x, y); addXP(Math.round(cost / 5));
    if (DECOR[place] && DECOR[place].epBonus) {
      earnParentEP(DECOR[place].epBonus, DECOR[place].name);
      toast(`⚡ ${DECOR[place].icon} ${DECOR[place].name} kuruldu! +${DECOR[place].epBonus} Enerji Puanı (EP)!`, 'good');
    }
  }
  else if (kind === 'sp') { newObj('sp', { type: place }, x, y); addXP(15); if (place === 'dock' && !S.boat) S.boat = genBoat(); }
  float(x, y, `-${cost}🪙`); snd('coin');
  if (!['plot', 'tree', 'decor'].includes(kind) || placeCheck(kind, place)) setMode(null); else renderModeBar();
}
function buyAnimal(a) {
  const A = ANIMALS[a]; if (A.lvl > S.level) return;
  const pen = S.objects.find(o => o.kind === 'pen' && PENS[o.type].animal === a && o.animals.length < PENS[o.type].cap);
  if (!pen) { toast(`Önce boş yeri olan bir ${Object.values(PENS).find(p => p.animal === a).name} gerekli!`, 'err'); return; }
  const c = animalCost(a); if (S.coins < c) { toast('Yeterli altının yok!', 'err'); return; }
  S.coins -= c; pen.animals.push({ end: null }); addXP(5); float(pen.x, pen.y, `+1 ${aniIcon(a)}`); snd('coin');
  toast(`Yeni ${A.name.toLowerCase()} ${PENS[pen.type].name}'e yerleşti!`, 'good');
}

/* ---------- genişletme ---------- */
function expReq() { const n = S.expansions; return { coins: Math.round(400 * Math.pow(n + 1, 1.4)), lvl: 4 + n * 3, tools: { deed: n + 1, mallet: n + 1, stake: n + 1 } }; }
function zoneAdjacent(z) { if (S.unlocked.includes(z)) return false; const zx = z % 4, zy = Math.floor(z / 4); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const nx = zx + dx, ny = zy + dy; return nx >= 0 && nx < 4 && ny >= 0 && ny < 3 && S.unlocked.includes(nx + ny * 4); }); }
function openExpansion(z) {
  openModal('🗺️ Çiftliği Genişlet', () => {
    const r = expReq(), adj = zoneAdjacent(z);
    let h = `<div class="center"><div class="cic" style="font-size:64px">🏞️</div>`;
    if (!adj) return h + '<p><b>Bu bölge çok uzakta!</b><br>Önce çiftliğine komşu olan arazileri (🪧) satın al.</p></div>';
    const ok = S.level >= r.lvl && S.coins >= r.coins && hasAll(r.tools);
    h += `<p>Bu araziyi satın alarak çiftliğini büyüt! (Genişletme #${S.expansions + 1})<br><small>Arazideki taş ve ağaçları temizleyince XP ve alet kazanırsın.</small></p><div class="reqs">`;
    h += `<div class="req"><span class="e">⭐</span><span class="${S.level >= r.lvl ? 'ok' : 'no'}">Seviye ${r.lvl}</span></div>`;
    h += `<div class="req"><span class="e">🪙</span><span class="${S.coins >= r.coins ? 'ok' : 'no'}">${fmtN(r.coins)}</span></div>`;
    for (const k in r.tools) h += `<div class="req">${ic(k)}<span class="${cnt(k) >= r.tools[k] ? 'ok' : 'no'}">${cnt(k)}/${r.tools[k]}</span><small>${ITEMS[k].name}</small></div>`;
    h += `</div><button class="btn big" data-act="expand" data-z="${z}" ${ok ? '' : 'disabled'}>Araziyi Satın Al</button><p class="hint">Tapu, Tokmak ve Kazık; hasat, üretim, sipariş ve ziyaretçilerden rastgele düşer.</p></div>`;
    return h;
  });
}

/* ---------- modal sistemi ---------- */
function openModal(title, render) { modal = { title, render, last: null }; $('#modal').classList.add('open'); hidePop(); drawModal(true); }
function drawModal(force) {
  if (!modal) return;
  const h = modal.render(); if (!force && h === modal.last) return;
  const body = $('#mbody'), st = body.scrollTop;
  modal.last = h; $('#mtitle').innerHTML = modal.title; body.innerHTML = h; body.scrollTop = st; updateTimers();
}
function closeModal() { modal = null; shopForm = null; $('#modal').classList.remove('open'); if (fish.raf) { cancelAnimationFrame(fish.raf); fish.raf = 0; } if (fish.state === 'run') { fish.state = 'idle'; fish.msg = '🐟 Balık kaçtı...'; } }
function updateTimers() {
  const t = now();
  document.querySelectorAll('.tm[data-end]').forEach(el => { const e = +el.dataset.end; el.textContent = e > t ? fmtT(e - t) : 'Hazır!'; });
  document.querySelectorAll('.pbar[data-s]').forEach(el => { const s = +el.dataset.s, e = +el.dataset.e; el.firstChild.style.width = clamp((t - s) / (e - s), 0, 1) * 100 + '%'; });
}

/* ---------- tohum seçici ---------- */
function openSeeds(id) {
  openModal('🌱 Tohum Seç', () => `<p class="hint">Bir tohum seç. Sonra diğer boş tarlalara <b>tıklayarak veya sürükleyerek</b> hızlıca ekebilirsin. Her hasat 2 ürün verir.</p><div class="grid">` +
    Object.keys(CROPS).map(k => {
      const c = CROPS[k], lk = c.lvl > S.level;
      return `<div class="card ${lk ? 'locked' : ''}" ${lk ? '' : `data-act="pickSeed" data-k="${k}" data-id="${id}"`}><div class="cic">${ic(k, 'big')}</div><b>${c.name}</b><small>${lk ? '🔒 Seviye ' + c.lvl : `Stok: ${cnt(k)} · ⏱ ${fmtT(c.time * 1000)}`}</small>${!lk && cnt(k) === 0 ? `<small class="no">Tohum: ${c.value}🪙</small>` : ''}</div>`;
    }).join('') + '</div>');
}

/* ---------- üretim binası ---------- */
function openBld(id) { const o = byId(id); const B = BUILDINGS[o.type]; openModal(`${B.icon} ${B.name}`, () => bldHTML(id)); }
function bldHTML(id) {
  const o = byId(id); if (!o) return ''; const t = now();
  let h = '<div class="queue">';
  for (let i = 0; i < o.slots; i++) {
    const q = o.queue[i];
    if (!q) { h += '<div class="qs"></div>'; continue; }
    const done = q.end <= t, active = !done && q.start <= t;
    h += `<div class="qs ${done ? 'done' : active ? 'active' : ''}">${ic(q.r)}${done ? '<span class="okm"><img src="assets/shared-models/resources/icon_small_yes_brown.png" alt="✔"></span><small>Hazır</small>' : active ? `<div class="pbar" data-s="${q.start}" data-e="${q.end}"><i></i></div><small class="tm" data-end="${q.end}"></small>` : '<small>Sırada</small>'}</div>`;
  }
  if (o.slots < 7) h += `<div class="qs add" data-act="bldSlot" data-id="${o.id}"><img style="width:22px;height:22px" src="assets/shared-models/resources/icon_small_plus_brown.png" alt="+"><small>💎${slotCost(o)}</small></div>`;
  h += '</div><div class="row">';
  const done = o.queue.filter(q => q.end <= t).length, act = o.queue.find(q => q.end > t);
  if (done) h += `<button class="btn y" data-act="bldCollect" data-id="${o.id}">Topla (${done})</button>`;
  if (act) h += `<button class="btn b sm" data-act="bldSpeed" data-id="${o.id}">💎${gemCost(act.end - t)} Şimdi Bitir</button>`;
  h += `<span class="hint">Kuyruk: ${o.queue.length}/${o.slots}</span></div><div class="rgrid">`;
  for (const r of BLD_RECIPES[o.type]) {
    const R = RECIPES[r], lk = R.lvl > S.level, can = !lk && hasAll(R.in) && o.queue.length < o.slots;
    h += `<div class="rcp ${lk ? 'locked' : ''}"><div class="rh">${ic(r, 'big')}<div><b>${R.name}</b>${R.out > 1 ? ' ×' + R.out : ''} <small>(depoda ${cnt(r)})</small><br><small>⏱ ${fmtT(R.time * 1000)} · ⭐${ITEMS[r].xp * R.out} · değer ${ITEMS[r].value}🪙</small></div></div>`;
    h += `<div class="ins">${Object.entries(R.in).map(([k, q]) => `<span class="${cnt(k) >= q ? 'ok' : 'no'}">${ic(k)} ${cnt(k)}/${q}</span>`).join('')}</div>`;
    h += lk ? `<div class="lk">🔒 Seviye ${R.lvl}</div>` : `<button class="btn sm" data-act="produce" data-id="${o.id}" data-r="${r}" ${can ? '' : 'disabled'}>Üret</button>`;
    h += '</div>';
  }
  return h + '</div>';
}
function produce(o, r) {
  const R = RECIPES[r]; if (R.lvl > S.level) return;
  if (o.queue.length >= o.slots) { toast('Üretim kuyruğu dolu', 'err'); return; }
  if (!hasAll(R.in)) { toast('Malzemeler eksik', 'err'); return; }
  takeAll(R.in);
  const t = now(), last = o.queue.length ? o.queue[o.queue.length - 1].end : t, start = Math.max(t, last);
  o.queue.push({ r, start, end: start + R.time * 1000 }); snd('click');
}

/* ---------- barınak ---------- */
function openPen(id) { const o = byId(id); openModal(`${PENS[o.type].name}`, () => penHTML(id)); }
function penHTML(id) {
  const o = byId(id); if (!o) return ''; const P = PENS[o.type], A = ANIMALS[P.animal], t = now();
  let h = `<div class="row"><span>Yem: ${ic(A.feed)} <b>${cnt(A.feed)}</b></span><span>Ürün: ${ic(A.product)} (${fmtT(A.time * 1000)})</span><span>Hayvan: <b>${o.animals.length}/${P.cap}</b></span></div><div class="grid">`;
  o.animals.forEach(a => {
    const st = a.end === null ? '<small class="no">Aç - besle!</small>' : a.end <= t ? `<small class="ok">${ITEMS[A.product].name} hazır!</small>` : `<div class="pbar" data-s="${a.end - A.time * 1000}" data-e="${a.end}"><i></i></div><small class="tm" data-end="${a.end}"></small>`;
    h += `<div class="card"><div class="cic">${aniIcon(P.animal)}</div>${st}</div>`;
  });
  if (o.animals.length < P.cap) h += `<div class="card" data-act="buyAnimal" data-a="${P.animal}"><div class="cic"><img style="width:36px;height:36px" src="assets/shared-models/resources/icon_small_plus_brown.png" alt="+"></div><b>${A.name} Al</b><small>${animalCost(P.animal)}🪙</small></div>`;
  h += '</div><div class="row" style="margin-top:12px">';
  h += `<button class="btn y" data-act="penAct" data-id="${o.id}">Topla & Besle</button>`;
  const prod = o.animals.filter(a => a.end && a.end > t);
  if (prod.length) { const mx = Math.max(...prod.map(a => a.end)) - t; h += `<button class="btn b sm" data-act="penSpeed" data-id="${o.id}">💎${gemCost(mx)} Hepsini Hızlandır</button>`; }
  return h + `</div><p class="hint">İpucu: Barınağa tıklamak ürünleri toplar ve aç hayvanları otomatik besler.</p>`;
}

/* ---------- siparişler ---------- */
function openOrders() { openModal('🚚 Kamyon Sipariş Panosu', ordersHTML); }
function ordersHTML() {
  const mult = curEv().k === 'truck2x' ? 2 : 1;
  let h = `<p class="hint">Siparişleri tamamlayarak altın ve XP kazan. Bazı siparişler bonus alet de verir! (${S.orders.length} sipariş yuvası)${mult > 1 ? ' <b class="ok">🚚 Kamyon Festivali: 2x Altın aktif!</b>' : ''}</p><div class="ogrid">`;
  S.orders.forEach((o, i) => {
    if (o.cool) { h += `<div class="ord cool"><div style="font-size:40px">🚚</div>Yeni sipariş geliyor<br><span class="tm" data-end="${o.cool}"></span><button class="btn sm b" data-act="orderSkip" data-i="${i}">💎1 Hemen getir</button></div>`; return; }
    const ok = hasAll(o.items);
    h += `<div class="ord ${ok ? 'can' : ''}"><div class="oi">${Object.entries(o.items).map(([k, q]) => `<div class="oit">${ic(k)}<span class="${cnt(k) >= q ? 'ok' : 'no'}">${cnt(k)}/${q}</span></div>`).join('')}</div>`;
    h += `<div class="rw">🪙 ${o.coins * mult} &nbsp; ⭐ ${o.xp} ${o.tool ? '&nbsp; +' + ic(o.tool) : ''}</div><div class="obtn"><button class="btn" data-act="orderDo" data-i="${i}" ${ok ? '' : 'disabled'}>Teslim Et</button><button class="btn r sm" data-act="orderDel" data-i="${i}" title="Siparişi sil">🗑️</button></div></div>`;
  });
  return h + '</div>';
}

/* ---------- yol kenarı dükkanı ---------- */
function sellDelay(ratio) { return (20 + 300 * Math.pow(Math.max(0, ratio - 0.6), 1.5)) * rnd(0.6, 1.4) * 1000; }
function openRoadside() { shopForm = null; openModal('🏪 Yol Kenarı Dükkanı', roadsideHTML); }
function roadsideHTML() {
  if (shopForm) {
    if (!shopForm.k) {
      const keys = Object.keys(S.items).filter(k => S.items[k] > 0).sort((a, b) => ITEMS[a].lvl - ITEMS[b].lvl);
      return `<div class="row"><button class="btn sm" data-act="shopBack">← Geri</button><b>Satılacak ürünü seç</b></div><div class="grid items">${keys.map(k => `<div class="itm" data-act="shopPick" data-k="${k}">${ic(k, 'big')}<b>${S.items[k]}</b><small>${ITEMS[k].name}</small></div>`).join('') || '<p>Deponda ürün yok.</p>'}</div>`;
    }
    const k = shopForm.k, it = ITEMS[k], base = it.value * shopForm.qty, maxP = Math.ceil(base * 1.6);
    shopForm.price = clamp(shopForm.price, 1, maxP);
    const ratio = shopForm.price / base, speed = ratio <= 0.85 ? '<span class="ok">⚡ Çok hızlı satılır</span>' : ratio <= 1.1 ? '<span class="ok">Normal hızda satılır</span>' : ratio <= 1.35 ? '<span>🐢 Biraz bekletir</span>' : '<span class="no">🐌 Yavaş satılır</span>';
    return `<div class="row"><button class="btn sm" data-act="shopBack">← Geri</button></div><div class="center"><div style="font-size:56px">${ic(k, 'big')}</div><h3 style="margin:4px">${it.name}</h3><small>Depoda: ${cnt(k)} · Birim değer: ${it.value}🪙</small>
      <div class="pricebox">Adet: <button class="btn sm" data-act="shopQty" data-d="-1">−</button><span class="val">${shopForm.qty}</span><button class="btn sm" data-act="shopQty" data-d="1">+</button></div>
      <div class="pricebox">Fiyat: <button class="btn sm r" data-act="shopPrice" data-d="-5">−5</button><button class="btn sm r" data-act="shopPrice" data-d="-1">−</button><span class="val">${shopForm.price}🪙</span><button class="btn sm" data-act="shopPrice" data-d="1">+</button><button class="btn sm" data-act="shopPrice" data-d="5">+5</button></div>
      <div class="row" style="justify-content:center"><button class="btn sm b" data-act="shopPrice" data-set="min">En Düşük</button><button class="btn sm b" data-act="shopPrice" data-set="sug">Önerilen (${base})</button><button class="btn sm b" data-act="shopPrice" data-set="max">En Yüksek (${maxP})</button></div>
      <p>${speed}</p><button class="btn big y" data-act="shopList">Satışa Koy</button></div>`;
  }
  let h = `<p class="hint">Ürünlerini tezgâha koy, kasabalılar gelip satın alsın. Fiyat yükseldikçe satış gecikir.</p><div class="grid">`;
  S.shop.list.forEach((l, i) => {
    if (!l) { h += `<div class="card slot" data-act="shopSlot" data-i="${i}"><div class="cic"><img style="width:36px;height:36px" src="assets/shared-models/resources/icon_small_plus_brown.png" alt="+"></div><b>Boş Tezgâh</b><small>Ürün eklemek için tıkla</small></div>`; return; }
    if (l.sold) h += `<div class="card slot sold" data-act="shopCollect" data-i="${i}"><div class="cic">💰</div><b>SATILDI!</b><small>${l.qty}× ${ITEMS[l.k].name}</small><button class="btn sm y">Topla ${l.price}🪙</button></div>`;
    else h += `<div class="card slot"><div class="cic">${ic(l.k, 'big')}</div><b>${l.qty}× ${ITEMS[l.k].name}</b><small>${l.price}🪙 · alıcı bekleniyor...</small><button class="btn sm r" data-act="shopCancel" data-i="${i}">Geri Al</button></div>`;
  });
  if (S.shop.slots < 10) h += `<div class="card slot" data-act="shopBuySlot"><div class="cic">🔓</div><b>Yeni Tezgâh</b><small>💎${4 + (S.shop.slots - 4) * 3}</small></div>`;
  return h + '</div>';
}
function collectShopAll() {
  let n = 0, sum = 0;
  S.shop.list.forEach((l, i) => { if (l && l.sold) { addCoins(l.price); stat('sales'); sum += l.price; S.shop.list[i] = null; n++; } });
  if (n) { const o = S.objects.find(q => q.kind === 'sp' && q.type === 'shop'); if (o) float(o.x, o.y, `+${sum}🪙`); snd('coin'); toast(`💰 ${n} satıştan ${sum} altın topladın!`, 'good'); }
  return n > 0;
}

/* ---------- pazar ---------- */
function openMarket() { openModal('📰 Kasaba Pazarı', marketHTML); }
function marketHTML() {
  let h = `<div class="row"><span class="hint" style="margin:0">Kasabalıların sattığı ürünler. Yeni ilanlar: <b class="tm" data-end="${S.market.refreshAt}"></b></span><button class="btn sm b" data-act="marketRefresh">💎2 Hemen Yenile</button></div><div class="grid">`;
  S.market.offers.forEach((o, i) => {
    if (o.sold) { h += `<div class="card locked"><div class="cic"><img style="width:32px;height:32px" src="assets/shared-models/resources/icon_small_yes_brown.png" alt="✔"></div><b>Satıldı</b><small>${o.seller}</small></div>`; return; }
    h += `<div class="card"><small>${o.seller}</small><div class="cic">${ic(o.k, 'big')}</div><b>${o.qty}× ${ITEMS[o.k].name}</b><button class="btn sm" data-act="marketBuy" data-i="${i}" ${S.coins >= o.price ? '' : 'disabled'}>${o.price}🪙</button></div>`;
  });
  return h + '</div>';
}

/* ---------- depo ---------- */
function openStorage() { openModal('🏚️ Depo', storageHTML); }
function storageHTML() {
  const st = storageTab, keys = Object.keys(S.items).filter(k => ITEMS[k].store === st && S.items[k] > 0).sort((a, b) => ITEMS[a].lvl - ITEMS[b].lvl || ITEMS[a].cat.localeCompare(ITEMS[b].cat));
  const u = used(st), c = cap(st);
  let h = `<div class="tabs"><button class="tab ${st === 'silo' ? 'on' : ''}" data-act="storageTab" data-t="silo">🌾 Silo (${used('silo')}/${cap('silo')})</button><button class="tab ${st === 'barn' ? 'on' : ''}" data-act="storageTab" data-t="barn">📦 Ambar (${used('barn')}/${cap('barn')})</button></div>`;
  h += `<div class="capbar ${u >= c ? 'full' : ''}"><i style="width:${Math.min(100, u / c * 100)}%"></i><span>${u} / ${c}</span></div><div class="grid items">`;
  h += keys.map(k => `<div class="itm ${storageSel === k ? 'sel' : ''}" data-act="storageSel" data-k="${k}">${ic(k, 'big')}<b>${S.items[k]}</b><small>${ITEMS[k].name}</small></div>`).join('') || '<p class="hint">Burası boş.</p>';
  h += '</div>';
  if (storageSel && cnt(storageSel) > 0) {
    const it = ITEMS[storageSel], sp = Math.max(1, Math.floor(it.value / 2));
    let src = '';
    if (it.cat === 'crop') src = `Tarlada yetişir (${fmtT(CROPS[it.key].time * 1000)})`;
    else if (it.cat === 'product') src = `${BUILDINGS[RECIPES[it.key].b].name}'nda üretilir`;
    else if (it.cat === 'animal') src = `${ANIMALS[it.src].name} üretir`;
    else if (it.cat === 'fruit') src = `${TREES[it.src].name}'ndan toplanır`;
    else if (it.cat === 'fish') src = 'Balık Göleti\'nde yakalanır';
    else if (it.cat === 'ore') src = 'Maden Ocağı\'ndan çıkarılır';
    else src = 'Alet: hasat, üretim, sipariş ve ziyaretçilerden düşer';
    h += `<div class="infobox"><div>${ic(storageSel, 'big')}</div><div style="flex:1"><b>${it.name}</b> (${cnt(storageSel)} adet)<br><small>${src} · Değer: ${it.value}🪙</small></div><button class="btn sm y" data-act="quickSell" data-n="1">1 Sat (+${sp}🪙)</button><button class="btn sm r" data-act="quickSell" data-n="all">Hepsini Sat (+${sp * cnt(storageSel)}🪙)</button></div>`;
  }
  const tools = st === 'silo' ? ['nail', 'screw', 'panel'] : ['bolt', 'plank', 'tape'], lvl = st === 'silo' ? S.siloLvl : S.barnLvl, need = lvl + 1;
  const ok = tools.every(k => cnt(k) >= need);
  h += `<div class="sect">⬆️ ${st === 'silo' ? 'Siloyu' : 'Ambarı'} Geliştir (Sv.${lvl} → ${lvl + 1}, +25 kapasite)</div><div class="reqs">${tools.map(k => `<div class="req">${ic(k)}<span class="${cnt(k) >= need ? 'ok' : 'no'}">${cnt(k)}/${need}</span><small>${ITEMS[k].name}</small></div>`).join('')}</div><div class="center"><button class="btn" data-act="upgradeStore" ${ok ? '' : 'disabled'}>Geliştir</button></div>`;
  return h;
}

/* ---------- mağaza ---------- */
function openShop() { openModal('🛒 Mağaza', shopHTML); }
function shopCard(icon, name, sub, lock, btn) { return `<div class="card ${lock ? 'locked' : ''}"><div class="cic">${icon}</div><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}${lock ? `<div class="lk">🔒 Seviye ${lock}</div>` : btn}</div>`; }
function buyBtn(kind, type, price, dis, label) { return `<button class="btn sm" data-act="buy" data-kind="${kind}" data-type="${type}" ${dis ? 'disabled' : ''}>${label || price + '🪙'}</button>`; }
function shopHTML() {
  const tabs = [['field', '🌾 Tarla & Ağaç'], ['animal', '🐄 Hayvanlar'], ['build', '🏭 Üretim'], ['decor', '🌷 Dekorasyon'], ['tools', '🧰 Aletler']];
  let h = `<div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${shopTab === k ? 'on' : ''}" data-act="shopTab" data-t="${k}">${n}</button>`).join('')}</div><div class="grid">`;
  if (shopTab === 'field') {
    const n = countKind('plot'), c = plotCost();
    h += shopCard(`<img class="res-img" src="assets/sliced/card_4.png" alt="Tarla">`, 'Tarla', `${n}/${maxPlots()} tarla`, 0, buyBtn('plot', 'plot', c, n >= maxPlots() || S.coins < c));
    for (const k in TREES) { const T = TREES[k]; h += shopCard(T.icon + ITEMS[T.fruit].icon, T.name, `${ITEMS[T.fruit].name} · ${fmtT(T.time * 1000)} · ${T.harvests ? T.harvests + ' hasat' : 'sınırsız'}`, T.lvl > S.level ? T.lvl : 0, buyBtn('tree', k, T.cost, S.coins < T.cost)); }
  } else if (shopTab === 'animal') {
    for (const k in PENS) {
      const P = PENS[k], A = ANIMALS[P.animal], lk = P.lvl > S.level ? P.lvl : 0, n = countKind('pen', k), mx = maxPens(k);
      h += shopCard(`<img class="res-img" src="assets/sliced/card_6.png" alt="Çit">` + aniIcon(P.animal), P.name, `${n}/${mx} · ${P.cap} ${A.name.toLowerCase()} kapasiteli`, lk, buyBtn('pen', k, P.cost, n >= mx || S.coins < P.cost));
      const ac = animalCost(P.animal), ca = animalCap(P.animal), na = animalCount(P.animal);
      h += shopCard(aniIcon(P.animal), A.name, `${na}/${ca} · ${ic(A.product)} her ${fmtT(A.time * 1000)}`, lk, `<button class="btn sm" data-act="buyAnimal" data-a="${P.animal}" ${na >= ca || S.coins < ac ? 'disabled' : ''}>${ac}🪙</button>`);
    }
  } else if (shopTab === 'build') {
    for (const k in BUILDINGS) {
      const B = BUILDINGS[k], own = countKind('bld', k) > 0;
      h += shopCard(B.icon, B.name, BLD_RECIPES[k].slice(0, 5).map(r => ic(r)).join(' '), B.lvl > S.level ? B.lvl : 0, own ? '<small class="ok">✔ Sahipsin</small>' : buyBtn('bld', k, B.cost, S.coins < B.cost));
    }
    const DK = SPECIALS.dock, ownD = hasDock();
    h += shopCard('🚢', DK.name, 'Büyük nehir gemisi sevkiyatları', DK.lvl > S.level ? DK.lvl : 0, ownD ? '<small class="ok">✔ Sahipsin</small>' : buyBtn('sp', 'dock', DK.cost, S.coins < DK.cost));
    const P = SPECIALS.pond, own = hasPond();
    h += shopCard(`<img class="res-img" src="assets/sliced/card_7.png" alt="Gölet">`, P.name, 'Balık tut: 🐟🐠🦐🦀🦞', P.lvl > S.level ? P.lvl : 0, own ? '<small class="ok">✔ Sahipsin</small>' : buyBtn('sp', 'pond', P.cost, S.coins < P.cost));
    const MN = SPECIALS.mine, ownM = hasMine();
    h += shopCard(ic('pickaxe', 'big'), MN.name, 'Cevher çıkar: kömür, demir, altın, platin', MN.lvl > S.level ? MN.lvl : 0, ownM ? '<small class="ok">✔ Sahipsin</small>' : buyBtn('sp', 'mine', MN.cost, S.coins < MN.cost));
  } else if (shopTab === 'decor') {
    h = h.replace('<div class="grid">', `<p class="hint">Dekorasyonlar XP verir ve çiftliğinin güzelliğini artırır. Güzellik: <b>${beauty()}</b> → daha sık ziyaretçi ve +%${Math.round(Math.min(50, beauty() / 10))} ziyaretçi ödülü.</p><div class="grid">`);
    for (const k in DECOR) { const D = DECOR[k]; h += shopCard(D.icon, D.name, `+${D.beauty} güzellik · ${Math.round(D.cost / 5)}⭐`, D.lvl > S.level ? D.lvl : 0, buyBtn('decor', k, D.cost, S.coins < D.cost)); }
  } else {
    h += shopCard(ic('axe', 'big'), 'Balta', 'Yabani ağaçları keser', 0, `<button class="btn sm" data-act="buyTool" data-k="axe" data-c="40">40🪙</button>`);
    h += shopCard(ic('pickaxe', 'big'), 'Kazma', 'Kaya kırar / Madende 2 cevher', 0, `<button class="btn sm" data-act="buyTool" data-k="pickaxe" data-c="60">60🪙</button>`);
    h += shopCard('🧨', 'Dinamit', 'Madende 3 cevher patlatır', S.level < 11 ? 11 : 0, `<button class="btn sm" data-act="buyTool" data-k="dynamite" data-c="85">85🪙</button>`);
    h += shopCard('🪏', 'Kürek', 'Madende 4 cevher çıkarır', S.level < 11 ? 11 : 0, `<button class="btn sm" data-act="buyTool" data-k="shovel" data-c="110">110🪙</button>`);
    h += shopCard('🐛', 'Solucan ×5', 'Balık yemi', 0, `<button class="btn sm" data-act="buyTool" data-k="lure" data-c="25" data-q="5">25🪙</button>`);
    for (const k of ['nail', 'screw', 'panel', 'bolt', 'plank', 'tape', 'deed', 'mallet', 'stake']) h += shopCard(ic(k, 'big'), ITEMS[k].name, `Sende: ${cnt(k)}`, 0, `<button class="btn sm b" data-act="buyTool" data-k="${k}" data-g="5">💎5</button>`);
  }
  return h + '</div>';
}

/* ---------- balıkçılık ---------- */
function openFishing() { fish.msg = ''; fish.state = 'idle'; openModal('🎣 Balık Göleti', fishHTML); }
function fishHTML() {
  const caught = Object.keys(FISH).map(k => `<span title="${FISH[k].name}">${FISH[k].icon} ${S.made[k] || 0}</span>`).join(' &nbsp; ');
  return `<div class="fishwrap"><div class="lake"><span style="top:38%">🐟</span><span style="top:64%;animation-delay:-3s;animation-duration:9s">🐠</span><span style="top:52%;animation-delay:-5s;animation-duration:12s">🦐</span>${fish.state === 'run' ? '<span class="bob">🔴</span>' : ''}</div>
  <div class="row" style="justify-content:center"><span>Yem: ${ic('lure')} <b>${cnt('lure')}</b></span><button class="btn sm b" data-act="buyLure">5 Solucan Al - 25🪙</button></div>
  <div class="fishbar"><div class="fz" style="left:${fish.zone[0]}%;width:${fish.zone[1] - fish.zone[0]}%"></div><div class="fg" style="left:${fish.gold[0]}%;width:${fish.gold[1] - fish.gold[0]}%"></div><div class="needle" id="needle" style="left:${fish.pos}%"></div></div>
  ${fish.state === 'run' ? '<button class="btn big r" data-act="fishPull">🎣 ÇEK!</button>' : '<button class="btn big b" data-act="fishCast">🎣 Olta At (1 solucan)</button>'}
  <div class="fishres">${fish.msg}</div><p class="hint">İbre <b style="color:#1e8238">yeşil</b> alandayken çek! <b style="color:#b57c00">Altın</b> alan nadir deniz canlıları ve hazine getirir.<br>Yakalananlar: ${caught}</p></div>`;
}
function fishLoop(ts) {
  if (document.hidden || fish.state !== 'run') { fish.raf = 0; fish.last = 0; return; }
  const dt = fish.last ? Math.min(50, ts - fish.last) : 16; fish.last = ts;
  fish.pos += fish.dir * fish.speed * dt / 16;
  if (fish.pos >= 100) { fish.pos = 100; fish.dir = -1; } if (fish.pos <= 0) { fish.pos = 0; fish.dir = 1; }
  const n = document.getElementById('needle'); if (n) n.style.left = fish.pos + '%';
  fish.raf = requestAnimationFrame(fishLoop);
}
function fishCast() {
  if (cnt('lure') < 1) { toast('Solucanın kalmadı! Satın al.', 'err'); return; }
  addI('lure', -1);
  const gm = curEv().k === 'fish2x' ? 2 : 1;
  const w = rnd(16, 26), z0 = rnd(5, 95 - w), gw = Math.min(w - 2, rnd(3.5, 6.5) * gm), g0 = z0 + rnd(0, w - gw);
  Object.assign(fish, { state: 'run', pos: 0, dir: 1, speed: rnd(0.9, 1.5) + Math.min(1, S.level * 0.02), zone: [z0, z0 + w], gold: [g0, g0 + gw], msg: 'Olta atıldı... dikkat!', last: 0 });
  snd('splash'); drawModal(true); fish.raf = requestAnimationFrame(fishLoop);
}
function fishPull() {
  if (fish.state !== 'run') return;
  cancelAnimationFrame(fish.raf); fish.raf = 0; fish.state = 'idle';
  const p = fish.pos, pond = S.objects.find(o => o.kind === 'sp' && o.type === 'pond') || { x: 9, y: 5 };
  let k = null;
  if (p >= fish.gold[0] && p <= fish.gold[1]) k = wpick({ yengec: 45, istakoz: 25, chest: 30 });
  else if (p >= fish.zone[0] && p <= fish.zone[1]) k = wpick({ hamsi: 50, levrek: 32, karides: 18 });
  if (!k) { fish.msg = '💨 Kaçırdın! Balık kaçtı...'; snd('err'); return; }
  if (k === 'chest') {
    const r = wpick({ tool: 5, gems: 2, coins: 3 });
    if (r === 'tool') { const t = randomTool(), q = ri(1, 2); addI(t, q); fish.msg = `🧰 Hazine sandığı! ${q}× ${ic(t)} ${ITEMS[t].name}`; }
    else if (r === 'gems') { const q = ri(1, 2); S.gems += q; fish.msg = `🧰 Hazine sandığı! +${q} 💎`; }
    else { const q = ri(40, 100); addCoins(q); fish.msg = `🧰 Hazine sandığı! +${q} 🪙`; }
    snd('coin'); confetti(); return;
  }
  if (!canAdd(k, 1)) { fish.msg = 'Ambar dolu! Balığı bırakmak zorunda kaldın.'; snd('err'); return; }
  gainI(k, 1); addXP(ITEMS[k].xp); stat('fish'); snd('fish');
  fish.msg = `🎉 ${ic(k)} ${ITEMS[k].name} yakaladın! +${ITEMS[k].xp}⭐`; float(pond.x, pond.y, `+1 ${ITEMS[k].icon}`);
}

/* ---------- ziyaretçiler ---------- */
function openVisitor(i) {
  openModal('👋 Ziyaretçi', () => {
    const v = S.visitors[i]; if (!v) return '<p>Ziyaretçi gitti.</p>';
    const ok = hasAll(v.items), cm = curEv().k === 'vis2x' ? 1.5 : 1, xm = curEv().k === 'vis2x' ? 2 : 1;
    return `<div class="center"><div style="font-size:74px">${v.icon}</div><h3 style="margin:4px">${v.name}</h3><p>"Merhaba komşu! Şunları bana satar mısın?"</p>${cm > 1 ? '<p class="ok">🎉 Komşu Şenliği bonusu aktif!</p>' : ''}<div class="oi" style="margin:10px 0">${Object.entries(v.items).map(([k, q]) => `<div class="oit">${ic(k)}<span class="${cnt(k) >= q ? 'ok' : 'no'}">${cnt(k)}/${q}</span><small>${ITEMS[k].name}</small></div>`).join('')}</div><div class="rw">Ödül: 🪙 ${Math.round(v.coins * cm)} &nbsp; ⭐ ${Math.round(v.xp * xm)} ${v.tool ? '&nbsp; +' + ic(v.tool) : ''}</div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn big" data-act="visitorGive" data-i="${i}" ${ok ? '' : 'disabled'}>Sat</button><button class="btn r" data-act="visitorDecline" data-i="${i}">Reddet</button></div></div>`;
  });
}

/* ---------- nehir gemisi & kasalar ---------- */
function genBoat() {
  const pool = Object.keys(ITEMS).filter(k => ITEMS[k].cat !== 'tool' && ITEMS[k].cat !== 'ore' && !ITEMS[k].noOrder && canMake(k));
  if (!pool.length) pool.push('wheat');
  const types = [];
  for (let i = 0; i < Math.min(3, pool.length); i++) types.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const crates = []; let bonusC = 0, bonusX = 0;
  for (const k of types) {
    const it = ITEMS[k], qty = clamp(Math.round(rnd(16, 36 + S.level * 2) / it.value), 1, it.cat === 'crop' ? 12 : 4);
    for (let j = 0; j < 2; j++) {
      const c = Math.round(it.value * qty * 1.45), x = Math.round(it.xp * qty * 1.5 + 3);
      crates.push({ k, qty, coins: c, xp: x, done: false }); bonusC += c; bonusX += x;
    }
  }
  return { crates, leaveAt: now() + 900000, bonusCoins: Math.round(bonusC * 0.4), bonusXp: Math.round(bonusX * 0.5 + 15) };
}
function openBoat() {
  openModal('🚢 Nehir İskelesi', () => {
    if (!hasDock()) return `<div class="center"><div style="font-size:74px">⚓</div><h3>Nehir İskelesi Henüz Kurulmadı</h3><p>Seviye 7'den itibaren <b>Mağaza &gt; Üretim</b> sekmesinden Nehir İskelesi (${SPECIALS.dock.cost}🪙) inşa ederek büyük gemi sevkiyatlarına başlayabilirsin!</p><button class="btn" data-act="openShop">🛒 Mağazayı Aç</button></div>`;
    if (!S.boat) S.boat = genBoat();
    const b = S.boat;
    if (b.arriveAt) return `<div class="boatbox center"><div class="boatship">🌊🚢</div><h3>Yeni Gemi Yolda!</h3><p>Varış süresi: <b class="tm" data-end="${b.arriveAt}"></b></p><button class="btn b" data-act="boatSkip">💎2 Gemiyi Hemen Yanaştır</button></div>`;
    const mult = curEv().k === 'boat2x' ? 1.5 : 1, filled = b.crates.filter(c => c.done).length, all = filled === b.crates.length;
    let h = `<div class="boatbox"><div class="row" style="justify-content:space-between;margin:0"><div><span class="boatship">🚢</span></div><div style="flex:1"><b>Buharlı Nehir Gemisi</b> (${filled}/${b.crates.length} kasa hazır)<br><small>Kalkışa kalan: <b class="tm" data-end="${b.leaveAt}"></b></small><br><small>Tamamlama Bonusu: <b>+${Math.round(b.bonusCoins * mult)}🪙 +${Math.round(b.bonusXp * mult)}⭐ +1💎 +1🎁 Alet</b></small>${mult > 1 ? '<br><b class="ok">🚢 Nehir Ticareti Günü: +50% Ödül!</b>' : ''}</div><div>${all ? `<button class="btn big y" data-act="boatSend">🚢 Gemiyi Uğurla!</button>` : `<button class="btn sm r" data-act="boatEarly">Boş Gönder</button>`}</div></div></div>`;
    h += `<div class="crates">` + b.crates.map((c, i) => {
      if (c.done) return `<div class="crate filled"><div>📦✔</div><b>${c.qty}× ${ITEMS[c.k].name}</b><small>Yüklendi!</small></div>`;
      const ok = cnt(c.k) >= c.qty;
      return `<div class="crate"><div>${ic(c.k, 'big')}</div><b>${c.qty}× ${ITEMS[c.k].name}</b><small class="${ok ? 'ok' : 'no'}">Depoda: ${cnt(c.k)}/${c.qty}</small><small>+${Math.round(c.coins * mult)}🪙 +${Math.round(c.xp * mult)}⭐</small><button class="btn sm" data-act="boatFill" data-i="${i}" ${ok ? '' : 'disabled'}>Kasayı Doldur</button></div>`;
    }).join('') + `</div>`;
    return h;
  });
}

/* ---------- maden ocağı ---------- */
let mineMsg = '';
function openMine() {
  mineMsg = '';
  openModal('⛏️ Maden Ocağı', () => {
    if (!hasMine()) return `<div class="center"><div style="font-size:70px">${ic('pickaxe', 'big')}</div><h3>Maden Ocağı Kurulmadı</h3><p>Seviye 11'de Mağaza &gt; Üretim sekmesinden Maden Ocağı kurabilirsin.</p></div>`;
    const tools = [['pickaxe', 'Kazma', 2], ['dynamite', 'Dinamit', 3], ['shovel', 'Kürek', 4]];
    const ores = Object.keys(ORES).map(k => `<span>${ic(k)} ${ORES[k].name}: <b>${cnt(k)}</b></span>`).join(' &nbsp; ');
    return `<div class="minebox"><h3 style="margin:4px 0">Derin Cevher Damarı</h3><small>Cevherleri çıkar, <b>İzabe Fırını</b>'nda külçe ve miğfere dönüştür, <b>Kuyumcu</b>'da mücevher işle!</small>
      <div class="minetools">${tools.map(([k, n, yld]) => `<div class="mcard"><div style="font-size:36px">${ic(k, 'big')}</div><b>${n}</b> (Sende: ${cnt(k)})<br><small>${yld} cevher çıkarır</small><br><button class="btn sm y" style="margin-top:6px" data-act="mineDig" data-k="${k}" data-n="${yld}" ${cnt(k) > 0 ? '' : 'disabled'}>Kaz (${yld}×)</button></div>`).join('')}</div>
      ${mineMsg ? `<p style="margin:12px 0 0;font-weight:900;color:#ffe066">${mineMsg}</p>` : ''}</div>
      <div class="infobox" style="justify-content:center">${ores}</div>`;
  });
}

/* ---------- şans çarkı ---------- */
const WHEEL = [
  { label: '150🪙', color: '#f39c12', r: { coins: 150 } },
  { label: '1× Alet', color: '#2ecc71', r: { tool: 1 } },
  { label: '300🪙', color: '#3498db', r: { coins: 300 } },
  { label: '2💎', color: '#9b59b6', r: { gems: 2 } },
  { label: '80🪙', color: '#e67e22', r: { coins: 80 } },
  { label: '2× Alet', color: '#1abc9c', r: { tool: 2 } },
  { label: '600🪙', color: '#e74c3c', r: { coins: 600 } },
  { label: '5💎 İkramiye', color: '#f1c40f', r: { gems: 5, coins: 200 } },
];
let wheelSpinning = false, wheelDeg = 0, wheelRenderDeg = 0, wheelMsg = '';
function wheelFree() { return S.wheel.lastFree !== dayStr(now()); }
function openWheel() {
  wheelMsg = ''; wheelRenderDeg = wheelDeg;
  openModal('🎡 Şans Çarkı', () => {
    const free = wheelFree();
    const slices = WHEEL.map((w, i) => {
      const a0 = (i * 45 - 90) * Math.PI / 180, a1 = ((i + 1) * 45 - 90) * Math.PI / 180;
      const x0 = 100 + 94 * Math.cos(a0), y0 = 100 + 94 * Math.sin(a0), x1 = 100 + 94 * Math.cos(a1), y1 = 100 + 94 * Math.sin(a1);
      const mid = i * 45 + 22.5;
      return `<path d="M100,100 L${x0.toFixed(1)},${y0.toFixed(1)} A94,94 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${w.color}" stroke="#4a2b13" stroke-width="2.5"/><text x="100" y="34" transform="rotate(${mid} 100 100)" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="900" stroke="#2e1909" stroke-width=".6">${w.label}</text>`;
    }).join('');
    return `<div class="wheelwrap"><p class="hint" style="margin:0">Her gün 1 ücretsiz çevirme hakkın var! Ekstra çevirme 💎3.</p>
      <div class="wheelstage"><div class="wheelptr">🔻</div>
        <svg id="wheelDisc" viewBox="0 0 200 200" style="transform:rotate(${wheelRenderDeg}deg)"><circle cx="100" cy="100" r="97" fill="#4a2b13"/>${slices}<circle cx="100" cy="100" r="16" fill="#ffe066" stroke="#4a2b13" stroke-width="3"/><text x="100" y="105" text-anchor="middle" font-size="14">⭐</text></svg>
      </div>
      ${wheelMsg ? `<div class="rw" style="font-size:18px;color:#1e8238">${wheelMsg}</div>` : ''}
      <button class="btn big ${free ? 'y' : 'b'}" data-act="spinWheel" ${wheelSpinning ? 'disabled' : ''}>${free ? '🎡 ÜCRETSİZ ÇEVİR!' : '🎡 Çevir (💎3)'}</button></div>`;
  });
}

/* ---------- yardımcı tilki efe (farmer_fox_npc.png) ---------- */
function openHelper() {
  openModal('🦊 Yardımcı Tilki Efe', () => {
    const H = S.helper, t = now();
    const foxHero = `<img class="mascot-fox" src="assets/sliced/fox_farmer.png" alt="Tilki Efe">`;
    if (H.state === 'run' && t < H.readyAt) return `<div class="center">${foxHero}<h3>Tilki Efe Kasabada Arıyor...</h3><p><b>${ic(H.k)} ${ITEMS[H.k].name}</b> için en ucuz satıcıları buluyor.</p><p>Dönüş: <b class="tm" data-end="${H.readyAt}"></b></p><button class="btn sm b" data-act="helperSkip">💎1 Hemen Getir</button></div>`;
    if (H.state === 'rest' && t < H.readyAt) return `<div class="center">${foxHero}<h3>Tilki Efe Dinleniyor</h3><p>Yeni sipariş için hazır olmasına: <b class="tm" data-end="${H.readyAt}"></b></p><button class="btn sm b" data-act="helperSkip">💎1 Uyandır</button></div>`;
    if (H.state === 'offers' && H.offers) {
      return `<div class="center">${foxHero}<h3>Tilki Efe Harika Teklifler Buldu!</h3><p>"Patron, kasabayı dolaştım ve <b>${ITEMS[H.k].name}</b> için şu 3 fırsatı buldum:"</p><div class="reqs">${H.offers.map((o, i) => `<div class="card" style="min-width:140px"><div class="cic">${ic(H.k, 'big')}</div><b>${o.qty}× ${ITEMS[H.k].name}</b><small>İndirimli fırsat</small><button class="btn sm y" data-act="helperBuy" data-i="${i}" ${S.coins >= o.price ? '' : 'disabled'}>${o.price}🪙 Al</button></div>`).join('')}</div><button class="btn sm r" data-act="helperCancel">Vazgeç</button></div>`;
    }
    const list = Object.keys(ITEMS).filter(k => ITEMS[k].cat !== 'tool' && ITEMS[k].lvl <= S.level);
    return `<div class="row">${foxHero}<p class="hint" style="flex:1;margin:0"><b>Tilki Efe:</b> "Hangi ürüne sıkıştın? Söyle, 30 saniyede kasabadan indirimli bulup getireyim!"</p></div><div class="grid items">${list.map(k => `<div class="itm" data-act="helperSend" data-k="${k}">${ic(k, 'big')}<b>${cnt(k)}</b><small>${ITEMS[k].name}</small></div>`).join('')}</div>`;
  });
}

/* ---------- canlı etkinlikler ---------- */
function openEvent() {
  openModal('🎪 Çiftlik Etkinlikleri', () => {
    const ev = curEv();
    return `<div class="center"><div style="font-size:68px">${ev.icon}</div><h2 style="margin:4px">${ev.name}</h2><p style="font-size:15.5px">${ev.desc}</p><p class="hint">Yeni etkinliğe kalan süre: <b class="tm" data-end="${S.event.endAt}"></b></p></div><div class="sect">Tüm Etkinlikler</div><div class="grid">${EVENTS.map(e => `<div class="card" style="${e.k === ev.k ? 'border-color:#279b37;background:#efffe6' : ''}"><div class="cic">${e.icon}</div><b>${e.name}</b><small>${e.desc}</small></div>`).join('')}</div>`;
  });
}

function spawnTruck() {
  const b = S.objects.find(q => q.kind === 'sp' && q.type === 'orders') || { x: 7, y: 1 };
  const el = document.createElement('div'); el.className = 'truck-anim'; el.textContent = '🚚💨';
  el.style.left = isoX(b.x, b.y) + 'px'; el.style.top = (isoY(b.x, b.y) - TS * 0.6) + 'px';
  $('#farm').appendChild(el);
  requestAnimationFrame(() => { el.style.left = isoX(GW + 1, b.y + 1) + 'px'; el.style.top = (isoY(GW + 1, b.y + 1) - TS * 0.6) + 'px'; el.style.opacity = '0.2'; });
  setTimeout(() => el.remove(), 1800);
}

/* ---------- başarımlar ---------- */
function achClaimable() { return ACH.filter(a => { const t = S.ach[a.k] || 0; return t < 3 && (S.stats[a.k] || 0) >= a.t[t]; }).length; }
function openAch() {
  openModal('🏆 Başarımlar', () => ACH.map(a => {
    const t = S.ach[a.k] || 0, v = S.stats[a.k] || 0, goal = a.t[Math.min(t, 2)], can = t < 3 && v >= goal;
    return `<div class="achc"><div class="e">${a.icon}</div><div class="info"><b>${a.name}</b> <span class="stars">${'★'.repeat(t)}${'☆'.repeat(3 - t)}</span><br><small>${a.d}: ${fmtN(Math.min(v, goal))}/${fmtN(goal)}</small><div class="qp" style="margin-top:4px"><i style="width:${Math.min(100, v / goal * 100)}%"></i></div></div>${t >= 3 ? '<b class="ok">TAMAM ✔</b>' : `<button class="btn sm y" data-act="claimAch" data-k="${a.k}" ${can ? '' : 'disabled'}>${rewardStr(ACH_REWARD[t])}</button>`}</div>`;
  }).join(''));
}

/* ---------- çiftlik / ayarlar ---------- */
function openFarm() { openModal('🏡 ' + S.farmName, farmHTML); }
function farmHTML() {
  const tabs = [['stats', '📊 İstatistik'], ['help', '❓ Nasıl Oynanır'], ['settings', '⚙️ Ayarlar']];
  let h = `<div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${farmTab === k ? 'on' : ''}" data-act="farmTab" data-t="${k}">${n}</button>`).join('')}</div>`;
  if (farmTab === 'stats') {
    const st = S.stats, play = Math.floor((now() - S.created) / 86400000);
    const rows = [['⭐ Seviye', S.level], ['🪙 Toplam kazanılan', fmtN(st.coinsEarned || 0)], ['🌾 Hasat', st.harvest || 0], ['🌱 Ekim', st.planted || 0], ['🏭 Üretim', st.produce || 0], ['🐔 Hayvan ürünü', st.animal || 0], ['🚚 Kamyon siparişi', st.orders || 0], ['🚢 Gemi sevkiyatı', st.boats || 0], ['🏪 Dükkan satışı', st.sales || 0], ['👵 Ziyaretçi', st.visitors || 0], ['🎣 Balık', st.fish || 0], ['⛏️ Maden cevheri', st.mined || 0], ['🪓 Temizlenen engel', st.cleared || 0], ['🗺️ Genişletme', S.expansions], ['🌷 Güzellik', beauty()], ['🟫 Tarla', countKind('plot')], ['📅 Çiftlik yaşı', play + ' gün']];
    h += `<div class="stats">${rows.map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('')}</div>`;
  } else if (farmTab === 'help') {
    h += `<ul class="helpl">
      <li>⚡ <b>Kısayollar:</b> Sağ alttaki <b>💧 Sula [Q]</b> tüm büyüyen ekinleri %25 hızlandırır (3 dakikada bir), <b>🌾 Topla [E]</b> hazır tarlaların hepsini tek seferde hasat eder.</li>
      <li>🌾 <b>Tarlalar:</b> Boş tarlaya tıkla, tohum seç. Hazır ürünlere tıkla veya <b>fareyle sürükle</b> → hepsini topla.</li>
      <li>🐔🐷🐄 <b>Hayvancılık:</b> Tavuk, İnek, Domuz, Koyun ve Keçi besleyip ürünlerini topla.</li>
      <li>🏭 <b>16 Üretim Binası & 72 Tarif:</b> Ekmekten pizzaya, ananas suyundan demir miğfer ve kraliyet yüzüğüne kadar üretim zinciri kur.</li>
      <li>🚚 <b>Kamyon</b>, 🚢 <b>Nehir Gemisi (Sv.7)</b>, 🏪 <b>Dükkan</b>, 📰 <b>Pazar</b> ve 🦊 <b>Tilki Efe</b> ile ticaret yap.</li>
      <li>🎣 <b>Balık Göleti (Sv.9)</b> ve ⛏️ <b>Maden Ocağı (Sv.11)</b> ile balık, hazine ve cevher çıkar.</li>
      <li>🎡 <b>Şans Çarkı</b> & 🎪 <b>Canlı Etkinlikler</b> ile her gün ekstra ödüller kazan!</li></ul>`;
  } else {
    h += `<div class="row"><b>Çiftlik adı:</b> ${S.farmName} <button class="btn sm" data-act="rename">Değiştir</button></div>
      <div class="row"><b>Ses:</b> <button class="btn sm ${S.settings.sound ? '' : 'r'}" data-act="toggleSound">${S.settings.sound ? '🔊 Açık' : '🔇 Kapalı'}</button></div>
      <div class="sect">💾 Kayıt</div><p class="hint">Oyun her 5 saniyede tarayıcına otomatik kaydedilir.</p>
      <div class="row"><button class="btn sm b" data-act="exportSave">Kayıt Kodunu Göster</button><button class="btn sm" data-act="importSave">Kodu Yükle</button></div>
      <textarea id="saveTxt" placeholder="Kayıt kodu buraya..."></textarea>
      <div class="sect">⚠️ Tehlikeli Bölge</div><button class="btn r" data-act="resetGame">Oyunu Sıfırla</button>`;
  }
  return h;
}

/* ---------- seviye, görev, günlük ---------- */
function unlocksAt(L) {
  const u = [];
  for (const k in CROPS) if (CROPS[k].lvl === L) u.push(`${ic(k)} ${CROPS[k].name}`);
  for (const k in BUILDINGS) if (BUILDINGS[k].lvl === L) u.push(`${BUILDINGS[k].icon} ${BUILDINGS[k].name}`);
  for (const k in ANIMALS) if (ANIMALS[k].lvl === L && L > 1) u.push(`${aniIcon(k)} ${ANIMALS[k].name}`);
  for (const k in RECIPES) if (RECIPES[k].lvl === L && BUILDINGS[RECIPES[k].b].lvl !== L) u.push(`${ic(k)} ${RECIPES[k].name}`);
  for (const k in TREES) if (TREES[k].lvl === L) u.push(`${TREES[k].icon} ${TREES[k].name}`);
  for (const k in DECOR) if (DECOR[k].lvl === L && L > 1) u.push(`${DECOR[k].icon} ${DECOR[k].name}`);
  if (L === 7) u.push('🚢 Nehir İskelesi');
  if (L === 9) u.push('🎣 Balık Göleti');
  if (L === 11) u.push('⛏️ Maden Ocağı');
  return u;
}
function processLevelUps() {
  if (!levelQueue.length) return;
  let coins = 0, gems = 0; const unl = [], lv = levelQueue[levelQueue.length - 1];
  for (const L of levelQueue) { coins += 25 * L; gems += L % 5 === 0 ? 5 : 1; unl.push(...unlocksAt(L)); }
  levelQueue = []; addCoins(coins); S.gems += gems;
  earnParentEP(20, 'Seviye ' + lv);
  while (S.orders.length < orderSlots()) S.orders.push(genOrder());
  snd('level'); confetti();
  const html = `<div class="center lvup"><div class="bigstar">⭐<b>${lv}</b></div><h2 style="margin:6px">Tebrikler! Seviye ${lv}</h2><div class="rw">+${coins} 🪙 &nbsp; +${gems} 💎 &nbsp; Tarla limiti: ${maxPlots()}</div>${unl.length ? `<h3>Yeni Açılanlar</h3><div class="unl">${unl.map(u => `<div>${u}</div>`).join('')}</div>` : '<br>'}<button class="btn big" data-act="closeModal">Harika!</button></div>`;
  openModal('🎉 Seviye Atladın!', () => html);
}
function questBaseVal(q) { return !q ? 0 : q.type === 'stat' ? (S.stats[q.s] || 0) : q.type === 'made' ? (S.made[q.k] || 0) : 0; }
function questProg(q) {
  switch (q.type) {
    case 'stat': return [(S.stats[q.s] || 0) - S.quest.base, q.n];
    case 'made': return [(S.made[q.k] || 0) - S.quest.base, q.n];
    case 'level': return [S.level, q.n];
    case 'own': return [countKind('bld', q.b) ? 1 : 0, 1];
    case 'count': return [countKind(q.kind), q.n];
    case 'animals': return [animalCount(q.a), q.n];
    case 'fn': return [q.f() ? 1 : 0, 1];
  }
  return [0, 1];
}
function renderQuest() {
  const el = $('#quest'), q = QUESTS[S.quest.i]; let h;
  if (!q) h = `<div class="qh"><img class="px" src="assets/sliced/fox_farmer.png" alt="Tilki"> Görevler</div><div class="qt">Tüm görevler tamamlandı! 🎉</div>`;
  else {
    const [c, n] = questProg(q), done = c >= n;
    h = `<div class="qh" data-act="questMin" style="cursor:pointer"><img class="px" src="assets/sliced/fox_farmer.png" alt="Tilki"> Görev ${S.quest.i + 1}/${QUESTS.length} ${S.settings.questMin ? '▸' : '▾'}</div><div class="qt">${q.t}</div><div class="qp"><i style="width:${Math.min(100, Math.max(0, c) / n * 100)}%"></i><span>${Math.max(0, Math.min(c, n))}/${n}</span></div><div class="qr">Ödül: ${rewardStr(q.r)}</div>${done ? `<button class="btn sm y" data-act="claimQuest">🎁 Ödülü Al</button>` : ''}`;
  }
  el.classList.toggle('min', !!S.settings.questMin);
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
  $('#visitors').style.top = (el.offsetTop + el.offsetHeight + 14) + 'px';
}
function checkDaily(isNew) {
  const d = dayStr(now()); if (S.daily.last === d) return false;
  S.daily.streak = S.daily.last === dayStr(now() - 86400000) ? S.daily.streak + 1 : 1; S.daily.last = d;
  const idx = (S.daily.streak - 1) % 7, r = DAILY[idx], got = giveReward(r);
  if (isNew) return true;
  const days = DAILY.map((x, i) => `<div class="req" style="${i === idx ? 'filter:brightness(1.25)' : i < idx ? 'opacity:.5' : ''}"><small>Gün ${i + 1}</small><b>${rewardStr(x)}</b></div>`).join('');
  openModal('📅 Günlük Ödül', () => `<div class="center"><div style="font-size:64px">🎁</div><h2 style="margin:4px">${S.daily.streak}. gün üst üste!</h2><p>Bugünkü ödülün: <b>${rewardStr(r)}</b> ${got.join(' ')}</p><div class="reqs">${days}</div><button class="btn big" data-act="closeModal">Teşekkürler!</button></div>`);
  snd('coin'); return true;
}

/* ---------- ana döngü ---------- */
function tick() {
  const t = now();
  S.shop.list.forEach(l => { if (l && !l.sold && t >= l.sellAt) { l.sold = true; toast(`💰 Dükkanında ${l.qty}× ${ic(l.k)} ${l.price} altına satıldı!`, 'good'); snd('coin'); } });
  S.orders.forEach((o, i) => { if (o.cool && t >= o.cool) S.orders[i] = genOrder(); });
  while (S.orders.length < orderSlots()) S.orders.push(genOrder());
  if (t >= S.market.refreshAt) refreshMarket();
  if (S.level >= 2 && t >= S.nextVisitorAt) {
    if (S.visitors.length < maxVisitors()) { S.visitors.push(genVisitor()); toast(`👋 Bir ziyaretçi geldi!`); }
    S.nextVisitorAt = t + rnd(90, 220) * 1000 / (1 + beauty() / 400);
  }
  if (hasDock()) {
    if (!S.boat) S.boat = genBoat();
    else if (S.boat.arriveAt && t >= S.boat.arriveAt) { S.boat = genBoat(); toast('🚢 Yeni nehir gemisi iskeleye yanaştı!', 'good'); }
    else if (!S.boat.arriveAt && t >= S.boat.leaveAt) { S.boat = { arriveAt: t + 180000 }; toast('🚢 Gemi süresini doldurup ayrıldı, yenisi yolda.'); }
  }
  if (S.helper) {
    if (S.helper.state === 'run' && t >= S.helper.readyAt) {
      const k = S.helper.k, v = ITEMS[k].value;
      S.helper.offers = [1, 3, 5].map(q => ({ qty: q, price: Math.max(1, Math.round(v * q * rnd(0.55, 0.78))) }));
      S.helper.state = 'offers'; toast(`🦊 Tilki Efe ${ic(k)} teklifleriyle döndü!`, 'good'); snd('pop');
    } else if (S.helper.state === 'rest' && t >= S.helper.readyAt) S.helper.state = 'ready';
  }
  if (!S.event || t >= S.event.endAt) {
    const next = pick(EVENTS.filter(e => !S.event || e.k !== S.event.k));
    S.event = { k: next.k, endAt: t + 420000 };
    if (next.k !== 'sunny') toast(`${next.icon} Yeni Etkinlik: <b>${next.name}</b>!`, 'good');
  }
}
function renderHUD() {
  $('#lv').textContent = S.level;
  const need = xpNeed(S.level); $('#xpf').style.width = Math.min(100, S.xp / need * 100) + '%'; $('#xpt').textContent = `${fmtN(S.xp)} / ${fmtN(need)}`;
  $('#coins').textContent = fmtN(S.coins); $('#gems').textContent = fmtN(S.gems);
  const br = getBridge();
  if (br && br.getInitialContext && $('#epVal')) {
    const epNow = br.getInitialContext().epBalance;
    if (typeof epNow === 'number') $('#epVal').textContent = fmtN(epNow) + ' EP';
  }
  $('#silo').textContent = `${used('silo')}/${cap('silo')}`; $('#barn').textContent = `${used('barn')}/${cap('barn')}`;
  $('#siloR').classList.toggle('full', space('silo') <= 0); $('#barnR').classList.toggle('full', space('barn') <= 0);
  $('#sndBtn').textContent = S.settings.sound ? '🔊' : '🔇';
  const ev = curEv(); $('#evChip').innerHTML = `${ev.icon} <b>${ev.name}</b>`;
  const rainEl = $('#rain'); if (rainEl) rainEl.classList.toggle('on', ev.k === 'rain');
  const oc = S.orders.filter(o => !o.cool && hasAll(o.items)).length; $('#bOrders').textContent = oc || '';
  const sc = S.shop.list.filter(l => l && l.sold).length; $('#bShop').textContent = sc || '';
  const ac = achClaimable(); $('#bAch').textContent = ac || '';
  const bc = hasDock() && S.boat && !S.boat.arriveAt ? S.boat.crates.filter(c => !c.done && cnt(c.k) >= c.qty).length : 0;
  $('#bBoat').textContent = bc || '';
  $('#bWheel').textContent = wheelFree() ? '1' : '';
  $('#bHelper').textContent = S.helper && S.helper.state === 'offers' ? '!' : '';
}
function renderVisitors() {
  const el = $('#visitors');
  const h = S.visitors.map((v, i) => `<div class="vis ${hasAll(v.items) ? 'ok' : ''}" data-act="openVisitor" data-i="${i}" title="${v.name}">${v.icon}<div class="vbub">${ic(Object.keys(v.items)[0])}</div></div>`).join('');
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
}
function hoverText(x, y) {
  if (!inGrid(x, y)) return '';
  const o = objAt(x, y), t = now();
  if (!isUnlocked(x, y)) return zoneAdjacent(zoneOf(x, y)) ? '🪧 Satılık arazi — genişletmek için tıkla' : '🔒 Uzak arazi';
  if (!o) return mode.type === 'place' ? 'Buraya yerleştir' : '';
  switch (o.kind) {
    case 'plot': if (!o.crop) return '🟫 Boş tarla — ekmek için tıkla'; return t >= o.end ? `${CROPS[o.crop].name} hazır! Hasat et` : `${CROPS[o.crop].name} · ${fmtT(o.end - t)}${o.w ? ' 💧' : ''}`;
    case 'bld': { const c = o.queue.find(q => q.end > t && q.start <= t), d = o.queue.filter(q => q.end <= t).length; return `${BUILDINGS[o.type].name}` + (d ? ` · ${d} ürün hazır!` : c ? ` · ${ITEMS[c.r].name} ${fmtT(c.end - t)}` : ' · boşta'); }
    case 'pen': { const r = o.animals.filter(a => a.end && a.end <= t).length, hu = o.animals.filter(a => a.end === null).length; return `${PENS[o.type].name} · ${r ? r + ' ürün hazır' : hu ? hu + ' aç hayvan' : 'üretiyor'}`; }
    case 'tree': return o.dead ? `🪵 Kurumuş ${TREES[o.type].name}` : t >= o.end ? `${TREES[o.type].name} · meyveler hazır!` : `${TREES[o.type].name} · ${fmtT(o.end - t)}`;
    default: return objName(o);
  }
}
function updateCursor() {
  const c = $('#cursor'); if (!c) return;
  if (!hover || !inGrid(hover[0], hover[1]) || drag) { c.style.display = 'none'; $('#tip').style.display = 'none'; return; }
  const [x, y] = hover; placeEl(c, x, y, 1); c.style.display = 'block';
  const hv = tileEls[y * GW + x]; if (hv !== hoverEl) { if (hoverEl) hoverEl.classList.remove('hov'); hoverEl = hv; if (hv) hv.classList.add('hov'); }
  c.className = mode.type === 'place' ? ((isUnlocked(x, y) && !objAt(x, y)) ? 'ok' : 'bad') : '';
  const tip = $('#tip'), txt = hoverText(x, y);
  if (txt) { tip.textContent = txt; tip.style.display = 'block'; } else tip.style.display = 'none';
}
function nightUpdate() {
  if (document.hidden) return;
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  let n = 0; if (h >= 19 && h < 21) n = (h - 19) / 2 * 0.28; else if (h >= 21 || h < 5) n = 0.28; else if (h >= 5 && h < 7) n = (7 - h) / 2 * 0.28;
  $('#night').style.setProperty('--n', n.toFixed(3));
}
function renderAll() { processLevelUps(); renderFarm(); renderHUD(); renderQuickBar(); renderQuest(); renderVisitors(); renderModeBar(); drawModal(); updateTimers(); updateCursor(); }
function loop() { if (document.hidden) return; try { tick(); renderAll(); } catch (e) { console.error(e); } }

/* ---------- aksiyonlar ---------- */
const ACT = {
  closeModal: () => closeModal(),
  cancelMode: () => setMode(null),
  toggleEdit: () => setMode(mode.type === 'edit' ? null : { type: 'edit', sel: null }),
  openShop: () => openShop(), openOrders: () => openOrders(), openRoadside: () => openRoadside(), openMarket: () => openMarket(),
  openAch: () => openAch(), openFarm: () => openFarm(), openVisitor: d => openVisitor(+d.i),
  openBoat: () => openBoat(), openMine: () => openMine(), openWheel: () => openWheel(), openHelper: () => openHelper(), openEvent: () => openEvent(),
  waterAll: () => waterAll(),
  harvestAll: () => harvestAll(),
  waterOne: d => {
    const o = byId(+d.id); if (!o || !o.crop || o.w || o.end <= now()) return;
    o.end -= Math.round((o.end - now()) * 0.25); o.w = true; hidePop(); snd('splash'); float(o.x, o.y, '💧 -%25 süre');
  },
  storage: d => { storageTab = d.tab; storageSel = null; openStorage(); },
  storageTab: d => { storageTab = d.t; storageSel = null; },
  storageSel: d => { storageSel = storageSel === d.k ? null : d.k; },
  quickSell: d => {
    const k = storageSel; if (!k) return; const n = d.n === 'all' ? cnt(k) : 1, p = Math.max(1, Math.floor(ITEMS[k].value / 2)) * n;
    addI(k, -n); addCoins(p); snd('coin'); toast(`${n}× ${ic(k)} satıldı: +${p}🪙`, 'good'); if (!cnt(k)) storageSel = null;
  },
  upgradeStore: () => {
    const st = storageTab, tools = st === 'silo' ? ['nail', 'screw', 'panel'] : ['bolt', 'plank', 'tape'], need = (st === 'silo' ? S.siloLvl : S.barnLvl) + 1;
    if (!tools.every(k => cnt(k) >= need)) return; tools.forEach(k => addI(k, -need));
    if (st === 'silo') S.siloLvl++; else S.barnLvl++; addXP(20 * need); snd('level'); confetti(); toast(`⬆️ ${st === 'silo' ? 'Silo' : 'Ambar'} geliştirildi! Kapasite: ${cap(st)}`, 'good');
  },
  shopTab: d => { shopTab = d.t; },
  buy: d => {
    const err = placeCheck(d.kind, d.type); if (err) { toast(err, 'err'); return; }
    closeModal(); setMode({ type: 'place', kind: d.kind, place: d.type });
  },
  buyAnimal: d => buyAnimal(d.a),
  buyTool: d => {
    const q = +(d.q || 1);
    if (!canAdd(d.k, q)) { toast('Ambar dolu!', 'err'); return; }
    if (d.g) { if (S.gems < +d.g) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= +d.g; }
    else { if (S.coins < +d.c) { toast('Yeterli altın yok!', 'err'); return; } S.coins -= +d.c; }
    addI(d.k, q); snd('coin'); toast(`${q}× ${ic(d.k)} ${ITEMS[d.k].name} alındı`, 'good');
  },
  pickSeed: d => { const o = byId(+d.id); closeModal(); setMode({ type: 'seed', seed: d.k }); if (o && !o.crop) plant(o, d.k); },
  speedPlot: d => { const o = byId(+d.id); if (!o || !o.crop) return; const c = gemCost(o.end - now()); if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= c; o.end = now(); hidePop(); snd('coin'); },
  speedTree: d => { const o = byId(+d.id); if (!o) return; const c = gemCost(o.end - now()); if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= c; o.end = now(); hidePop(); snd('coin'); },
  treeRevive: d => { const o = byId(+d.id); const c = Math.round(TREES[o.type].cost * 0.3); if (S.coins < c) { toast('Yeterli altın yok!', 'err'); return; } S.coins -= c; o.dead = false; o.done = 0; o.w = false; o.dur = TREES[o.type].time * 1000; o.end = now() + o.dur; hidePop(); snd('coin'); },
  treeRemove: d => { const o = byId(+d.id); removeObj(o); addXP(10); addCoins(15); float(o.x, o.y, '+10⭐ +15🪙'); hidePop(); snd('pop'); },
  clearObs: d => {
    const o = byId(+d.id); if (!o) return; const B = OBS[o.type];
    if (!isUnlocked(o.x, o.y)) { toast('Önce bu araziyi satın almalısın.', 'err'); return; }
    if (B.tool) { if (cnt(B.tool) < 1) { toast(`${ic(B.tool)} ${ITEMS[B.tool].name} gerekli! Mağaza > Aletler'den alabilirsin.`, 'err'); return; } addI(B.tool, -1); }
    else { if (S.coins < B.cost) { toast('Yeterli altın yok!', 'err'); return; } S.coins -= B.cost; }
    removeObj(o); addXP(B.xp); if (B.coins) addCoins(B.coins); stat('cleared'); hidePop(); snd('pop');
    float(o.x, o.y, `+${B.xp}⭐${B.coins ? ' +' + B.coins + '🪙' : ''}`); maybeDrop(B.tool ? 0.35 : 0.1, o.x, o.y);
    if (Math.random() < 0.05) { S.gems++; toast('💎 Engelin altından bir elmas çıktı!', 'good'); }
  },
  expand: d => {
    const r = expReq(), z = +d.z; if (!zoneAdjacent(z) || S.level < r.lvl || S.coins < r.coins || !hasAll(r.tools)) return;
    S.coins -= r.coins; takeAll(r.tools); S.unlocked.push(z); S.expansions++; stat('expansions'); addXP(50 * S.expansions);
    closeModal(); snd('level'); confetti(); toast('🗺️ Çiftliğin genişledi!', 'good');
  },
  produce: d => produce(byId(+d.id), d.r),
  bldCollect: d => collectBld(byId(+d.id)),
  bldSlot: d => { const o = byId(+d.id), c = slotCost(o); if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= c; o.slots++; snd('coin'); },
  bldSpeed: d => {
    const o = byId(+d.id), t = now(), i = o.queue.findIndex(q => q.end > t); if (i < 0) return;
    const rem = o.queue[i].end - t, c = gemCost(rem); if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; }
    S.gems -= c; for (let j = i; j < o.queue.length; j++) { o.queue[j].end -= rem; o.queue[j].start -= rem; } snd('coin');
  },
  penAct: d => { const o = byId(+d.id), r = penAction(o); if (r.noFeed && !r.fed) toast('Yem yok! Yem Fabrikası\'nda üret.', 'err'); },
  penSpeed: d => {
    const o = byId(+d.id), t = now(), prod = o.animals.filter(a => a.end && a.end > t); if (!prod.length) return;
    const c = gemCost(Math.max(...prod.map(a => a.end)) - t); if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; }
    S.gems -= c; prod.forEach(a => a.end = t); snd('coin');
  },
  orderDo: d => {
    const i = +d.i, o = S.orders[i]; if (!o || o.cool || !hasAll(o.items)) return;
    const mult = curEv().k === 'truck2x' ? 2 : 1, earned = o.coins * mult;
    takeAll(o.items); addCoins(earned); addXP(o.xp); stat('orders');
    if (o.tool && canAdd(o.tool, 1)) addI(o.tool, 1);
    S.orders[i] = { cool: now() + 20000 }; snd('coin'); spawnTruck();
    earnParentEP(10, 'Kamyon Siparişi');
    toast(`🚚 Sipariş teslim edildi! +${earned}🪙 +${o.xp}⭐ +10⚡EP ${o.tool ? ic(o.tool) : ''}`, 'good');
    const b = S.objects.find(q => q.kind === 'sp' && q.type === 'orders'); if (b) float(b.x, b.y, `+${earned}🪙`);
  },
  orderDel: d => { if (confirm('Bu siparişi silmek istiyor musun? Yenisi 1 dakika sonra gelir.')) S.orders[+d.i] = { cool: now() + 60000 }; },
  orderSkip: d => { if (S.gems < 1) { toast('Yeterli elmas yok!', 'err'); return; } S.gems--; S.orders[+d.i] = genOrder(); },
  shopSlot: d => { shopForm = { slot: +d.i, k: null, qty: 1, price: 0 }; },
  shopBack: () => { shopForm = shopForm && shopForm.k ? Object.assign(shopForm, { k: null }) : null; },
  shopPick: d => { const v = ITEMS[d.k].value; shopForm.k = d.k; shopForm.qty = Math.min(cnt(d.k), ITEMS[d.k].cat === 'crop' ? 5 : 1); shopForm.price = v * shopForm.qty; },
  shopQty: d => { shopForm.qty = clamp(shopForm.qty + +d.d, 1, Math.min(10, cnt(shopForm.k))); shopForm.price = ITEMS[shopForm.k].value * shopForm.qty; },
  shopPrice: d => {
    const base = ITEMS[shopForm.k].value * shopForm.qty, maxP = Math.ceil(base * 1.6);
    if (d.set) shopForm.price = d.set === 'min' ? 1 : d.set === 'sug' ? base : maxP; else shopForm.price = clamp(shopForm.price + +d.d, 1, maxP);
  },
  shopList: () => {
    const f = shopForm; if (!f || !f.k || cnt(f.k) < f.qty) return;
    addI(f.k, -f.qty);
    S.shop.list[f.slot] = { k: f.k, qty: f.qty, price: f.price, sellAt: now() + sellDelay(f.price / (ITEMS[f.k].value * f.qty)), sold: false };
    shopForm = null; snd('click'); toast('Ürün tezgâha kondu!');
  },
  shopCollect: d => { const l = S.shop.list[+d.i]; if (!l || !l.sold) return; addCoins(l.price); stat('sales'); S.shop.list[+d.i] = null; snd('coin'); toast(`+${l.price}🪙`, 'good'); },
  shopCancel: d => { const l = S.shop.list[+d.i]; if (!l) return; if (!canAdd(l.k, l.qty)) { toast('Depoda yer yok!', 'err'); return; } addI(l.k, l.qty); S.shop.list[+d.i] = null; },
  shopBuySlot: () => { const c = 4 + (S.shop.slots - 4) * 3; if (S.gems < c) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= c; S.shop.slots++; S.shop.list.push(null); snd('coin'); },
  marketBuy: d => {
    const o = S.market.offers[+d.i]; if (!o || o.sold) return;
    if (S.coins < o.price) { toast('Yeterli altın yok!', 'err'); return; }
    if (!canAdd(o.k, o.qty)) { toast('Depoda yer yok!', 'err'); return; }
    S.coins -= o.price; addI(o.k, o.qty); o.sold = true; snd('coin'); toast(`${o.qty}× ${ic(o.k)} satın alındı`, 'good');
  },
  marketRefresh: () => { if (S.gems < 2) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= 2; refreshMarket(); },
  claimAch: d => {
    const a = ACH.find(x => x.k === d.k), t = S.ach[a.k] || 0; if (t >= 3 || (S.stats[a.k] || 0) < a.t[t]) return;
    giveReward(ACH_REWARD[t]); S.ach[a.k] = t + 1; earnParentEP(20, 'Başarım'); snd('level'); confetti(); toast(`🏆 ${a.name} ${'★'.repeat(t + 1)} başarımı! +20⚡EP`, 'good');
  },
  claimQuest: () => {
    const q = QUESTS[S.quest.i]; if (!q) return; const [c, n] = questProg(q); if (c < n) return;
    const got = giveReward(q.r); S.quest.i++; S.quest.base = questBaseVal(QUESTS[S.quest.i]);
    earnParentEP(12, 'Görev Ödülü');
    snd('coin'); toast(`📜 Görev tamamlandı! ${rewardStr(q.r)} +12⚡EP ${got.join(' ')}`, 'good');
  },
  questMin: () => { S.settings.questMin = !S.settings.questMin; },
  visitorGive: d => {
    const i = +d.i, v = S.visitors[i]; if (!v || !hasAll(v.items)) return;
    const cm = curEv().k === 'vis2x' ? 1.5 : 1, xm = curEv().k === 'vis2x' ? 2 : 1;
    const c = Math.round(v.coins * cm), x = Math.round(v.xp * xm);
    takeAll(v.items); addCoins(c); addXP(x); stat('visitors'); if (v.tool && canAdd(v.tool, 1)) addI(v.tool, 1);
    earnParentEP(8, 'Ziyaretçi');
    S.visitors.splice(i, 1); closeModal(); snd('coin'); toast(`${v.icon} ${v.name}: "Çok teşekkürler!" +${c}🪙 +${x}⭐ +8⚡EP ${v.tool ? ic(v.tool) : ''}`, 'good');
  },
  visitorDecline: d => { S.visitors.splice(+d.i, 1); closeModal(); },
  boatFill: d => {
    const b = S.boat, c = b && b.crates[+d.i]; if (!c || c.done || cnt(c.k) < c.qty) return;
    const mult = curEv().k === 'boat2x' ? 1.5 : 1;
    addI(c.k, -c.qty); c.done = true; addCoins(Math.round(c.coins * mult)); addXP(Math.round(c.xp * mult)); snd('coin');
  },
  boatSend: () => {
    const b = S.boat; if (!b || !b.crates.every(c => c.done)) return;
    const mult = curEv().k === 'boat2x' ? 1.5 : 1, bc = Math.round(b.bonusCoins * mult), bx = Math.round(b.bonusXp * mult);
    const tl = randomTool(); addCoins(bc); addXP(bx); S.gems++; if (canAdd(tl, 1)) addI(tl, 1); stat('boats');
    earnParentEP(25, 'Gemi Sevkiyatı');
    S.boat = { arriveAt: now() + 180000 }; snd('level'); confetti();
    toast(`🚢 Gemi tam yüklü kalktı! +${bc}🪙 +${bx}⭐ +1💎 +25⚡EP +1${ic(tl)}`, 'good');
  },
  boatEarly: () => { if (S.boat) { S.boat = { arriveAt: now() + 180000 }; toast('🚢 Gemi limandan ayrıldı, yeni gemi yolda.'); } },
  boatSkip: () => { if (S.gems < 2) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= 2; S.boat = genBoat(); snd('coin'); },
  mineDig: d => {
    const tool = d.k, n = +d.n; if (cnt(tool) < 1) return;
    if (space('barn') < n) { toast(`Ambarda en az ${n} boş yer olmalı!`, 'err'); return; }
    addI(tool, -1);
    const got = {};
    for (let i = 0; i < n; i++) {
      const k = wpick({ coal: 30, iron_ore: 28, silver_ore: 22, gold_ore: 14, plat_ore: S.level >= 14 ? 8 : 0 });
      gainI(k, 1); addXP(ORES[k].xp); stat('mined'); got[k] = (got[k] || 0) + 1;
    }
    let extra = '';
    if (Math.random() < 0.14) { S.gems++; extra = ' + 1💎 Elmas!'; }
    mineMsg = 'Çıkarılan: ' + Object.entries(got).map(([k, q]) => `${q}× ${ITEMS[k].name}`).join(', ') + extra;
    snd('pop'); const m = S.objects.find(o => o.kind === 'sp' && o.type === 'mine'); if (m) float(m.x, m.y, `⛏️ +${n} cevher`);
  },
  spinWheel: () => {
    if (wheelSpinning) return;
    const free = wheelFree();
    if (!free) { if (S.gems < 3) { toast('Yeterli elmas yok!', 'err'); return; } S.gems -= 3; }
    else S.wheel.lastFree = dayStr(now());
    const idx = ri(0, WHEEL.length - 1), target = 360 * 5 + (360 - (idx * 45 + 22.5));
    wheelSpinning = true; wheelMsg = 'Çark dönüyor...';
    wheelRenderDeg = wheelDeg;
    wheelDeg = Math.ceil(wheelDeg / 360) * 360 + target;
    snd('click');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const disc = document.getElementById('wheelDisc');
      if (disc) disc.style.transform = `rotate(${wheelDeg}deg)`;
      wheelRenderDeg = wheelDeg;
      if (modal) modal.last = modal.render();
    }));
    setTimeout(() => {
      wheelSpinning = false;
      const w = WHEEL[idx], got = giveReward(w.r);
      earnParentEP(6, 'Şans Çarkı');
      wheelMsg = `🎉 Kazandın: ${w.label} +6⚡EP ${got.join(' ')}`;
      snd('level'); confetti(); renderAll(); saveSoon();
    }, 3650);
  },
  helperSend: d => { S.helper = { state: 'run', k: d.k, offers: null, readyAt: now() + 30000 }; snd('click'); toast(`🦊 Tilki Efe ${ITEMS[d.k].name} aramaya gitti!`); },
  helperBuy: d => {
    const H = S.helper, o = H.offers && H.offers[+d.i]; if (!o) return;
    if (S.coins < o.price) { toast('Yeterli altın yok!', 'err'); return; }
    if (!canAdd(H.k, o.qty)) { toast('Depoda yeterli yer yok!', 'err'); return; }
    S.coins -= o.price; addI(H.k, o.qty); S.helper = { state: 'rest', k: null, offers: null, readyAt: now() + 150000 };
    snd('coin'); toast(`🦊 Tilki Efe ${o.qty}× ${ic(H.k)} teslim etti!`, 'good'); closeModal();
  },
  helperCancel: () => { S.helper = { state: 'ready', k: null, offers: null, readyAt: 0 }; },
  helperSkip: () => {
    if (S.gems < 1) { toast('Yeterli elmas yok!', 'err'); return; }
    S.gems--; S.helper.readyAt = now(); tick(); snd('coin');
  },
  farmTab: d => { farmTab = d.t; },
  toggleSound: () => { S.settings.sound = !S.settings.sound; snd('click'); },
  rename: () => { const n = prompt('Çiftliğinin yeni adı:', S.farmName); if (n && n.trim()) { S.farmName = n.trim().slice(0, 24); modal.title = '🏡 ' + S.farmName; drawModal(true); } },
  exportSave: () => { save(); $('#saveTxt').value = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); $('#saveTxt').select(); toast('Kod hazır, kopyalayabilirsin.'); },
  importSave: () => {
    try { const s = JSON.parse(decodeURIComponent(escape(atob($('#saveTxt').value.trim())))); if (!s.objects) throw 0; S = s; migrate(); save(); buildFarm(); renderAll(); closeModal(); toast('Kayıt yüklendi!', 'good'); }
    catch (e) { toast('Geçersiz kayıt kodu!', 'err'); }
  },
  resetGame: () => {
    if (confirm('Tüm çiftlik ilerlemen sıfırlanacak! Emin misin?')) {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
      newGame(); save(); closeModal(); buildFarm(); renderAll(); centerView();
      toast('Çiftlik sıfırlandı ve yeniden kuruldu.');
    }
  },
  toggleFs: () => {
    const br = getBridge();
    if (br && typeof br.onToggleFullscreen === 'function') { br.onToggleFullscreen(); return; }
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  },
  zoom: d => zoom(+d.d),
  removeObj: d => {
    const o = byId(+d.id); if (!o) return;
    if (o.kind === 'plot' && o.crop) { toast('Önce tarladaki ürünü hasat et.', 'err'); return; }
    if (o.kind === 'decor') addCoins(Math.floor(DECOR[o.type].cost / 2));
    if (o.kind === 'tree' && !confirm('Ağacı kaldırmak istiyor musun?')) return;
    removeObj(o); mode.sel = null; snd('pop');
  },
  buyLure: () => { if (S.coins < 25) { toast('Yeterli altın yok!', 'err'); return; } if (!canAdd('lure', 5)) { toast('Ambar dolu!', 'err'); return; } S.coins -= 25; addI('lure', 5); snd('coin'); },
  fishCast: () => fishCast(),
  fishPull: () => fishPull(),
};

/* ---------- girdi ---------- */
function applyScaleToFarm() {
  document.documentElement.style.setProperty('--ts', TS + 'px');
  const f = $('#farm');
  if (f) {
    f.style.width = farmW() + 'px';
    f.style.height = farmH() + 'px';
    f.querySelectorAll('.tile').forEach(el => { if (el._gx !== undefined) posEl(el, el._gx, el._gy); });
    // zoom sırasında eski zemin resmi CSS ile ölçeklenir, tekerlek durunca bir kez net çizilir
    const gc = $('#ground');
    if (gc) { gc.style.width = farmW() + 'px'; gc.style.height = farmH() + 'px'; }
    clearTimeout(applyScaleToFarm._t);
    applyScaleToFarm._t = setTimeout(() => paintGround(true), 140);
  }
  const p = $('#pop');
  if (p && p.style.display === 'block' && p._gx !== undefined) {
    p.style.left = isoX(p._gx, p._gy) + 'px';
    p.style.top = (isoY(p._gx, p._gy) - TS * 0.55) + 'px';
  }
  updateCursor();
}
function zoomAt(deltaPx, clientX, clientY) {
  const v = $('#view');
  if (!v || !S) return;
  const oldTS = TS;
  const newTS = clamp(Math.round(oldTS + deltaPx), 56, 148);
  if (newTS === oldTS) return;

  const vr = v.getBoundingClientRect();
  const mx = typeof clientX === 'number' ? clientX - vr.left : v.clientWidth / 2;
  const my = typeof clientY === 'number' ? clientY - vr.top : v.clientHeight / 2;
  const worldX = (v.scrollLeft + mx) / oldTS;
  const worldY = (v.scrollTop + my) / oldTS;

  S.settings.ts = newTS;
  TS = newTS;
  applyScaleToFarm();

  v.scrollLeft = worldX * newTS - mx;
  v.scrollTop = worldY * newTS - my;
  saveSoon();
}
function zoom(dir) {
  zoomAt(dir * 8);
}
function centerView() { const v = $('#view'); v.scrollLeft = isoX(10, 5) - v.clientWidth / 2; v.scrollTop = isoY(10, 5) - v.clientHeight / 2; }
function setupInput() {
  const v = $('#view');
  v.addEventListener('pointerdown', e => {
    if (e.target.closest('#pop') || e.button === 2) return;
    const [x, y] = tileAt(e.clientX, e.clientY);
    drag = { sx: e.clientX, sy: e.clientY, x, y, moved: false, mode: 'pan', sl: v.scrollLeft, st: v.scrollTop, last: x + ',' + y };
    if ((!mode.type || mode.type === 'seed') && inGrid(x, y) && isUnlocked(x, y)) {
      const o = objAt(x, y);
      if (o && o.kind === 'plot') {
        if (o.crop && now() >= o.end) { hidePop(); harvest(o); drag.mode = 'harvest'; renderFarm(); renderHUD(); }
        else if (!o.crop && mode.type === 'seed') { hidePop(); plant(o, mode.seed); drag.mode = 'plant'; renderFarm(); renderModeBar(); }
      }
    }
    try { v.setPointerCapture(e.pointerId); } catch (er) { }
  });
  v.addEventListener('pointermove', e => {
    const [x, y] = tileAt(e.clientX, e.clientY);
    const tip = $('#tip'); tip.style.left = (e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 18) + 'px';
    if (!drag) { if (!hover || hover[0] !== x || hover[1] !== y) { hover = [x, y]; updateCursor(); } return; }
    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; updateCursor(); }
      if (drag.moved) { v.scrollLeft = drag.sl - dx; v.scrollTop = drag.st - dy; }
      return;
    }
    const key = x + ',' + y; if (key === drag.last) return; drag.last = key;
    const o = objAt(x, y); if (!o || o.kind !== 'plot' || !isUnlocked(x, y)) return;
    if (drag.mode === 'harvest' && o.crop && now() >= o.end) { harvest(o); renderFarm(); renderHUD(); }
    else if (drag.mode === 'plant' && !o.crop) { if (!plant(o, mode.seed)) drag.mode = 'none'; renderFarm(); renderModeBar(); }
  });
  const up = () => { if (!drag) return; const d = drag; drag = null; if (d.mode === 'pan' && !d.moved) onTile(d.x, d.y); renderAll(); saveSoon(); };
  v.addEventListener('pointerup', up);
  v.addEventListener('pointercancel', () => { drag = null; });
  v.addEventListener('pointerleave', () => { hover = null; updateCursor(); });
  v.addEventListener('wheel', e => {
    e.preventDefault();
    e.stopPropagation();
    // Fare tekerleğinin her tıkı ~%20 yakınlaştırır; dokunmatik yüzeyde hareket kadar yumuşak zoom.
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 40; else if (e.deltaMode === 2) dy *= 400;
    if (!dy) return;
    const notches = Math.abs(dy) >= 50 ? Math.sign(dy) * Math.min(3, Math.abs(dy) / 100) : dy / 100;
    const factor = Math.pow(1.2, -notches);
    let delta = TS * factor - TS;
    if (Math.abs(delta) < 1) delta = Math.sign(delta);
    zoomAt(delta, e.clientX, e.clientY);
  }, { passive: false });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (fish.raf) { cancelAnimationFrame(fish.raf); fish.raf = 0; }
    }
  });
  window.addEventListener('pagehide', () => {
    if (fish.raf) { cancelAnimationFrame(fish.raf); fish.raf = 0; }
  });
  document.addEventListener('click', e => {
    if (e.target.id === 'modal') { closeModal(); return; }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const f = ACT[el.dataset.act]; if (!f) return;
    try { f(el.dataset, el); } catch (er) { console.error(er); }
    renderAll(); saveSoon();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (modal) closeModal(); else setMode(null); hidePop(); return; }
    if (e.key === ' ' && modal && fish.state === 'run') { e.preventDefault(); fishPull(); renderAll(); return; }
    if (modal || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'q') { waterAll(); renderAll(); saveSoon(); }
    else if (k === 'e') { harvestAll(); renderAll(); saveSoon(); }
  });
  window.addEventListener('resize', updateCursor);
}

/* ---------- başlat ---------- */
function welcome() {
  openModal('🌻 Güneşli Vadi\'ye Hoş Geldin!', () => `<div class="center"><div class="logo">GÜNEŞLİ<span>VADİ</span></div>
    <div style="display:flex;justify-content:center;align-items:flex-end;gap:14px;margin:4px 0 10px">
      <img class="ani-img" style="width:52px;height:52px" src="assets/sliced/chicken.png" alt="Tavuk">
      <img class="ani-img" style="width:60px;height:60px" src="assets/sliced/cow.png" alt="İnek">
      <img class="ani-img" style="width:54px;height:54px" src="assets/sliced/pig.png" alt="Domuz">
    </div>
    <p style="font-size:15px">Güneşli Vadi'deki çiftliğini büyütmeye hazır mısın?</p>
    <ul class="helpl" style="max-width:540px;margin:0 auto">
      <li>🌾 Hazır buğdaylara tıkla ya da <b>fareyle üzerlerinden sürükle</b> → hasat et</li>
      <li>💧 Sağ alttaki <b>Sula [Q]</b> tüm ekinleri %25 hızlandırır, <b>Topla [E]</b> hazır tarlaların hepsini tek seferde hasat eder</li>
      <li>🐔🐷🐄 Yem üret, hayvanları besle, 16 üretim binası, Nehir Gemisi, Balık Göleti ve Maden Ocağı'nı aç</li>
      <li>📜 Sol üstteki görevler sana adım adım rehberlik edecek</li></ul>
    <p><b>🎁 İlk gün ödülü: 50🪙</b></p><button class="btn big y" data-act="closeModal">Çiftliğe Başla!</button></div>`);
}
function welcomeBack() {
  const t = now(), away = t - (S.lastSave || t);
  if (away < 120000) return;
  const sales = S.shop.list.filter(l => l && !l.sold && l.sellAt <= t).length;
  const ready = S.objects.filter(o => o.kind === 'plot' && o.crop && o.end <= t).length;
  toast(`👋 Tekrar hoş geldin! ${fmtT(away)} uzaktaydın.${ready ? ` ${ready} tarla hasada hazır.` : ''}${sales ? ` ${sales} ürünün satıldı!` : ''}`, 'good');
}
function init() {
  let isNew = false;
  if (!load()) { newGame(); isNew = true; save(); }
  const br = getBridge();
  if (br && typeof br.registerFlush === 'function') br.registerFlush(save);
  buildFarm(); setupInput(); renderAll(); centerView(); nightUpdate();
  if (isNew) { checkDaily(true); welcome(); saveSoon(); } else { welcomeBack(); checkDaily(false); }
  setInterval(loop, 500);
  setInterval(() => { if (!document.hidden) save(); }, 5000);
  setInterval(nightUpdate, 60000);
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (fish.raf) { cancelAnimationFrame(fish.raf); fish.raf = 0; fish.last = 0; }
      save();
    } else {
      nightUpdate();
      loop();
      if (fish.state === 'run' && !fish.raf) fish.raf = requestAnimationFrame(fishLoop);
    }
  });
}
init();
