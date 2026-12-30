/*
 * Oyun Merkezi Köprüsü:
 * 1) Güneşli Vadi · Çiftlik Diyarı (/static/ciftlik-diyari/index.html) — Tam sürüm piksel çiftlik oyunu
 *    SQLite hesap kaydı, Misafir modu RAM izolasyonu, Tam Ekran ve Enerji Puanı (EP) cüzdan köprüsüyle çalışır.
 * 2) Mikro Bricks (TikTok Esintili 9:16 Dikey Arcade Brick Breaker)
 */
(function () {
  'use strict';

  function mountEcoFarm(container, opts = {}) {
    let latestState = opts.initialState || null;
    let localEp = typeof opts.getEpBalance === 'function' ? opts.getEpBalance() : (Number(opts.epBalance) || 0);
    let flushFn = null;
    let isFullscreen = false;
    let unmounted = false;

    container.innerHTML = `
      <div id="hd-shell" class="hayday-world-shell" style="border-color:#6b3e19;background:#268c17;">
        <div id="hd-stage" class="hayday-canvas-stage" style="height:680px;cursor:default;">
          <iframe
            id="ciftlik-diyari-frame"
            title="Güneşli Vadi · Çiftlik Diyarı"
            class="w-full h-full border-0 block"
            allow="fullscreen; autoplay"
          ></iframe>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#5b6476] mt-2 px-1">
        <span>🦊 <strong>Güneşli Vadi · Çiftlik Diyarı:</strong> WASD / Ok tuşları veya tıklamayla Tilki Çiftçi'yi yürüt; <strong>[Q] Sula</strong>, <strong>[E] Topla</strong>! Sağ üstteki <strong>⛶</strong> tuşuyla tam ekran oynayabilirsin.</span>
        <span>${opts.isGuest ? '⚠️ Misafir Modu: Veriler oturum sonunda silinir' : '✓ Tüm çiftlik ilerlemen hesabına otomatik kaydedilir'}</span>
      </div>
    `;

    const shell = container.querySelector('#hd-shell');
    const iframe = container.querySelector('#ciftlik-diyari-frame');

    const toggleFullscreen = () => {
      if (unmounted || !shell) return;
      isFullscreen = !isFullscreen;
      shell.classList.toggle('is-fullscreen', isFullscreen);
    };

    window.__ENERJI_CIFTLIK_BRIDGE__ = {
      getInitialContext() {
        const epNow = typeof opts.getEpBalance === 'function' ? opts.getEpBalance() : localEp;
        return {
          initialState: latestState,
          isGuest: Boolean(opts.isGuest),
          epBalance: epNow,
        };
      },
      registerFlush(fn) {
        flushFn = fn;
      },
      onSave(savedObj) {
        latestState = savedObj;
        if (typeof opts.onSaveFarm === 'function') {
          opts.onSaveFarm(savedObj);
        }
      },
      onEarnEp(pts, score, reason) {
        localEp = (typeof opts.getEpBalance === 'function' ? opts.getEpBalance() : localEp) + pts;
        if (typeof opts.onEarnPoints === 'function') {
          opts.onEarnPoints(pts, score, reason);
        }
        return localEp;
      },
      onToggleFullscreen: toggleFullscreen,
    };

    iframe.src = '/static/ciftlik-diyari/index.html';

    const onEscKey = (e) => {
      if (e.key === 'Escape' && isFullscreen && shell) {
        isFullscreen = false;
        shell.classList.remove('is-fullscreen');
      }
    };
    window.addEventListener('keydown', onEscKey);

    return () => {
      if (unmounted) return;
      unmounted = true;
      window.removeEventListener('keydown', onEscKey);
      if (typeof flushFn === 'function') {
        try { flushFn(); } catch (_e) {}
        flushFn = null;
      }
      if (iframe) {
        try {
          iframe.src = 'about:blank';
        } catch (_e) {}
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }
      if (window.__ENERJI_CIFTLIK_BRIDGE__) {
        delete window.__ENERJI_CIFTLIK_BRIDGE__;
      }
    };
  }

  // ==================== MİKRO BRICKS (9:16 DİKEY ARCADE) ====================
  function mountBrickBreaker(container, opts = {}) {
    const W = 432;
    const H = 720;
    const COLS = 36;
    const ROWS = 30;
    const BRICK_SIZE = 11;
    const BRICK_GAP = 1;
    const CELL = BRICK_SIZE + BRICK_GAP; // 12
    const GRID_Y = 19;
    const CEILING_Y = 14;
    const PADDLE_W = 68;
    const PADDLE_H = 9;
    const PADDLE_Y = 636;
    const BALL_R = 4.2;
    const BALL_SPEED = 5.4;
    const SUBSTEPS = 3;
    const MAX_BALLS = 12;
    const MULTIBALL_INTERVAL = 120;

    const THEMES = {
      dark:   { name: 'Karanlık',      arena: '#18181b', ceiling: '#b45b42', orange: '#ea7b2e', blue: '#2fa4de', emerald: '#2ec47e', wall: '#767a80' },
      neon:   { name: 'Neon Siber',    arena: '#09071a', ceiling: '#a855f7', orange: '#f43f5e', blue: '#06b6d4', emerald: '#22c55e', wall: '#475569' },
      forest: { name: 'Güneşli Orman', arena: '#0f2419', ceiling: '#eab308', orange: '#f59e0b', blue: '#38bdf8', emerald: '#4ade80', wall: '#64748b' },
      lava:   { name: 'Lav Volkan',    arena: '#1c0f0f', ceiling: '#ef4444', orange: '#fb923c', blue: '#facc15', emerald: '#f43f5e', wall: '#57534e' },
    };
    const PADDLE_STYLES = {
      coral: { name: 'Klasik Mercan', color: '#e26b4b', widthMult: 1.0 },
      cyan:  { name: 'Neon Mavi',     color: '#38bdf8', widthMult: 1.0 },
      gold:  { name: 'Altın Zırh',    color: '#facc15', widthMult: 1.05 },
      wide:  { name: 'Geniş Raket',   color: '#34d399', widthMult: 1.25 },
    };
    const BALL_STYLES = {
      white:  { name: 'Beyaz Klasik', color: '#ffffff', speedMult: 1.0 },
      gold:   { name: 'Altın Ateş',   color: '#fde047', speedMult: 1.08 },
      plasma: { name: 'Plazma Cyan',  color: '#67e8f9', speedMult: 1.15 },
      turbo:  { name: 'Turbo Kırmızı',color: '#fb7185', speedMult: 1.28 },
    };

    let custom = { theme: 'dark', paddle: 'coral', ball: 'white' };
    try {
      const saved = JSON.parse(localStorage.getItem('mikro_bricks_custom_v1') || '{}');
      if (THEMES[saved.theme]) custom.theme = saved.theme;
      if (PADDLE_STYLES[saved.paddle]) custom.paddle = saved.paddle;
      if (BALL_STYLES[saved.ball]) custom.ball = saved.ball;
    } catch (_e) {}

    const COLORS = {
      orange: THEMES[custom.theme].orange,
      blue: THEMES[custom.theme].blue,
      emerald: THEMES[custom.theme].emerald,
      wall1: THEMES[custom.theme].wall,
      wall2: THEMES[custom.theme].wall,
      wall3: THEMES[custom.theme].wall,
      paddle: PADDLE_STYLES[custom.paddle].color,
      ceiling: THEMES[custom.theme].ceiling,
      arena: THEMES[custom.theme].arena,
      ball: BALL_STYLES[custom.ball].color,
    };

    const LEVELS = [
      { id: 1,  label: '1. Turuncu Kale' },
      { id: 2,  label: '2. Mavi Kule' },
      { id: 3,  label: '3. Zümrüt Mahzen' },
      { id: 4,  label: '4. Piramit Vadisi' },
      { id: 5,  label: '5. Elmas Çekirdek' },
      { id: 6,  label: '6. Şimşek Koridoru' },
      { id: 7,  label: '7. Satranç Tahtası' },
      { id: 8,  label: '8. İkiz Kaleler' },
      { id: 9,  label: '9. Gökkuşağı Dalga' },
      { id: 10, label: '10. Labirent Kapısı' },
      { id: 11, label: '11. Yıldız Patlaması' },
      { id: 12, label: '12. Altın Sütunlar' },
      { id: 13, label: '13. Kalkan Duvarı' },
      { id: 14, label: '14. Spiral Girdap' },
      { id: 15, label: '15. Final Zirvesi' },
    ];

    container.innerHTML = `
      <div style="max-width:440px;margin:0 auto;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;user-select:none;-webkit-user-select:none;">
        <!-- Seviye Seçici Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
          <button id="tb-prev-lv" type="button" style="padding:5px 10px;border-radius:9999px;font-size:11px;font-weight:800;border:1px solid #e2e8f0;background:#ffffff;color:#1e293b;cursor:pointer;">◀</button>
          <select id="tb-lv-select" aria-label="Bölüm Seç" style="flex:1;padding:6px 12px;border-radius:9999px;font-size:11.5px;font-weight:800;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;cursor:pointer;">
            ${LEVELS.map((lv) => `<option value="${lv.id}">${lv.label}</option>`).join('')}
          </select>
          <button id="tb-next-lv" type="button" style="padding:5px 10px;border-radius:9999px;font-size:11px;font-weight:800;border:1px solid #e2e8f0;background:#ffffff;color:#1e293b;cursor:pointer;">▶</button>
        </div>
        <!-- Kişiselleştirme Barı (Tema / Raket / Top) -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px;">
          <select id="tb-theme-select" aria-label="Tema" style="padding:5px 8px;border-radius:9999px;font-size:10.5px;font-weight:700;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;cursor:pointer;">
            ${Object.entries(THEMES).map(([k, t]) => `<option value="${k}" ${custom.theme === k ? 'selected' : ''}>🎨 ${t.name}</option>`).join('')}
          </select>
          <select id="tb-paddle-select" aria-label="Raket" style="padding:5px 8px;border-radius:9999px;font-size:10.5px;font-weight:700;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;cursor:pointer;">
            ${Object.entries(PADDLE_STYLES).map(([k, p]) => `<option value="${k}" ${custom.paddle === k ? 'selected' : ''}>🏓 ${p.name}</option>`).join('')}
          </select>
          <select id="tb-ball-select" aria-label="Top" style="padding:5px 8px;border-radius:9999px;font-size:10.5px;font-weight:700;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;cursor:pointer;">
            ${Object.entries(BALL_STYLES).map(([k, b]) => `<option value="${k}" ${custom.ball === k ? 'selected' : ''}>⚪ ${b.name}</option>`).join('')}
          </select>
        </div>
        <div style="font-size:10.5px;font-weight:700;color:#64748b;margin:0 2px 8px;line-height:1.5">Güçlendirmeler: <b style="color:#16a34a">W</b> geniş raket • <b style="color:#0ea5e9">M</b> çoklu top • <b style="color:#a855f7">S</b> yavaş top • <b style="color:#e11d48">♥</b> ekstra can. Ardı ardına kırdığın tuğlalar kombo puanı verir.</div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:10px;font-size:11px;font-weight:700;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            <span style="padding:4px 10px;border-radius:9999px;background:#fff1f2;color:#9f1239;" id="tb-lives">❤️❤️❤️</span>
            <span style="padding:4px 10px;border-radius:9999px;background:#f1f5f9;color:#1e293b;font-variant-numeric:tabular-nums;">Skor: <strong id="tb-score">0</strong></span>
            <span style="padding:4px 10px;border-radius:9999px;background:#f1f5f9;color:#1e293b;font-variant-numeric:tabular-nums;">Tuğla: <strong id="tb-bricks">0</strong></span>
            <span style="padding:4px 10px;border-radius:9999px;background:#f1f5f9;color:#1e293b;font-variant-numeric:tabular-nums;">Top: <strong id="tb-balls">1</strong></span>
            <span style="padding:4px 10px;border-radius:9999px;background:#ecfdf5;color:#065f46;font-variant-numeric:tabular-nums;">+<strong id="tb-ep">0</strong> EP</span>
          </div>
          <button id="tb-restart" type="button" style="padding:5px 12px;border-radius:9999px;background:#18181b;color:#ffffff;font-size:11px;font-weight:700;border:none;cursor:pointer;">↻ Yeniden Başla</button>
        </div>
        <div style="background:#09090b;padding:22px 6px;border-radius:18px;box-shadow:0 18px 42px -12px rgba(9,9,11,0.45);">
          <div style="position:relative;background:${COLORS.arena};border:1.5px solid #2e2f34;padding-left:1px;overflow:hidden;">
            <canvas id="brick-canvas" width="${W}" height="${H}" style="width:100%;height:auto;display:block;cursor:pointer;touch-action:none;"></canvas>
            <div id="tb-overlay" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;pointer-events:none;">
              <div id="tb-pill" style="background:rgba(9,9,11,0.88);color:#f4f4f5;border:1px solid #2e2f34;border-radius:9999px;padding:10px 18px;font-size:11.5px;font-weight:600;line-height:1.45;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.45);max-width:92%;">
                Başlamak için tıkla (Fare barı yönetir • ESC ile duraklat)
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#brick-canvas');
    const ctx = canvas.getContext('2d');
    const overlayEl = container.querySelector('#tb-overlay');
    const pillEl = container.querySelector('#tb-pill');
    const bricksEl = container.querySelector('#tb-bricks');
    const ballsEl = container.querySelector('#tb-balls');
    const epEl = container.querySelector('#tb-ep');
    const livesEl = container.querySelector('#tb-lives');
    const scoreEl = container.querySelector('#tb-score');
    const restartBtn = container.querySelector('#tb-restart');
    const lvButtons = Array.from(container.querySelectorAll('[data-tb-lv]'));
    const lvSelect = container.querySelector('#tb-lv-select');

    let alive = true;
    let rafId = 0;
    let lastFrameTime = 0;
    let level = 1;
    let score = 0;
    let earnedEp = 0;
    let paidEp = 0;
    let brokenTotal = 0;
    let breakableRemaining = 0;

    let playing = false;
    let gameOver = false;
    let levelCleared = false;
    let wonAll = false;
    let pointerLocked = false;
    let hudDirty = true;

    let lives = 3;
    let combo = 0;
    let particles = [];
    let powerups = [];
    let floats = [];
    let wideUntil = 0;
    let slowUntil = 0;
    let shake = 0;
    let basePaddleW = PADDLE_W;
    const POWER = {
      wide:  { label: 'W', color: '#22c55e', text: 'Geniş Raket!' },
      multi: { label: 'M', color: '#0ea5e9', text: 'Çoklu Top!' },
      slow:  { label: 'S', color: '#a855f7', text: 'Yavaş Top!' },
      life:  { label: '♥', color: '#e11d48', text: '+1 Can!' },
    };
    let paddle = { x: (W - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
    let balls = [];
    let grid = [];
    const keys = { left: false, right: false };

    function clampPaddle(nx) {
      return Math.max(2, Math.min(W - paddle.w - 2, nx));
    }

    function createEmptyGrid() {
      const g = [];
      for (let r = 0; r < ROWS; r++) {
        g.push(new Array(COLS).fill(null));
      }
      return g;
    }

    function buildLevelGrid(lv) {
      const g = createEmptyGrid();
      const setCell = (r, c, kind, color) => {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
        g[r][c] = { kind, color };
      };

      if (lv === 1) {
        // Bölüm 1: Turuncu Kale — concentric double-ring hollow fortress
        for (let r = 0; r <= 25; r++) {
          for (let c = 0; c < COLS; c++) {
            if (r < 11 || c < 7 || c > 28) {
              setCell(r, c, 'brick', COLORS.orange);
              continue;
            }
            const isOuter = r === 11 || r === 25 || c === 7 || c === 28;
            const isMiddle = (r === 13 || r === 23) && c >= 9 && c <= 26 || (c === 9 || c === 26) && r >= 13 && r <= 23;
            const isInner = (r === 15 || r === 21) && c >= 11 && c <= 24 || (c === 11 || c === 24) && r >= 15 && r <= 21;
            const isEntranceSidewall = (r === 22 || r === 24) && (c === 15 || c === 20);

            if (isOuter || isMiddle || isInner || isEntranceSidewall) {
              setCell(r, c, 'wall', COLORS.wall1);
            }
          }
        }
        // Open bottom entrance channel leading into inner hollow room
        for (let r = 21; r <= 25; r++) {
          for (let c = 16; c <= 19; c++) {
            g[r][c] = null;
          }
        }
        // Passages between concentric rings & into the outer orange field
        g[18][7] = null;
        g[18][28] = null;
        g[15][9] = null;
        g[21][9] = null;
        g[15][26] = null;
        g[21][26] = null;
        g[15][17] = null;
        g[15][18] = null;
        g[18][11] = null;
        g[18][24] = null;
      } else if (lv === 2) {
        // Bölüm 2: Mavi Kule — sky-blue micro-bricks around T-shaped grey chimney with orange caps
        for (let r = 0; r <= 25; r++) {
          for (let c = 0; c < COLS; c++) {
            setCell(r, c, 'brick', COLORS.blue);
          }
        }
        // Bottom full-width floor with center entrance (c=17..18)
        for (let c = 0; c < COLS; c++) {
          if (c === 17 || c === 18) g[25][c] = null;
          else setCell(25, c, 'wall', COLORS.wall2);
        }
        // Vertical chimney stem (r=21..24)
        for (let r = 21; r <= 24; r++) {
          setCell(r, 16, 'wall', COLORS.wall2);
          setCell(r, 19, 'wall', COLORS.wall2);
          g[r][17] = null;
          g[r][18] = null;
        }
        // Horizontal T bottom wall (r=20)
        for (let c = 9; c <= 16; c++) setCell(20, c, 'wall', COLORS.wall2);
        for (let c = 19; c <= 26; c++) setCell(20, c, 'wall', COLORS.wall2);
        g[20][17] = null;
        g[20][18] = null;
        // Horizontal T corridor (r=19)
        setCell(19, 9, 'wall', COLORS.wall2);
        setCell(19, 26, 'wall', COLORS.wall2);
        for (let c = 10; c <= 25; c++) g[19][c] = null;
        // Horizontal T top wall + tip pockets (r=18)
        setCell(18, 9, 'wall', COLORS.wall2);
        setCell(18, 26, 'wall', COLORS.wall2);
        for (let c = 10; c <= 12; c++) g[18][c] = null;
        for (let c = 13; c <= 22; c++) setCell(18, c, 'wall', COLORS.wall2);
        for (let c = 23; c <= 25; c++) g[18][c] = null;
        // Two orange cap rows on left & right T-tips (r=17 and r=16)
        setCell(17, 9, 'wall', COLORS.wall2);
        setCell(17, 13, 'wall', COLORS.wall2);
        setCell(17, 22, 'wall', COLORS.wall2);
        setCell(17, 26, 'wall', COLORS.wall2);
        for (let c = 10; c <= 12; c++) {
          setCell(17, c, 'brick', COLORS.orange);
          setCell(16, c, 'brick', COLORS.orange);
        }
        for (let c = 23; c <= 25; c++) {
          setCell(17, c, 'brick', COLORS.orange);
          setCell(16, c, 'brick', COLORS.orange);
        }
      } else if (lv === 3) {
        // Bölüm 3: Zümrüt Mahzen — emerald-mint micro-bricks with twin-spiral grey chamber
        for (let r = 0; r <= 25; r++) {
          for (let c = 0; c < COLS; c++) {
            const mc = c < 18 ? c : 35 - c;
            if (r < 11 || mc < 3) {
              setCell(r, c, 'brick', COLORS.emerald);
              continue;
            }
            if (mc === 17) {
              if (r <= 12) setCell(r, c, 'brick', COLORS.emerald);
              continue;
            }
            const isOuter = r === 11 || r === 25 || mc === 3 || mc === 16;
            const isInnerLoop =
              (r === 14 && mc >= 6 && mc <= 13) ||
              (r === 22 && mc >= 6 && mc <= 13) ||
              (mc === 6 && r >= 14 && r <= 20) ||
              (mc === 13 && r >= 16 && r <= 22);

            if (isOuter || isInnerLoop) {
              setCell(r, c, 'wall', COLORS.wall3);
            } else if (r >= 16 && r <= 20 && mc >= 8 && mc <= 11) {
              const isCore = r === 18 && (mc === 9 || mc === 10);
              setCell(r, c, 'brick', isCore ? COLORS.orange : COLORS.emerald);
            }
          }
        }
        // Bottom & center-corridor entrances into twin spiral chambers
        for (const c of [9, 10, 25, 26]) g[25][c] = null;
        for (const r of [17, 18]) {
          g[r][16] = null;
          g[r][19] = null;
        }
      } else {
        // Bölümler 4..15: 12 farklı geometrik mimari desen
        const palette = [COLORS.orange, COLORS.blue, COLORS.emerald];
        for (let r = 1; r <= 24; r++) {
          for (let c = 1; c < COLS - 1; c++) {
            const cx = c - COLS / 2;
            const cy = r - 12;
            const dist = Math.hypot(cx, cy);
            let fill = false;
            let isWall = false;
            if (lv === 4) { // Piramit Vadisi
              fill = Math.abs(cx) <= r * 0.85 && r <= 20;
            } else if (lv === 5) { // Elmas Çekirdek
              fill = Math.abs(cx) + Math.abs(cy) <= 13;
              isWall = Math.abs(cx) + Math.abs(cy) === 13 && r > 12 && Math.abs(cx) > 3;
            } else if (lv === 6) { // Şimşek Koridoru
              fill = ((r + c) % 5 !== 0) && r <= 22;
            } else if (lv === 7) { // Satranç Tahtası
              fill = ((Math.floor(r / 2) + Math.floor(c / 2)) % 2 === 0) && r <= 22;
            } else if (lv === 8) { // İkiz Kaleler
              fill = (c <= 14 || c >= 21) && r <= 22;
              isWall = r === 22 && ((c >= 4 && c <= 11) || (c >= 24 && c <= 31));
            } else if (lv === 9) { // Gökkuşağı Dalga
              const wave = Math.sin(c * 0.35) * 4 + 12;
              fill = Math.abs(r - wave) <= 6;
            } else if (lv === 10) { // Labirent Kapısı
              isWall = (r % 6 === 0 && c % 9 !== 4 && r >= 6 && r <= 20);
              fill = !isWall && r <= 22;
            } else if (lv === 11) { // Yıldız Patlaması
              const ang = Math.atan2(cy, cx);
              fill = dist <= 10 + Math.cos(ang * 5) * 4.5;
            } else if (lv === 12) { // Altın Sütunlar
              fill = (c % 5 !== 0) && r <= 23;
              isWall = (c % 10 === 5) && r === 23;
            } else if (lv === 13) { // Kalkan Duvarı
              fill = r <= 20 && (c >= 3 && c <= COLS - 4);
              isWall = r === 21 && (c < 13 || c > 22);
            } else if (lv === 14) { // Spiral Girdap
              const ang = Math.atan2(cy, cx);
              fill = dist <= 14 && Math.sin(dist * 0.9 - ang * 2) > -0.25;
            } else { // 15. Final Zirvesi
              fill = (r <= 22) && (Math.abs(cx) <= 15);
              isWall = (r === 12 || r === 22) && Math.abs(cx) >= 5 && Math.abs(cx) <= 13;
            }
            if (isWall) setCell(r, c, 'wall', COLORS.wall1);
            else if (fill) setCell(r, c, 'brick', palette[(r + c + lv) % palette.length]);
          }
        }
      }

      let count = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (g[r][c] && g[r][c].kind === 'brick') count++;
        }
      }
      grid = g;
      breakableRemaining = count;
    }

    function spawnInitialBall() {
      paddle.x = clampPaddle((W - paddle.w) / 2);
      const dir = Math.random() > 0.5 ? 1 : -1;
      const vx = dir * 1.65;
      const vy = -Math.sqrt(BALL_SPEED * BALL_SPEED - vx * vx);
      balls = [{
        x: paddle.x + paddle.w / 2,
        y: paddle.y - BALL_R - 4,
        vx,
        vy,
        r: BALL_R,
        wallBounces: 0,
        trail: [],
      }];
    }

    function exitPointerLockSafe() {
      try {
        if (document.pointerLockElement === canvas && typeof document.exitPointerLock === 'function') {
          document.exitPointerLock();
        }
      } catch (_e) {}
      pointerLocked = false;
    }

    function requestPointerLockSafe() {
      if (typeof canvas.requestPointerLock !== 'function') return;
      try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch (_e) {}
    }

    function payoutUnpaid() {
      const delta = earnedEp - paidEp;
      if (delta > 0 && typeof opts.onEarnPoints === 'function') {
        paidEp = earnedEp;
        try {
          opts.onEarnPoints(delta, score);
        } catch (_e) {}
      }
    }

    function syncOverlay() {
      if (!overlayEl || !pillEl) return;
      if (playing && !gameOver && !levelCleared && !wonAll) {
        overlayEl.style.display = 'none';
        canvas.style.cursor = 'none';
        return;
      }
      overlayEl.style.display = 'flex';
      canvas.style.cursor = 'pointer';
      if (wonAll) {
        pillEl.textContent = `Tüm Bölümler Tamamlandı! • Skor: ${score} • +${earnedEp} EP • Tekrar oynamak için tıkla`;
      } else if (levelCleared) {
        pillEl.textContent = `Bölüm ${level} Tamamlandı! • +${earnedEp} EP • Sonraki bölüm için tıkla`;
      } else if (gameOver) {
        pillEl.textContent = `Canların bitti! • Skor: ${score} • +${earnedEp} EP • Tekrar denemek için tıkla`;
      } else {
        pillEl.textContent = 'Başlamak için tıkla (Fare yalnızca barı sağa-sola yönetir • ESC ile duraklat)';
      }
    }

    function syncHud() {
      if (bricksEl) bricksEl.textContent = String(breakableRemaining);
      if (ballsEl) ballsEl.textContent = String(balls.length);
      if (epEl) epEl.textContent = String(earnedEp);
      if (livesEl) livesEl.textContent = lives > 0 ? '❤️'.repeat(Math.min(lives, 6)) : '💔';
      if (scoreEl) scoreEl.textContent = String(score);
      if (lvSelect && lvSelect.value !== String(level)) lvSelect.value = String(level);
      for (const btn of lvButtons) {
        const lvId = Number(btn.getAttribute('data-tb-lv'));
        const active = lvId === level;
        btn.style.background = active ? '#18181b' : '#ffffff';
        btn.style.color = active ? '#ffffff' : '#475569';
        btn.style.borderColor = active ? '#18181b' : '#e2e8f0';
      }
      hudDirty = false;
    }

    function pauseGame() {
      playing = false;
      stopLoop();
      exitPointerLockSafe();
      syncOverlay();
      render();
    }

    function loadLevel(lv, resetStats = false) {
      level = lv;
      if (resetStats) {
        score = 0;
        earnedEp = 0;
        paidEp = 0;
        brokenTotal = 0;
        lives = 3;
      }
      if (lives <= 0) lives = 3;
      combo = 0;
      particles = [];
      powerups = [];
      floats = [];
      wideUntil = 0;
      slowUntil = 0;
      paddle.w = basePaddleW;
      playing = false;
      gameOver = false;
      levelCleared = false;
      wonAll = false;
      stopLoop();
      exitPointerLockSafe();
      buildLevelGrid(lv);
      spawnInitialBall();
      syncHud();
      syncOverlay();
      render();
    }

    function resolveGridCollisions(b) {
      const minC = Math.max(0, Math.floor((b.x - b.r) / CELL));
      const maxC = Math.min(COLS - 1, Math.floor((b.x + b.r) / CELL));
      const minR = Math.max(0, Math.floor((b.y - b.r - GRID_Y) / CELL));
      const maxR = Math.min(ROWS - 1, Math.floor((b.y + b.r - GRID_Y) / CELL));

      let bestHit = null;
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const cell = grid[r][c];
          if (!cell) continue;
          const bx = c * CELL;
          const by = GRID_Y + r * CELL;
          const cx = Math.max(bx, Math.min(b.x, bx + BRICK_SIZE));
          const cy = Math.max(by, Math.min(b.y, by + BRICK_SIZE));
          const dx = b.x - cx;
          const dy = b.y - cy;
          const distSq = dx * dx + dy * dy;
          if (distSq <= b.r * b.r) {
            if (!bestHit || distSq < bestHit.distSq) {
              bestHit = { r, c, cell, bx, by, dx, dy, distSq };
            }
          }
        }
      }

      if (!bestHit) return;

      const { r, c, cell, bx, by, dx, dy, distSq } = bestHit;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const pen = b.r - dist;
        b.x += nx * pen;
        b.y += ny * pen;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
        }
      } else {
        const overlapLeft = b.x - bx;
        const overlapRight = bx + BRICK_SIZE - b.x;
        const overlapTop = b.y - by;
        const overlapBottom = by + BRICK_SIZE - b.y;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapLeft) {
          b.x = bx - b.r;
          b.vx = -Math.abs(b.vx);
        } else if (minOverlap === overlapRight) {
          b.x = bx + BRICK_SIZE + b.r;
          b.vx = Math.abs(b.vx);
        } else if (minOverlap === overlapTop) {
          b.y = by - b.r;
          b.vy = -Math.abs(b.vy);
        } else {
          b.y = by + BRICK_SIZE + b.r;
          b.vy = Math.abs(b.vy);
        }
      }

      const curSpd = Math.hypot(b.vx, b.vy) || BALL_SPEED;
      b.vx = (b.vx / curSpd) * BALL_SPEED;
      b.vy = (b.vy / curSpd) * BALL_SPEED;
      if (Math.abs(b.vy) < BALL_SPEED * 0.22) {
        const signY = b.vy >= 0 ? 1 : -1;
        const signX = b.vx >= 0 ? 1 : -1;
        b.vy = signY * BALL_SPEED * 0.26;
        b.vx = signX * Math.sqrt(BALL_SPEED * BALL_SPEED - b.vy * b.vy);
      }

      if (cell.kind === 'brick') {
        grid[r][c] = null;
        breakableRemaining--;
        brokenTotal++;
        combo++;
        score += 10 * Math.min(10, 1 + Math.floor(combo / 5));
        for (let i = 0; i < 5; i++) {
          particles.push({ x: bx + BRICK_SIZE / 2, y: by + BRICK_SIZE / 2, vx: (Math.random() - 0.5) * 3.2, vy: (Math.random() - 0.7) * 3, life: 28 + Math.random() * 14, color: cell.color });
        }
        if (particles.length > 260) particles.splice(0, particles.length - 260);
        if (powerups.length < 3 && Math.random() < 0.035) {
          const kinds = ['wide', 'wide', 'multi', 'multi', 'slow', 'slow', 'life'];
          powerups.push({ x: bx + BRICK_SIZE / 2, y: by + BRICK_SIZE / 2, kind: kinds[Math.floor(Math.random() * kinds.length)] });
        }
        if (combo > 0 && combo % 25 === 0) floats.push({ x: bx, y: by, text: `KOMBO x${combo}!`, life: 60, color: '#fde047' });
        b.wallBounces = 0;
        if (brokenTotal % 30 === 0) {
          earnedEp = Math.min(200, earnedEp + 1);
        }
        if (brokenTotal % MULTIBALL_INTERVAL === 0 && balls.length < MAX_BALLS) {
          const ang = (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.55);
          balls.push({
            x: bx + BRICK_SIZE / 2,
            y: by + BRICK_SIZE / 2,
            vx: Math.sin(ang) * BALL_SPEED,
            vy: Math.cos(ang) * BALL_SPEED,
            r: BALL_R,
            wallBounces: 0,
            trail: [],
          });
        }
        hudDirty = true;
      } else {
        b.wallBounces = (b.wallBounces || 0) + 1;
        if (b.wallBounces > 14) {
          const jitter = (Math.random() - 0.5) * 0.6;
          const ang = Math.atan2(b.vy, b.vx) + jitter;
          b.vx = Math.cos(ang) * BALL_SPEED;
          b.vy = Math.sin(ang) * BALL_SPEED;
          b.wallBounces = 0;
        }
      }
    }

    function applyPower(kind) {
      const P = POWER[kind];
      if (!P) return;
      if (kind === 'wide') {
        const cx = paddle.x + paddle.w / 2;
        paddle.w = Math.round(basePaddleW * 1.6);
        paddle.x = clampPaddle(cx - paddle.w / 2);
        wideUntil = performance.now() + 12000;
      } else if (kind === 'slow') {
        slowUntil = performance.now() + 10000;
      } else if (kind === 'life') {
        lives = Math.min(6, lives + 1);
      } else if (kind === 'multi') {
        const add = [];
        for (const b of balls) {
          if (balls.length + add.length >= MAX_BALLS) break;
          for (const da of [-0.35, 0.35]) {
            if (balls.length + add.length >= MAX_BALLS) break;
            const ang = Math.atan2(b.vy, b.vx) + da;
            add.push({ x: b.x, y: b.y, vx: Math.cos(ang) * BALL_SPEED, vy: Math.sin(ang) * BALL_SPEED, r: BALL_R, wallBounces: 0, trail: [] });
          }
        }
        balls.push(...add);
      }
      score += 50;
      floats.push({ x: paddle.x + paddle.w / 2 - 40, y: paddle.y - 30, text: P.text, life: 70, color: P.color });
      hudDirty = true;
    }

    function stepPhysics(dtScale) {
      if (keys.left) paddle.x = clampPaddle(paddle.x - 6.2 * dtScale);
      if (keys.right) paddle.x = clampPaddle(paddle.x + 6.2 * dtScale);

      const nowMs = performance.now();
      if (wideUntil && nowMs > wideUntil) { wideUntil = 0; const cx = paddle.x + paddle.w / 2; paddle.w = basePaddleW; paddle.x = clampPaddle(cx - paddle.w / 2); }
      if (slowUntil && nowMs > slowUntil) slowUntil = 0;
      const ballTime = slowUntil ? 0.68 : 1;
      const subDt = dtScale / SUBSTEPS;
      for (const b of balls) {
        b.trail = b.trail || [];
        b.trail.push(b.x, b.y);
        if (b.trail.length > 12) b.trail.splice(0, 2);
      }
      for (let s = 0; s < SUBSTEPS; s++) {
        for (let bi = balls.length - 1; bi >= 0; bi--) {
          const b = balls[bi];
          b.x += b.vx * subDt * ballTime;
          b.y += b.vy * subDt * ballTime;

          if (b.x - b.r < 0) {
            b.x = b.r;
            b.vx = Math.abs(b.vx);
          } else if (b.x + b.r > W) {
            b.x = W - b.r;
            b.vx = -Math.abs(b.vx);
          }

          if (b.y - b.r < CEILING_Y) {
            b.y = CEILING_Y + b.r;
            b.vy = Math.abs(b.vy);
          }

          if (
            b.vy > 0 &&
            b.y + b.r >= paddle.y &&
            b.y - b.r <= paddle.y + paddle.h &&
            b.x + b.r >= paddle.x &&
            b.x - b.r <= paddle.x + paddle.w
          ) {
            const rel = Math.max(-1, Math.min(1, (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)));
            const ang = rel * (Math.PI * 0.34);
            b.vx = Math.sin(ang) * BALL_SPEED;
            b.vy = -Math.abs(Math.cos(ang) * BALL_SPEED);
            b.y = paddle.y - b.r - 0.5;
            b.wallBounces = 0;
            combo = 0;
          }

          resolveGridCollisions(b);

          if (b.y - b.r > H + 6) {
            balls.splice(bi, 1);
            hudDirty = true;
          }
        }
      }

      // güçlendirmeler düşer
      for (let i = powerups.length - 1; i >= 0; i--) {
        const pu = powerups[i];
        pu.y += 2.1 * dtScale;
        if (pu.y + 7 >= paddle.y && pu.y - 7 <= paddle.y + paddle.h && pu.x >= paddle.x - 6 && pu.x <= paddle.x + paddle.w + 6) {
          applyPower(pu.kind);
          powerups.splice(i, 1);
        } else if (pu.y > H + 10) {
          powerups.splice(i, 1);
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dtScale; pt.y += pt.vy * dtScale; pt.vy += 0.14 * dtScale; pt.life -= dtScale;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        floats[i].y -= 0.6 * dtScale; floats[i].life -= dtScale;
        if (floats[i].life <= 0) floats.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - dtScale);

      if (balls.length === 0) {
        lives--;
        combo = 0;
        shake = 14;
        hudDirty = true;
        if (lives > 0) {
          floats.push({ x: W / 2 - 40, y: PADDLE_Y - 60, text: `Top kaçtı! ${lives} can kaldı`, life: 80, color: '#fda4af' });
          powerups = [];
          spawnInitialBall();
        } else {
          playing = false;
          gameOver = true;
          stopLoop();
          exitPointerLockSafe();
          payoutUnpaid();
          syncOverlay();
        }
      } else if (breakableRemaining <= 0) {
        earnedEp = Math.min(200, earnedEp + 20);
        playing = false;
        if (level < LEVELS.length) {
          levelCleared = true;
        } else {
          wonAll = true;
        }
        stopLoop();
        exitPointerLockSafe();
        payoutUnpaid();
        hudDirty = true;
        syncOverlay();
      }

      if (hudDirty) syncHud();
    }

    function shadeHex(hex, f) {
      const n = parseInt(String(hex).slice(1), 16);
      if (Number.isNaN(n)) return hex;
      const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
      return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
    }
    const shadeCache = {};
    function shades(color) {
      if (!shadeCache[color]) shadeCache[color] = [shadeHex(color, 0.35), shadeHex(color, -0.35)];
      return shadeCache[color];
    }
    function rrect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    function render() {
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 0.6, (Math.random() - 0.5) * shake * 0.6);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, COLORS.arena);
      bg.addColorStop(1, shadeHex(COLORS.arena, 0.12));
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, W + 20, H + 20);

      ctx.fillStyle = COLORS.ceiling;
      ctx.fillRect(1, 11, W - 2, 3);

      // Kabartmalı mikro tuğlalar
      for (let r = 0; r < ROWS; r++) {
        const y = GRID_Y + r * CELL;
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (!cell) continue;
          const x = c * CELL;
          const [lt, dk] = shades(cell.color);
          ctx.fillStyle = cell.color;
          ctx.fillRect(x, y, BRICK_SIZE, BRICK_SIZE);
          ctx.fillStyle = lt;
          ctx.fillRect(x, y, BRICK_SIZE, 2);
          ctx.fillRect(x, y, 2, BRICK_SIZE);
          ctx.fillStyle = dk;
          ctx.fillRect(x, y + BRICK_SIZE - 2, BRICK_SIZE, 2);
        }
      }

      // Parçacıklar
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / 30));
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      // Güçlendirme kapsülleri
      for (const pu of powerups) {
        const P = POWER[pu.kind];
        ctx.fillStyle = P.color;
        ctx.shadowColor = P.color; ctx.shadowBlur = 10;
        rrect(pu.x - 13, pu.y - 7, 26, 14, 7); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(P.label, pu.x, pu.y + 0.5);
      }

      // Raket (yuvarlatılmış, parlak)
      const pg = ctx.createLinearGradient(0, paddle.y, 0, paddle.y + paddle.h);
      pg.addColorStop(0, shadeHex(COLORS.paddle, 0.35));
      pg.addColorStop(1, shadeHex(COLORS.paddle, -0.15));
      ctx.fillStyle = pg;
      ctx.shadowColor = COLORS.paddle; ctx.shadowBlur = wideUntil ? 16 : 8;
      rrect(Math.round(paddle.x), paddle.y, paddle.w, paddle.h, 4.5); ctx.fill();
      ctx.shadowBlur = 0;

      // Toplar + iz
      for (const b of balls) {
        const tr = b.trail || [];
        for (let i = 0; i < tr.length; i += 2) {
          ctx.globalAlpha = (i / tr.length) * 0.35;
          ctx.fillStyle = slowUntil ? '#c4b5fd' : COLORS.ball;
          ctx.beginPath(); ctx.arc(tr[i], tr[i + 1], b.r * (0.5 + i / tr.length / 2), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = slowUntil ? '#c4b5fd' : COLORS.ball;
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Uçan yazılar + kombo
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      for (const f of floats) {
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 30));
        ctx.fillStyle = f.color;
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      if (combo >= 5 && playing) {
        ctx.fillStyle = 'rgba(253,224,71,.9)';
        ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(`Kombo x${Math.min(10, 1 + Math.floor(combo / 5))}`, W - 8, PADDLE_Y + 40);
      }
      ctx.restore();
    }

    function tick(now) {
      if (!alive || !playing) {
        rafId = 0;
        return;
      }
      if (!lastFrameTime) lastFrameTime = now;
      const dtMs = Math.min(32, Math.max(4, now - lastFrameTime));
      lastFrameTime = now;

      stepPhysics(dtMs / 16.6667);
      render();

      if (alive && playing) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }

    function startLoop() {
      if (rafId || !alive || !playing) return;
      lastFrameTime = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameTime = 0;
    }

    const onCanvasClick = () => {
      if (!alive) return;
      if (wonAll) {
        loadLevel(1, true);
      } else if (levelCleared) {
        loadLevel(level + 1, false);
      } else if (gameOver) {
        loadLevel(level, false);
      }
      if (!playing) {
        playing = true;
        canvas.style.cursor = 'none';
        syncOverlay();
        if (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) requestPointerLockSafe();
        startLoop();
      }
    };

    const onPointerLockChange = () => {
      if (!alive) return;
      const locked = document.pointerLockElement === canvas;
      if (locked) {
        pointerLocked = true;
        canvas.style.cursor = 'none';
      } else {
        const wasLocked = pointerLocked;
        pointerLocked = false;
        if (wasLocked && playing && !gameOver && !levelCleared && !wonAll) {
          pauseGame();
        }
      }
    };

    const onPointerLockError = () => {
      pointerLocked = false;
    };

    const onDocumentMouseMove = (ev) => {
      if (!alive || !playing) return;
      if (document.pointerLockElement === canvas) {
        paddle.x = clampPaddle(paddle.x + (ev.movementX || 0));
      } else {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0) {
          const mx = ((ev.clientX - rect.left) / rect.width) * W;
          paddle.x = clampPaddle(mx - paddle.w / 2);
        }
      }
    };

    const onKeyDown = (e) => {
      if (!alive) return;
      if (e.key === 'ArrowLeft') keys.left = true;
      if (e.key === 'ArrowRight') keys.right = true;
      if (e.key === 'Escape' && playing) {
        pauseGame();
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft') keys.left = false;
      if (e.key === 'ArrowRight') keys.right = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden && playing) {
        pauseGame();
      }
    };

    const onCanvasPointer = (ev) => {
      if (!alive || ev.pointerType === 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0) paddle.x = clampPaddle(((ev.clientX - rect.left) / rect.width) * W - paddle.w / 2);
      if (!playing) render();
    };
    canvas.addEventListener('pointermove', onCanvasPointer);
    canvas.addEventListener('pointerdown', onCanvasPointer);
    canvas.addEventListener('click', onCanvasClick);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    document.addEventListener('mousemove', onDocumentMouseMove);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const prevLvBtn = container.querySelector('#tb-prev-lv');
    const nextLvBtn = container.querySelector('#tb-next-lv');
    const themeSelect = container.querySelector('#tb-theme-select');
    const paddleSelect = container.querySelector('#tb-paddle-select');
    const ballSelect = container.querySelector('#tb-ball-select');

    const applyCustomization = () => {
      const th = THEMES[custom.theme] || THEMES.dark;
      const ps = PADDLE_STYLES[custom.paddle] || PADDLE_STYLES.coral;
      const bs = BALL_STYLES[custom.ball] || BALL_STYLES.white;
      COLORS.arena = th.arena;
      COLORS.ceiling = th.ceiling;
      COLORS.orange = th.orange;
      COLORS.blue = th.blue;
      COLORS.emerald = th.emerald;
      COLORS.wall1 = th.wall;
      COLORS.wall2 = th.wall;
      COLORS.wall3 = th.wall;
      COLORS.paddle = ps.color;
      COLORS.ball = bs.color;
      basePaddleW = Math.round(PADDLE_W * ps.widthMult);
      paddle.w = wideUntil ? Math.round(basePaddleW * 1.6) : basePaddleW;
      paddle.x = clampPaddle(paddle.x);
      try { localStorage.setItem('mikro_bricks_custom_v1', JSON.stringify(custom)); } catch (_e) {}
      if (!playing) {
        buildLevelGrid(level);
        render();
      }
    };

    themeSelect?.addEventListener('change', (e) => { custom.theme = e.target.value; applyCustomization(); });
    paddleSelect?.addEventListener('change', (e) => { custom.paddle = e.target.value; applyCustomization(); });
    ballSelect?.addEventListener('change', (e) => { custom.ball = e.target.value; applyCustomization(); });

    restartBtn.onclick = () => loadLevel(level, level === 1);
    lvSelect?.addEventListener('change', (e) => {
      const lvId = Number(e.target.value) || 1;
      loadLevel(lvId, false);
    });
    prevLvBtn?.addEventListener('click', () => {
      const next = level > 1 ? level - 1 : LEVELS.length;
      if (lvSelect) lvSelect.value = String(next);
      loadLevel(next, false);
    });
    nextLvBtn?.addEventListener('click', () => {
      const next = level < LEVELS.length ? level + 1 : 1;
      if (lvSelect) lvSelect.value = String(next);
      loadLevel(next, false);
    });

    basePaddleW = Math.round(PADDLE_W * (PADDLE_STYLES[custom.paddle]?.widthMult || 1));
    paddle.w = basePaddleW;
    loadLevel(1, true);

    return () => {
      alive = false;
      playing = false;
      stopLoop();
      exitPointerLockSafe();
      payoutUnpaid();
      canvas.style.cursor = '';
      canvas.removeEventListener('click', onCanvasClick);
      canvas.removeEventListener('pointermove', onCanvasPointer);
      canvas.removeEventListener('pointerdown', onCanvasPointer);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      document.removeEventListener('mousemove', onDocumentMouseMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  window.EnerjiGames = { mountEcoFarm, mountBrickBreaker };
})();
