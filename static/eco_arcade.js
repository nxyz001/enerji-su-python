/*
 * eco_arcade.js — Yeşil Vadi (ağaç bahçesi) + 3 yeni oyun
 *
 *   Oyunlar: Güneşli Vadi Çiftliği (ciftlik-diyari/) ve Mikro Bricks (games.js)
 *
 * Her TREE_EP (300) toplam kazanılan EP = bahçeye 1 ağaç.
 * Kullanım: window.EcoArcade.mountArcade(kapsayici, { getWallet, earn, classicGames })
 */
(() => {
  'use strict';

  const TREE_EP = 300; // 1 ağaç = 300 EP (orta zorluk: ~2 saat aktif oyun)
  // Kullanıcıya gösterilen ağaç vaadi — fidan bağışı yaptığınız kurumu buraya yazabilirsiniz.
  const TREE_PROMISE = `Oyunlarda kazandığın her <b>${TREE_EP} EP</b> ile senin adına <b>gerçek bir fidan</b> dikiyoruz. Diktiğin her ağaç aşağıdaki bahçede de yeşeriyor; çatlak toprak canlanıyor, çiçekler, gölet ve kelebekler geliyor.`;
  const SLOTS = 40;
  const ZONES = ['Çorak Tepe', 'Kurak Ova', 'Sessiz Vadi', 'Rüzgârlı Yayla', 'Gizli Koru', 'Büyük Orman'];
  const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  // ---------------------------------------------------------------- yardımcılar
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutBack = (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(c1, c2, t) {
    const a = hexToRgb(c1);
    const b = hexToRgb(c2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  const fmt = (n) => Math.round(n).toLocaleString('tr-TR');
  const pad2 = (n) => String(n).padStart(2, '0');

  function makeCanvas(W, H) {
    const c = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    c.className = 'ea-canvas';
    c.style.aspectRatio = `${W} / ${H}`;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, ctx };
  }
  function startLoop(fn) {
    let running = true;
    let last = performance.now();
    let id = 0;
    const frame = (now) => {
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      fn(dt, now / 1000);
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => {
      running = false;
      cancelAnimationFrame(id);
    };
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function emoji(ctx, ch, x, y, size) {
    ctx.font = `${size}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x, y);
  }
  // =====================================================================
  // YEŞİL VADİ — AĞAÇ BAHÇESİ
  // =====================================================================
  const GW = 720;
  const GH = 320;
  const garden = (() => {
    const rnd = mulberry32(20261210);
    const cx = GW / 2;
    const cy = 208;
    const rx = 322;
    const ry = 90;
    const pond = { x: cx + 175, y: cy + 18, rx: 58, ry: 17 };
    const pts = [];
    let guard = 0;
    while (pts.length < SLOTS && guard++ < 8000) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 0.88;
      const x = cx + Math.cos(a) * rx * d;
      const y = cy + Math.sin(a) * ry * d;
      if (Math.hypot((x - pond.x) / (pond.rx + 24), (y - pond.y) / (pond.ry + 24)) < 1) continue;
      if (pts.some((p) => Math.hypot(p.x - x, (p.y - y) * 2.2) < 40)) continue;
      pts.push({ x, y, type: pts.length % 4, seed: rnd() });
    }
    const drawOrder = pts.map((_, i) => i).sort((a, b) => pts[a].y - pts[b].y);
    const tufts = Array.from({ length: 60 }, () => {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 0.95;
      return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, k: rnd(), hue: rnd() };
    });
    const cracks = Array.from({ length: 10 }, () => {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 0.8;
      let x = cx + Math.cos(a) * rx * d;
      let y = cy + Math.sin(a) * ry * d;
      const line = [[x, y]];
      for (let i = 0; i < 4; i++) {
        x += (rnd() - 0.5) * 34;
        y += (rnd() - 0.5) * 10;
        line.push([x, y]);
      }
      return line;
    });
    return { cx, cy, rx, ry, pond, pts, drawOrder, tufts, cracks };
  })();

  function gardenInfo(lifetimeEp) {
    const life = Math.max(0, Number(lifetimeEp) || 0);
    const total = Math.floor(life / TREE_EP);
    const zone = total > 0 && total % SLOTS === 0 ? total / SLOTS - 1 : Math.floor(total / SLOTS);
    const inZone = total - zone * SLOTS;
    const rem = life % TREE_EP;
    return { life, total, zone, inZone, progress: rem / TREE_EP, toNext: TREE_EP - rem };
  }
  const zoneName = (z) => ZONES[z] || `Bölge ${z + 1}`;

  function drawTree(ctx, p, scale, t) {
    const { x, y, type, seed } = p;
    const depth = 0.72 + 0.5 * ((y - (garden.cy - garden.ry)) / (2 * garden.ry));
    const s = depth * scale;
    if (s <= 0.01) return;
    const sway = Math.sin(t * 1.3 + seed * 10) * 1.6 * s;
    ctx.fillStyle = 'rgba(30,60,20,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 13 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (type === 1) {
      ctx.fillStyle = '#7a4a24';
      ctx.fillRect(x - 2.5 * s, y - 12 * s, 5 * s, 12 * s);
      const layers = ['#2f7d4a', '#358f55', '#3fa463'];
      layers.forEach((col, i) => {
        const ly = y - 12 * s - i * 11 * s;
        const lw = (17 - i * 4) * s;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x - lw + sway * (i / 2), ly);
        ctx.lineTo(x + sway * (1 + i / 2), ly - 20 * s);
        ctx.lineTo(x + lw + sway * (i / 2), ly);
        ctx.closePath();
        ctx.fill();
      });
      return;
    }
    if (type === 3) {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(x - 2.5 * s, y - 20 * s, 5 * s, 20 * s);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 2.5 * s, y - 14 * s, 3 * s, 1.5 * s);
      ctx.fillStyle = '#7ccf5a';
      ctx.beginPath();
      ctx.ellipse(x + sway, y - 36 * s, 10 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(x - 3 * s + sway, y - 42 * s, 4 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(x - 3 * s, y - 18 * s, 6 * s, 18 * s);
    const greens = type === 2 ? ['#5cb85c', '#4caf50', '#6cc46c'] : ['#3f9f4a', '#4caf50', '#2e8b3d'];
    ctx.fillStyle = greens[0];
    circle(ctx, x + sway, y - 31 * s, 15 * s);
    ctx.fillStyle = greens[1];
    circle(ctx, x - 10 * s + sway, y - 24 * s, 11 * s);
    ctx.fillStyle = greens[2];
    circle(ctx, x + 10 * s + sway, y - 25 * s, 11 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    circle(ctx, x - 4 * s + sway, y - 36 * s, 6 * s);
    if (type === 2) {
      ctx.fillStyle = '#ef4444';
      [[-7, -30], [6, -36], [9, -22], [-2, -22]].forEach(([dx, dy]) => circle(ctx, x + dx * s + sway, y + dy * s, 2.2 * s));
    }
  }

  function drawGarden(ctx, t, since, gi, newFrom) {
    const r = gi.inZone / SLOTS;
    const { cx, cy, rx, ry, pond } = garden;
    const sky = ctx.createLinearGradient(0, 0, 0, GH);
    sky.addColorStop(0, mix('#e9dfcf', '#a5d8ff', r));
    sky.addColorStop(1, mix('#f6efe4', '#e6f7ff', r));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, GW, GH);
    ctx.fillStyle = mix('#fbbf77', '#fde047', r);
    circle(ctx, 620, 58, 26);
    ctx.globalAlpha = 0.25;
    circle(ctx, 620, 58, 36 + Math.sin(t * 1.2) * 3);
    ctx.globalAlpha = 1;
    [[110, 52, 1], [420, 38, 0.8], [640, 92, 0.65]].forEach(([bx, by, s], i) => {
      const x = ((bx + t * (6 + i * 3)) % (GW + 160)) - 80;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      circle(ctx, x, by, 16 * s);
      circle(ctx, x + 18 * s, by - 6 * s, 20 * s);
      circle(ctx, x + 38 * s, by, 15 * s);
    });
    if (r >= 1) {
      ['#f87171', '#fbbf24', '#4ade80', '#60a5fa', '#a78bfa'].forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(cx, cy + 40, 300 - i * 6, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 34, rx + 10, ry + 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#a9825a', '#4f9a4a', r);
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#d8b98f', '#86cf6e', r);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    const crackA = clamp(1 - r / 0.5, 0, 1);
    if (crackA > 0) {
      ctx.strokeStyle = `rgba(120,80,45,${0.45 * crackA})`;
      ctx.lineWidth = 1.5;
      garden.cracks.forEach((line) => {
        ctx.beginPath();
        line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      });
    }
    garden.tufts.forEach((tf) => {
      if (tf.k > r * 1.25) return;
      ctx.strokeStyle = '#4d9a3a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        ctx.moveTo(tf.x + k * 2.5, tf.y);
        ctx.lineTo(tf.x + k * 4 + Math.sin(t * 2 + tf.hue * 9) * 0.8, tf.y - 6);
      }
      ctx.stroke();
      if (r >= 0.35 && tf.k < 0.35) {
        ctx.fillStyle = tf.hue < 0.5 ? '#f472b6' : '#facc15';
        circle(ctx, tf.x + 3, tf.y - 7, 2.3);
      }
    });
    if (r >= 0.5) {
      ctx.fillStyle = '#5bb6e8';
      ctx.beginPath();
      ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#93d5f5';
      ctx.beginPath();
      ctx.ellipse(pond.x - 8, pond.y - 3, pond.rx * 0.65, pond.ry * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      const sh = Math.sin(t * 1.6) * 8;
      ctx.beginPath();
      ctx.moveTo(pond.x - 20 + sh, pond.y - 2);
      ctx.lineTo(pond.x + 4 + sh, pond.y - 2);
      ctx.stroke();
    }

    const nextIdx = gi.inZone < SLOTS ? gi.inZone : -1;
    garden.drawOrder.forEach((i) => {
      const p = garden.pts[i];
      if (i < gi.inZone) {
        let scale = 1;
        if (i >= newFrom) {
          const k = clamp((since - (i - newFrom) * 0.12 - 0.2) / 0.7, 0, 1);
          scale = k <= 0 ? 0 : easeOutBack(k);
          if (k > 0 && k < 1) {
            ctx.strokeStyle = `rgba(250,204,21,${1 - k})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y - 20, 10 + k * 26, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        drawTree(ctx, p, scale, t);
      } else if (i === nextIdx) {
        const s = 0.5 + gi.progress * 0.7;
        ctx.fillStyle = 'rgba(110,75,40,0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 10, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4d7c0f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y - 12 * s);
        ctx.stroke();
        ctx.fillStyle = '#65a30d';
        ctx.beginPath();
        ctx.ellipse(p.x - 4 * s, p.y - 12 * s, 4.5 * s, 2.4 * s, -0.5, 0, Math.PI * 2);
        ctx.ellipse(p.x + 4 * s, p.y - 13 * s, 4.5 * s, 2.4 * s, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(22,163,74,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(p.x, p.y - 8, 17 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(110,75,40,0.28)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 9, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (r >= 0.7) {
      for (let i = 0; i < 3; i++) {
        const bx = cx + Math.sin(t * 0.5 + i * 2.1) * 220;
        const by = cy - 40 + Math.sin(t * 1.3 + i) * 30;
        emoji(ctx, '🦋', bx, by, 14);
      }
    }
    if (r >= 0.85) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const bx = ((t * 30 + i * 60) % (GW + 100)) - 50;
        const by = 70 + i * 12 + Math.sin(t * 2 + i) * 4;
        const f = Math.sin(t * 8 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - f);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + 7, by - f);
        ctx.stroke();
      }
    }
  }

  function runGarden(host, getState) {
    const { c, ctx } = makeCanvas(GW, GH);
    host.appendChild(c);
    const first = getState(performance.now() / 1000);
    drawGarden(ctx, performance.now() / 1000, first.since, first.gi, first.newFrom); // ilk kare hemen
    let frame = 0;
    const stop = startLoop((dt, t) => {
      frame += 1;
      if (frame % 2) return; // ~30 fps yeterli, işlemciyi yormasın
      const s = getState(t);
      drawGarden(ctx, t, s.since, s.gi, s.newFrom);
    });
    return () => {
      stop();
      c.remove();
    };
  }

  /** Giriş sayfasındaki küçük bahçe önizlemesi */
  function mountGardenMini(host, lifetimeEp) {
    injectStyles();
    let gi = gardenInfo(lifetimeEp);
    let newFrom = gi.inZone;
    let t0 = null;
    const stop = runGarden(host, (t) => {
      if (t0 == null) t0 = t;
      return { gi, newFrom, since: t - t0 };
    });
    return {
      update(life) {
        const n = gardenInfo(life);
        if (n.total > gi.total) {
          newFrom = n.zone === gi.zone ? gi.inZone : 0;
          t0 = null;
        }
        gi = n;
      },
      info: () => gi,
      stop,
    };
  }

  // =====================================================================
  // OYUN MERKEZİ (bahçe + oyun kartları)
  // =====================================================================
  // Ana oyun kartlarının görünümü (oyunların kendisi games.js / ciftlik-diyari içinde)
  const GAME_META = {
    eco_farm: { tag: 'Çiftlik • Üretim • Ticaret', desc: 'Ekin ek, hayvan besle, fabrikalarda ürün üret, kamyon ve gemi siparişlerini yetiştir. Güneş paneli ve rüzgâr türbiniyle çiftliğini yeşil enerjiyle büyüt.', grad: 'linear-gradient(135deg,#d9f99d,#86efac 55%,#4ade80)', big: true },
    brick_breaker: { tag: 'Arcade • Refleks', desc: 'Raketle topu sektir, enerji tuğlalarını kır, güçlendirmeleri yakala ve bölümleri geç.', grad: 'linear-gradient(135deg,#fde68a,#fdba74 55%,#fb7185)' },
  };
  const GAMES = [];

  function mountArcade(container, opts = {}) {
    injectStyles();
    const classic = Array.isArray(opts.classicGames) ? opts.classicGames : [];
    let wallet = { ...(opts.getWallet ? opts.getWallet() || {} : {}) };
    const root = document.createElement('div');
    root.className = 'ea-root';
    container.innerHTML = '';
    container.appendChild(root);
    let gameUnmount = null;
    let gardenStop = null;
    let toastEl = null;
    let toastTimer = 0;
    const session = { ep: 0, trees: 0 };
    const SEEN_KEY = 'ea_seen_trees_v1';

    const lifetime = () => Number(wallet.lifetime_earned != null ? wallet.lifetime_earned : wallet.points) || 0;
    const readSeen = () => {
      try {
        const v = localStorage.getItem(SEEN_KEY);
        return v == null ? null : Number(v);
      } catch (_e) {
        return null;
      }
    };
    const writeSeen = (n) => {
      try {
        localStorage.setItem(SEEN_KEY, String(n));
      } catch (_e) { /* yok say */ }
    };

    function toast(msg) {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'ea-toast';
        toastEl.setAttribute('role', 'status');
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = msg;
      toastEl.classList.remove('ea-hidden');
      toastEl.style.animation = 'none';
      void toastEl.offsetWidth;
      toastEl.style.animation = '';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl && toastEl.classList.add('ea-hidden'), 3600);
    }

    function stopAll() {
      if (gameUnmount) {
        try { gameUnmount(); } catch (_e) { /* yok say */ }
        gameUnmount = null;
      }
      if (gardenStop) {
        gardenStop();
        gardenStop = null;
      }
    }

    function updateSessionChip() {
      const chip = root.querySelector('.ea-session');
      if (chip) chip.textContent = session.ep ? `Bu oturum: +${session.ep} EP${session.trees ? ` • 🌳 +${session.trees}` : ''}` : 'Oyna ve EP kazan';
    }

    function showMenu() {
      stopAll();
      if (opts.getWallet) {
        const fresh = opts.getWallet();
        if (fresh) wallet = { ...wallet, ...fresh };
      }
      const gi = gardenInfo(lifetime());
      const seen = readSeen();
      const seenTotal = seen == null ? 0 : Math.min(seen, gi.total);
      const newFrom = Math.max(0, seenTotal - gi.zone * SLOTS);
      writeSeen(gi.total);
      const hs = wallet.high_scores || {};
      root.innerHTML = `
        <section class="ea-garden">
          <div class="ea-garden-top">
            <div class="ea-garden-copy">
              <span class="ea-chip ea-chip-green">🌳 Yeşil Vadi • Ağaç Bahçen</span>
              <h3 class="ea-h3">${esc(zoneName(gi.zone))}</h3>
              <p class="ea-muted">${TREE_PROMISE}</p>
            </div>
            <div class="ea-stats">
              <div><strong>${gi.inZone}/${SLOTS}</strong><small>Bu bölgede</small></div>
              <div><strong>${gi.total}</strong><small>Toplam ağaç</small></div>
              <div><strong>~${fmt(gi.total * 21)} kg</strong><small>CO₂ / yıl*</small></div>
            </div>
          </div>
          <div class="ea-garden-canvas"></div>
          <div class="ea-progress" role="progressbar" aria-label="Sonraki ağaç" aria-valuemin="0" aria-valuemax="${TREE_EP}" aria-valuenow="${TREE_EP - gi.toNext}"><span style="width:${(gi.progress * 100).toFixed(1)}%"></span></div>
          <div class="ea-garden-foot"><span>🌱 Sonraki ağaca <b>${gi.toNext} EP</b> kaldı</span><span class="ea-muted">*Bir ağaç yılda ortalama ~21 kg CO₂ emer (yaklaşık değer).</span></div>
        </section>
        <div class="ea-section-head">
          <h3 class="ea-h3">Oyna, EP kazan, ağaç dik</h3>
          <span class="ea-chip ea-session"></span>
        </div>
        <div class="ea-games ea-games-2">${classic.map((cg, i) => {
          const m = GAME_META[cg.id] || {};
          return `
          <button type="button" class="ea-card ${m.big ? 'ea-card-big' : ''}" data-classic="${i}">
            <span class="ea-card-art" style="background:${m.grad || '#e2e8f0'}"><span>${cg.emoji || '🎮'}</span></span>
            <span class="ea-card-body">
              <span class="ea-card-tag">${esc(m.tag || 'Oyun')}</span>
              <strong>${esc(cg.title)}</strong>
              <small>${esc(m.desc || '')}</small>
              <span class="ea-card-foot"><span>🏆 Rekor: ${fmt(hs[cg.id] || 0)}</span><span class="ea-play-pill">▶ Oyna</span></span>
            </span>
          </button>`;
        }).join('')}</div>`;
      updateSessionChip();
      let t0 = null;
      gardenStop = runGarden(root.querySelector('.ea-garden-canvas'), (t) => {
        if (t0 == null) t0 = t;
        return { gi, newFrom, since: t - t0 };
      });
      root.querySelectorAll('[data-classic]').forEach((btn) => {
        btn.addEventListener('click', () => launch(classic[Number(btn.dataset.classic)], true));
      });
    }

    function launch(gm, isClassic) {
      if (!gm) return;
      stopAll();
      root.innerHTML = `
        <div class="ea-play">
          <div class="ea-play-bar">
            <button type="button" class="ea-btn ea-btn-ghost ea-back">← Bahçe &amp; Oyunlar</button>
            <strong class="ea-play-title">${gm.emoji || '🎮'} ${esc(gm.title)}</strong>
            <span class="ea-chip ea-chip-green ea-session"></span>
          </div>
          <div class="ea-play-host"></div>
        </div>`;
      updateSessionChip();
      root.querySelector('.ea-back').addEventListener('click', showMenu);
      const host = root.querySelector('.ea-play-host');
      if (isClassic) {
        gameUnmount = gm.launch(host);
      }
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }

    if (opts.startGame) launch(classic.find((gm) => gm.id === opts.startGame), true);
    else showMenu();

    return () => {
      stopAll();
      clearTimeout(toastTimer);
      if (toastEl) toastEl.remove();
      toastEl = null;
      root.remove();
    };
  }

  // ---------------------------------------------------------------- stiller
  let stylesInjected = false;
  function injectStyles() {
    if (stylesInjected) return;
    stylesInjected = true;
    const css = `
.ea-root{font-family:${FONT};color:#0f172a;display:flex;flex-direction:column;gap:18px;text-align:left}
.ea-root *{box-sizing:border-box}
.ea-garden{background:#fff;border:1px solid #e3eee0;border-radius:28px;padding:20px;box-shadow:0 12px 30px -20px rgba(22,101,52,.4);display:flex;flex-direction:column;gap:12px}
.ea-garden-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:14px;align-items:flex-start}
.ea-garden-copy{flex:1 1 280px;min-width:0}
.ea-h3{font-size:1.2rem;font-weight:800;margin:6px 0 4px;letter-spacing:-.01em;color:#0f172a}
.ea-muted{color:#64748b;font-size:.8rem;line-height:1.5;margin:0}
.ea-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:.72rem;font-weight:800;white-space:nowrap}
.ea-chip-green{background:#dcfce7;color:#166534}
.ea-stats{display:flex;gap:8px;flex-wrap:wrap}
.ea-stats>div{background:#f6faf4;border:1px solid #e3efdf;border-radius:18px;padding:8px 14px;display:flex;flex-direction:column;min-width:92px}
.ea-stats strong{font-size:1.05rem;font-weight:800;color:#166534}
.ea-stats small{font-size:.68rem;color:#64748b;font-weight:600}
.ea-garden-canvas{border-radius:22px;overflow:hidden;background:#eef6ea}
.ea-canvas{display:block;width:100%;height:auto}
.ea-progress{height:10px;border-radius:999px;background:#eef2f0;overflow:hidden}
.ea-progress span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#86efac,#22c55e);transition:width .6s ease}
.ea-garden-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:.8rem;color:#166534}
.ea-section-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.ea-games{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}
.ea-games-2{grid-template-columns:1.5fr 1fr}
.ea-card-big .ea-card-art{height:150px;font-size:76px}
@media (max-width:720px){.ea-games-2{grid-template-columns:1fr}}
.ea-card{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;background:#fff;border:1px solid #e5e7eb;border-radius:26px;overflow:hidden;transition:transform .18s ease,box-shadow .18s ease}
.ea-card:hover{transform:translateY(-3px);box-shadow:0 18px 32px -20px rgba(15,23,42,.45)}
.ea-card:focus-visible{outline:3px solid #22c55e;outline-offset:2px}
.ea-card-art{height:108px;display:flex;align-items:center;justify-content:center;font-size:52px}
.ea-card-art span{filter:drop-shadow(0 6px 10px rgba(0,0,0,.15));transition:transform .25s ease}
.ea-card:hover .ea-card-art span{transform:scale(1.12) rotate(-6deg)}
.ea-card-body{display:flex;flex-direction:column;gap:4px;padding:14px 16px 16px}
.ea-card-tag{font-size:.66rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
.ea-card-body strong{font-size:1.05rem;font-weight:800}
.ea-card-body small{font-size:.78rem;color:#475569;line-height:1.45;min-height:2.9em}
.ea-card-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;font-size:.75rem;font-weight:700;color:#64748b}
.ea-play-pill{background:#0f172a;color:#fff;padding:6px 14px;border-radius:999px;font-weight:800}
.ea-classic{background:#f8fafc;border:1px dashed #cbd5e1;border-radius:20px;padding:10px 16px}
.ea-classic summary{cursor:pointer;font-weight:800;font-size:.85rem;color:#334155}
.ea-classic-list{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.ea-btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 18px;border-radius:999px;font-family:${FONT};font-weight:800;font-size:.85rem;transition:transform .12s ease}
.ea-btn:hover{transform:translateY(-1px)}
.ea-btn:focus-visible{outline:3px solid #22c55e;outline-offset:2px}
.ea-btn-primary{background:linear-gradient(90deg,#22c55e,#16a34a);color:#fff;box-shadow:0 8px 18px -10px rgba(22,163,74,.8)}
.ea-btn-ghost{background:#fff;border:1px solid #e2e8f0;color:#0f172a}
.ea-play{display:flex;flex-direction:column;gap:12px}
.ea-play-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
.ea-play-title{font-size:1.05rem;font-weight:800}
.ea-stage{display:flex;flex-direction:column;gap:8px;max-width:900px;margin:0 auto;width:100%}
.ea-hud{display:flex;flex-wrap:wrap;gap:6px;min-height:30px}
.ea-hud-item{background:#f1f5f9;border-radius:999px;padding:5px 12px;font-size:.78rem;font-weight:700;color:#334155}
.ea-hud-item b{color:#0f172a}
.ea-canvas-box{position:relative;border-radius:22px;overflow:hidden;background:#0f172a;box-shadow:0 14px 34px -20px rgba(15,23,42,.6);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.ea-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,23,42,.45);backdrop-filter:blur(3px)}
.ea-hidden{display:none!important}
.ea-overlay-card{background:#fff;border-radius:26px;padding:20px 22px;max-width:440px;width:100%;text-align:center;box-shadow:0 20px 50px -20px rgba(0,0,0,.5);max-height:100%;overflow:auto}
.ea-overlay-emoji{font-size:40px;line-height:1.1}
.ea-overlay-card h3{font-size:1.3rem;font-weight:800;margin:8px 0 8px}
.ea-overlay-body{font-size:.86rem;color:#475569;line-height:1.5;display:flex;flex-direction:column;gap:8px}
.ea-fact{background:#f0fdf4;border-radius:14px;padding:8px 12px;color:#166534;font-size:.78rem}
.ea-big{font-size:1.6rem;font-weight:800;color:#0f172a}
.ea-earn{font-weight:800;color:#16a34a;font-size:1rem}
.ea-overlay-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}
.ea-toast{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);z-index:9999;background:#14532d;color:#fff;padding:10px 18px;border-radius:999px;font:700 .85rem ${FONT};box-shadow:0 12px 30px -12px rgba(0,0,0,.5);animation:ea-pop .3s ease;max-width:calc(100vw - 32px);text-align:center}
.ea-mini-canvas{border-radius:22px}
@keyframes ea-pop{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
@media (max-width:640px){.ea-stats{width:100%}.ea-stats>div{flex:1;min-width:0}.ea-garden{padding:14px;border-radius:22px}.ea-overlay-card{padding:14px}.ea-overlay-body{font-size:.8rem}}
@media (prefers-reduced-motion:reduce){.ea-card,.ea-btn,.ea-card-art span,.ea-progress span{transition:none}}
`;
    const el = document.createElement('style');
    el.id = 'eco-arcade-styles';
    el.textContent = css;
    document.head.appendChild(el);
  }

  window.EcoArcade = { mountArcade, mountGardenMini, gardenInfo, TREE_EP, GAMES: GAMES.map((g) => ({ id: g.id, title: g.title, emoji: g.emoji })) };
})();
