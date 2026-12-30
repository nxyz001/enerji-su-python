'use strict';
/* =====================================================================
   İZOMETRİK ÇİZİM KATMANI (SVG)
   Her karo kutusu TS×TS; zemin eşkenar dörtgeninin merkezi kutuda (50, 80)
   noktasındadır (viewBox 0 0 100 100). Yarı genişlik 70.7, yarı yükseklik 35.36.
   ===================================================================== */
const ISO_A = 70.71, ISO_B = 35.36, ISO_CX = 50, ISO_CY = 80;

const _p = pts => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const _up = (p, h) => [p[0], p[1] - h];
const _lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const _mid = (a, b) => _lerp(a, b, 0.5);
const _svg = (inner, cls = '') => `<svg class="isvg ${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;

/* Karo içindeki (s,t) yerel koordinatını [-0.5..0.5] kutu yüzdesine çevirir */
function isoLocal(s, t) { return [ISO_CX + (s - t) * ISO_A, ISO_CY + (s + t) * ISO_B]; }

/* Global gradyan/desen tanımları — bir kez sayfaya eklenir */
function isoInstallDefs() {
  if (document.getElementById('iso-defs')) return;
  const d = document.createElement('div');
  d.innerHTML = `<svg id="iso-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="g-leaf1" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#b6ec6a"/><stop offset=".55" stop-color="#6fc43f"/><stop offset="1" stop-color="#3f8f2a"/></radialGradient>
    <radialGradient id="g-leaf2" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#9fe060"/><stop offset=".55" stop-color="#58ad37"/><stop offset="1" stop-color="#2f7a26"/></radialGradient>
    <radialGradient id="g-leaf3" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#d0f07a"/><stop offset=".55" stop-color="#8ccf4a"/><stop offset="1" stop-color="#4e9a2e"/></radialGradient>
    <linearGradient id="g-pine" x1="0" x2="1"><stop offset="0" stop-color="#3d9a48"/><stop offset=".5" stop-color="#2f8040"/><stop offset="1" stop-color="#1f5e30"/></linearGradient>
    <linearGradient id="g-trunk" x1="0" x2="1"><stop offset="0" stop-color="#a8703f"/><stop offset="1" stop-color="#6b4222"/></linearGradient>
    <linearGradient id="g-rock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3e3dc"/><stop offset=".6" stop-color="#a9aaa2"/><stop offset="1" stop-color="#7b7c76"/></linearGradient>
    <linearGradient id="g-coal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8a8a"/><stop offset=".6" stop-color="#4a4a4a"/><stop offset="1" stop-color="#2b2b2b"/></linearGradient>
    <linearGradient id="g-silo" x1="0" x2="1"><stop offset="0" stop-color="#c9d0d8"/><stop offset=".35" stop-color="#f4f6f8"/><stop offset="1" stop-color="#9aa4b0"/></linearGradient>
    <linearGradient id="g-water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fe0ff"/><stop offset="1" stop-color="#3a9fd8"/></linearGradient>
    <pattern id="p-stripe" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)"><rect width="5" height="10" fill="#e8564a"/><rect x="5" width="5" height="10" fill="#fff6e8"/></pattern>
    <pattern id="p-shingle" width="8" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)"><rect width="8" height="6" fill="currentColor"/><path d="M0 5.5H8" stroke="rgba(0,0,0,.18)" stroke-width="1"/></pattern>
  </defs></svg>`;
  document.body.appendChild(d.firstElementChild);
}

/* ---------- Bina: iki duvar + beşik çatı ---------- */
function isoBuilding(o) {
  const k = o.k || 0.8, H = o.H || 34, RH = o.RH === undefined ? 20 : o.RH;
  const A = ISO_A * k, B = ISO_B * k;
  const L = [ISO_CX - A, ISO_CY], F = [ISO_CX, ISO_CY + B], R = [ISO_CX + A, ISO_CY], K = [ISO_CX, ISO_CY - B];
  const M1r = _up(_mid(L, K), H + RH), M2r = _up(_mid(F, R), H + RH);
  const st = o.stroke || 'rgba(60,35,15,.55)';
  const sw = 'stroke-width="1.1" stroke-linejoin="round"';
  let s = '';
  // gölge
  s += `<polygon points="${_p([[L[0] + 4, L[1] + 4], [F[0] + 8, F[1] + 6], [R[0] + 10, R[1] + 3], [K[0] + 6, K[1] + 2]])}" fill="rgba(30,50,10,.22)"/>`;
  if (o.flat) {
    s += `<polygon points="${_p([L, F, _up(F, H), _up(L, H)])}" fill="${o.wallL}" stroke="${st}" ${sw}/>`;
    s += `<polygon points="${_p([F, R, _up(R, H), _up(F, H)])}" fill="${o.wallR}" stroke="${st}" ${sw}/>`;
    s += `<polygon points="${_p([_up(L, H), _up(F, H), _up(R, H), _up(K, H)])}" fill="${o.roofA}" stroke="${st}" ${sw}/>`;
  } else {
    s += `<polygon points="${_p([M1r, M2r, _up(R, H), _up(K, H)])}" fill="${o.roofB}" stroke="${st}" ${sw}/>`;
    s += `<polygon points="${_p([L, F, _up(F, H), _up(L, H)])}" fill="${o.wallL}" stroke="${st}" ${sw}/>`;
    s += `<polygon points="${_p([F, R, _up(R, H), M2r, _up(F, H)])}" fill="${o.wallR}" stroke="${st}" ${sw}/>`;
  }
  // pencereler (sol duvar)
  const nw = o.windows === undefined ? 2 : o.windows;
  for (let i = 0; i < nw; i++) {
    const t0 = (i + 0.3) / nw, t1 = (i + 0.7) / nw;
    const a = _lerp(L, F, t0), b = _lerp(L, F, t1);
    const lo = H * 0.38, hi = H * 0.72;
    s += `<polygon points="${_p([_up(a, lo), _up(b, lo), _up(b, hi), _up(a, hi)])}" fill="${o.win || '#bfe8ff'}" stroke="#fff8ea" stroke-width="1.4"/>`;
  }
  // kapı (sağ duvar)
  if (o.door !== false) {
    const a = _lerp(F, R, 0.34), b = _lerp(F, R, 0.66), dh = H * (o.doorH || 0.62);
    s += `<polygon points="${_p([a, b, _up(b, dh), _up(a, dh)])}" fill="${o.doorC || '#8a5530'}" stroke="${o.trim || '#fff3e2'}" stroke-width="1.4"/>`;
    if (o.barnDoor) {
      s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1] - dh}" stroke="${o.trim || '#fff'}" stroke-width="1.4"/>`;
      s += `<line x1="${b[0]}" y1="${b[1]}" x2="${a[0]}" y2="${a[1] - dh}" stroke="${o.trim || '#fff'}" stroke-width="1.4"/>`;
    }
  }
  if (o.trim && !o.flat) {
    s += `<polyline points="${_p([_up(R, H), M2r, _up(F, H)])}" fill="none" stroke="${o.trim}" stroke-width="1.8" stroke-linejoin="round"/>`;
  }
  if (!o.flat) {
    const fill = o.awning ? 'url(#p-stripe)' : o.roofA;
    s += `<polygon points="${_p([_up(L, H), _up(F, H), M2r, M1r])}" fill="${fill}" stroke="${st}" ${sw}/>`;
    // saçak çizgisi
    s += `<line x1="${_up(L, H)[0]}" y1="${_up(L, H)[1] + 0.6}" x2="${_up(F, H)[0]}" y2="${_up(F, H)[1] + 0.6}" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>`;
  }
  if (o.chimney) {
    const c = _lerp(M1r, _up(L, H), 0.35), cx = c[0] + 6, cy = c[1] - 2;
    s += `<rect x="${cx - 3.5}" y="${cy - 12}" width="7" height="13" fill="${o.chimneyC || '#9c4b37'}" stroke="${st}" stroke-width="1"/>`;
    if (o.smoke) s += `<g class="smoke"><circle cx="${cx}" cy="${cy - 16}" r="3.4"/><circle cx="${cx + 3}" cy="${cy - 23}" r="4.4"/><circle cx="${cx - 1}" cy="${cy - 31}" r="5.2"/></g>`;
  }
  return _svg(s, 'bld');
}

const BLD_STYLE = {
  house:  { H: 36, RH: 24, k: 0.86, wallL: '#fff4df', wallR: '#ecd6b2', roofA: '#4b8fd6', roofB: '#356fae', trim: '#ffffff', chimney: true, smoke: true, windows: 2 },
  barn:   { H: 40, RH: 26, k: 0.86, wallL: '#d24a3c', wallR: '#ad362b', roofA: '#7a6a5d', roofB: '#5c4f45', trim: '#fff6ea', barnDoor: true, doorC: '#8d2b22', windows: 1, win: '#fff4d6' },
  shop:   { H: 22, RH: 16, k: 0.74, wallL: '#f1d4a3', wallR: '#d9b27a', roofA: '#e8564a', roofB: '#c9443a', awning: true, windows: 1, doorC: '#a26a3c' },
  market: { H: 24, RH: 16, k: 0.76, wallL: '#f6e7c8', wallR: '#dcc49a', roofA: '#3aa36b', roofB: '#2c8455', trim: '#fffdf4', windows: 2, doorC: '#7b5434' },
  orders: { H: 20, RH: 12, k: 0.72, wallL: '#c79560', wallR: '#a87843', roofA: '#6f8fb0', roofB: '#57728f', windows: 0, doorC: '#6d4425' },
  stone:  { H: 28, RH: 18, k: 0.78, wallL: '#ece6da', wallR: '#cfc5b3', roofA: '#6b8ea8', roofB: '#557489', chimney: true, smoke: true, windows: 1 },
  wood:   { H: 28, RH: 18, k: 0.78, wallL: '#e3bd86', wallR: '#c89c62', roofA: '#b8573f', roofB: '#95432f', windows: 1 },
  dark:   { H: 28, RH: 18, k: 0.78, wallL: '#d7b48a', wallR: '#b8915f', roofA: '#5a7fa3', roofB: '#46668a', windows: 1 },
};
function prodStyle(type, color) {
  const base = ['smelter', 'grill', 'bakery', 'pieoven', 'cakeoven'].includes(type) ? BLD_STYLE.stone
    : ['feedmill', 'loom', 'sewing', 'candle'].includes(type) ? BLD_STYLE.dark : BLD_STYLE.wood;
  return Object.assign({}, base, color ? { roofA: color, roofB: shade(color, -0.22) } : {});
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
}

/* ---------- Silo (silindir) ---------- */
function isoSilo() {
  return _svg(`<ellipse cx="57" cy="84" rx="26" ry="10" fill="rgba(30,50,10,.22)"/>
    <path d="M31 30 L31 80 A19 8 0 0 0 69 80 L69 30 Z" fill="url(#g-silo)" stroke="rgba(60,40,20,.5)" stroke-width="1.1"/>
    <path d="M31 46 A19 8 0 0 0 69 46 M31 63 A19 8 0 0 0 69 63" fill="none" stroke="rgba(90,100,115,.55)" stroke-width="1.4"/>
    <path d="M31 30 A19 17 0 0 1 69 30 A19 8 0 0 1 31 30 Z" fill="#3f8fd6" stroke="rgba(30,50,80,.55)" stroke-width="1.1"/>
    <path d="M31 30 A19 8 0 0 0 69 30" fill="none" stroke="#2e6fae" stroke-width="1.6"/>
    <rect x="45" y="56" width="9" height="13" rx="1.5" fill="#8a5530" stroke="#fff3e2" stroke-width="1.2"/>`, 'bld');
}

/* ---------- Maden ocağı (kayalık tepe) ---------- */
function isoMine() {
  return _svg(`<ellipse cx="56" cy="86" rx="46" ry="16" fill="rgba(30,50,10,.22)"/>
    <path d="M6 84 C10 58 24 40 44 34 C58 22 78 30 86 48 C96 58 98 74 94 86 Q50 100 6 84 Z" fill="url(#g-rock)" stroke="rgba(60,60,55,.6)" stroke-width="1.2"/>
    <path d="M36 88 L36 66 Q50 52 64 66 L64 92 Q50 96 36 88 Z" fill="#2b2420"/>
    <path d="M33 90 L33 64 Q50 46 67 64 L67 94" fill="none" stroke="#8a5a30" stroke-width="4" stroke-linejoin="round"/>
    <path d="M40 92 L58 76 M44 94 L62 79" stroke="#6b6b6b" stroke-width="2"/>
    <circle cx="74" cy="56" r="3" fill="#ffd34d"/><circle cx="26" cy="64" r="2.4" fill="#9ad7ff"/>`, 'bld');
}

/* ---------- Sipariş panosu ---------- */
function isoOrderBoard() {
  const L = isoLocal(-0.32, 0.05), F = isoLocal(0.12, 0.05);
  const h = 30, top = 12;
  return _svg(`<ellipse cx="54" cy="86" rx="34" ry="11" fill="rgba(30,50,10,.2)"/>
    <line x1="${L[0]}" y1="${L[1]}" x2="${L[0]}" y2="${L[1] - h - top}" stroke="#7a4b25" stroke-width="4"/>
    <line x1="${F[0]}" y1="${F[1]}" x2="${F[0]}" y2="${F[1] - h - top}" stroke="#7a4b25" stroke-width="4"/>
    <polygon points="${_p([_up(L, top), _up(F, top), _up(F, top + h), _up(L, top + h)])}" fill="#c99560" stroke="#6d4425" stroke-width="1.4"/>
    <polygon points="${_p([_up(_lerp(L, F, .1), top + 6), _up(_lerp(L, F, .42), top + 6), _up(_lerp(L, F, .42), top + 22), _up(_lerp(L, F, .1), top + 22)])}" fill="#fffaf0"/>
    <polygon points="${_p([_up(_lerp(L, F, .55), top + 9), _up(_lerp(L, F, .88), top + 9), _up(_lerp(L, F, .88), top + 25), _up(_lerp(L, F, .55), top + 25)])}" fill="#fff3c4"/>
    <text x="74" y="90" font-size="26" text-anchor="middle">🚚</text>`, 'bld');
}

/* ---------- Ağaçlar & bitki örtüsü ---------- */
function isoTree(v = 0, sc = 1) {
  const g = ['g-leaf1', 'g-leaf2', 'g-leaf3'][v % 3];
  const t = `translate(50 80) scale(${sc}) translate(-50 -80)`;
  return _svg(`<g transform="${t}"><ellipse cx="57" cy="83" rx="25" ry="9" fill="rgba(30,50,10,.25)"/>
    <path d="M46 82 L47.5 54 L52.5 54 L54 82 Q50 85 46 82 Z" fill="url(#g-trunk)"/>
    <circle cx="35" cy="50" r="15" fill="url(#${g})"/><circle cx="65" cy="50" r="15" fill="url(#${g})"/>
    <circle cx="50" cy="38" r="21" fill="url(#${g})"/><circle cx="50" cy="56" r="15" fill="url(#${g})"/>
    <circle cx="43" cy="30" r="6" fill="rgba(255,255,220,.35)"/></g>`, 'tree');
}
function isoPine(sc = 1) {
  const t = `translate(50 80) scale(${sc}) translate(-50 -80)`;
  return _svg(`<g transform="${t}"><ellipse cx="56" cy="83" rx="20" ry="7" fill="rgba(30,50,10,.25)"/>
    <rect x="47" y="68" width="6" height="15" fill="url(#g-trunk)"/>
    <polygon points="50,34 30,72 70,72" fill="url(#g-pine)"/>
    <polygon points="50,20 34,52 66,52" fill="url(#g-pine)"/>
    <polygon points="50,8 38,34 62,34" fill="url(#g-pine)"/>
    <path d="M50 10 L44 24" stroke="rgba(255,255,220,.35)" stroke-width="2"/></g>`, 'tree');
}
function isoBush(v = 0) {
  const g = ['g-leaf2', 'g-leaf1', 'g-leaf3'][v % 3];
  return _svg(`<ellipse cx="54" cy="85" rx="24" ry="8" fill="rgba(30,50,10,.22)"/>
    <circle cx="38" cy="76" r="11" fill="url(#${g})"/><circle cx="62" cy="76" r="11" fill="url(#${g})"/><circle cx="50" cy="69" r="13" fill="url(#${g})"/>
    <circle cx="44" cy="66" r="2.2" fill="#ff7aa8"/><circle cx="58" cy="72" r="2.2" fill="#fff"/><circle cx="51" cy="78" r="2" fill="#ffd34d"/>`, 'bush');
}
function isoRock(coal) {
  return _svg(`<ellipse cx="54" cy="86" rx="25" ry="8" fill="rgba(30,50,10,.22)"/>
    <path d="M28 84 L32 66 L46 56 L62 58 L74 70 L76 84 Q52 92 28 84 Z" fill="url(#${coal ? 'g-coal' : 'g-rock'})" stroke="rgba(50,50,45,.55)" stroke-width="1.1"/>
    <path d="M46 56 L50 72 L74 70 M50 72 L40 86" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.2"/>
    ${coal ? '<circle cx="58" cy="72" r="2.6" fill="#111"/><circle cx="42" cy="76" r="2" fill="#111"/><circle cx="64" cy="80" r="1.6" fill="#111"/>' : ''}`, 'rock');
}
function isoTuft(seed) {
  const x = 30 + seed * 40, y = 70 + seed * 14;
  return _svg(`<path d="M${x} ${y} q-2 -8 -6 -10 M${x} ${y} q0 -9 1 -12 M${x} ${y} q3 -7 7 -9" stroke="#4f9a2f" stroke-width="2" fill="none" stroke-linecap="round"/>`, 'tuft');
}
function isoFlowers(seed) {
  const cols = ['#ff7aa8', '#fff27a', '#ffffff', '#c79bff'];
  let s = '';
  for (let i = 0; i < 4; i++) {
    const a = (seed * 7 + i * 1.7) % 1, b = (seed * 13 + i * 2.3) % 1;
    const [x, y] = isoLocal(a * 0.8 - 0.4, b * 0.8 - 0.4);
    s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 5}" stroke="#3f8a2a" stroke-width="1.2"/><circle cx="${x}" cy="${y - 6}" r="2.6" fill="${cols[i % 4]}"/>`;
  }
  return _svg(s, 'tuft');
}

/* ---------- Ağıl çiti (arka & ön ayrı) ---------- */
function isoFence(part, k = 0.9, color = '#c08a52') {
  const A = ISO_A * k, B = ISO_B * k;
  const L = [ISO_CX - A, ISO_CY], F = [ISO_CX, ISO_CY + B], R = [ISO_CX + A, ISO_CY], K = [ISO_CX, ISO_CY - B];
  const edges = part === 'back' ? [[L, K], [K, R]] : [[L, F], [F, R]];
  let s = '';
  for (const [a, b] of edges) {
    for (const h of [7, 13]) s += `<line x1="${a[0]}" y1="${a[1] - h}" x2="${b[0]}" y2="${b[1] - h}" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
    for (let i = 0; i <= 4; i++) {
      const p = _lerp(a, b, i / 4);
      s += `<line x1="${p[0]}" y1="${p[1]}" x2="${p[0]}" y2="${p[1] - 17}" stroke="${shade(color, -0.25)}" stroke-width="3" stroke-linecap="round"/>`;
    }
  }
  return _svg(s, part === 'back' ? 'fence-back' : 'fence-front');
}

/* ---------- Ekin tarlası: 3×3 bitki ---------- */
const CROP_SPOTS = (() => {
  const out = [];
  for (const s of [-0.28, 0, 0.28]) for (const t of [-0.28, 0, 0.28]) out.push(isoLocal(s, t));
  return out.sort((a, b) => a[1] - b[1]);
})();
function isoSprouts(p) {
  const sc = 0.5 + p;
  let s = '';
  for (const [x, y] of CROP_SPOTS) {
    s += `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 0 Q-5 -5 -6 -9 Q-1 -8 0 0 Q4 -7 7 -8 Q5 -3 0 0" fill="#6ccf3e" stroke="#3e8a24" stroke-width=".6"/></g>`;
  }
  return _svg(s, 'sprouts');
}
function isoCropIcons(iconHtml, cls) {
  return `<div class="crop-field ${cls}">` + CROP_SPOTS.map(([x, y], i) =>
    `<span style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;animation-delay:${(i * 0.13).toFixed(2)}s">${iconHtml}</span>`).join('') + '</div>';
}
