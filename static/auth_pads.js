/* =========================================================================
 * Ortak giriş pedleri — ana ekran (hub.js) ve pano (app.js) birlikte kullanır.
 *   AuthPads.mountPin(host, { submitLabel, onSubmit })      -> cleanup()
 *   AuthPads.mountPattern(host, { submitLabel, onSubmit })  -> cleanup()
 *   AuthPads.mountPassword(host, { mode:'login'|'register'|'change', submitLabel, onSubmit }) -> cleanup()
 *       Klasik şifre alanı (varsayılan yöntem). 'change' modunda mevcut şifre de istenir ve
 *       onSubmit(yeni, mevcut) çağrılır.
 *   AuthPads.fail(host)  : yanlış giriş -> ped sallanır ve temizlenir
 * Desen sırrı "0-4-8-…" biçimindedir; düğüm numaraları 3x3 sıra düzenindedir
 * (eski tasarımla aynı topoloji, kayıtlı desenler çalışmaya devam eder).
 * ========================================================================= */
(function () {
  'use strict';

  const CSS = `
  /* --- Klasik şifre formu --- */
  .ap.ap-pw { align-items:stretch; gap:10px; padding:0; }
  .ap-field { display:flex; flex-direction:column; gap:6px; }
  .ap-field > span { font-size:12px; font-weight:700; color:#334155; }
  .ap-pw-wrap { position:relative; display:flex; align-items:center; }
  .ap-pw-input { width:100%; box-sizing:border-box; padding:12px 74px 12px 14px; border-radius:12px; border:1.5px solid #dbe2ea;
    background:#fff; font:600 14px/1.2 inherit; color:#0f172a; outline:none; transition:border-color .15s, box-shadow .15s; }
  .ap-pw-input::placeholder { color:#94a3b8; font-weight:500; }
  .ap-pw-input:focus { border-color:#4f46e5; box-shadow:0 0 0 4px rgba(79,70,229,.12); }
  .ap-pw-input.is-bad { border-color:#e11d48; }
  .ap-eye { position:absolute; right:6px; border:0; background:#f1f5f9; color:#334155; border-radius:8px; padding:6px 9px;
    font-size:11.5px; font-weight:700; cursor:pointer; }
  .ap-eye:hover { background:#e2e8f0; }
  .ap-meter { display:grid; grid-template-columns:repeat(4,1fr); gap:4px; margin-top:2px; }
  .ap-meter i { height:4px; border-radius:4px; background:#e2e8f0; transition:background-color .2s; }
  .ap-meter[data-s="1"] i:nth-child(-n+1) { background:#ef4444; }
  .ap-meter[data-s="2"] i:nth-child(-n+2) { background:#f59e0b; }
  .ap-meter[data-s="3"] i:nth-child(-n+3) { background:#22c55e; }
  .ap-meter[data-s="4"] i { background:#16a34a; }
  .ap-rules { display:flex; flex-wrap:wrap; gap:6px 12px; margin:0; padding:0; list-style:none; font-size:11.5px; color:#64748b; font-weight:600; }
  .ap-rules li::before { content:'○'; margin-right:4px; }
  .ap-rules li.ok { color:#15803d; }
  .ap-rules li.ok::before { content:'✓'; }
  .ap-caps { font-size:11.5px; font-weight:700; color:#b45309; }
  .ap.ap-pw .ap-submit { max-width:none; border-radius:12px; padding:13px 18px; font-size:14px; }
  .ap-note { display:flex; align-items:center; justify-content:center; gap:6px; font-size:11px; color:#64748b; font-weight:600; margin:2px 0 0; }

  .ap { display:flex; flex-direction:column; align-items:center; gap:14px; padding:4px 0 2px; }
  .ap-hint { font-size:12px; font-weight:700; color:#64748b; text-align:center; }
  .ap-hint b { color:#121622; }
  .ap.is-shake { animation: apShake .42s cubic-bezier(.36,.07,.19,.97); }
  @keyframes apShake { 20%,60%{transform:translateX(-7px)} 40%,80%{transform:translateX(7px)} }

  /* --- PIN: dört renkli enerji yuvası --- */
  .ap-slots { display:flex; gap:12px; }
  .ap-slot { width:46px; height:54px; border-radius:16px; background:#f1f5f9; border:2px dashed #cbd5e1;
    display:flex; align-items:center; justify-content:center; font-size:22px; transition:all .2s cubic-bezier(.34,1.56,.64,1); }
  .ap-slot.is-on { border:2px solid transparent; background:var(--c); transform:translateY(-3px);
    box-shadow:0 10px 20px -8px var(--c); }
  .ap-slot.is-on span { animation: apPop .3s cubic-bezier(.34,1.56,.64,1); }
  @keyframes apPop { from{transform:scale(.2) rotate(-30deg)} to{transform:scale(1) rotate(0)} }
  .ap-grid { display:grid; grid-template-columns:repeat(3,64px); gap:10px; }
  .ap-key { height:52px; border:0; border-radius:18px; background:#fff; cursor:pointer;
    font:800 19px/1 "Plus Jakarta Sans",system-ui,sans-serif; color:#121622;
    box-shadow:0 1px 0 #e2e8f0, 0 6px 14px -8px rgba(15,23,42,.25);
    transition:transform .12s ease, background-color .15s, color .15s; -webkit-tap-highlight-color:transparent; }
  .ap-key:hover { background:#f8fafc; }
  .ap-key:active, .ap-key.is-press { transform:scale(.9); background:var(--kc,#eef2ff); color:#fff; }
  .ap-key.is-util { background:transparent; box-shadow:none; color:#64748b; font-size:12px; font-weight:800; }
  .ap-key.is-util:hover { background:#f1f5f9; }
  .ap-key.is-util:active { color:#121622; background:#e2e8f0; }

  /* --- Desen: gece gökyüzü takımyıldızı --- */
  .ap-sky { position:relative; width:min(100%,264px); aspect-ratio:1; border-radius:28px; overflow:hidden;
    background:radial-gradient(120% 90% at 50% 0%, #312e81 0%, #1e1b4b 45%, #0b1026 100%);
    box-shadow:0 18px 36px -18px rgba(30,27,75,.7), inset 0 1px 0 rgba(255,255,255,.12); touch-action:none; cursor:crosshair; }
  .ap-sky canvas { position:absolute; inset:0; width:100%; height:100%; display:block; }
  .ap-sky-moon { position:absolute; right:16px; top:14px; width:22px; height:22px; border-radius:50%;
    box-shadow:-6px 3px 0 0 #fde68a; transform:rotate(-20deg); opacity:.9; pointer-events:none; }
  .ap-tw { position:absolute; width:2px; height:2px; border-radius:50%; background:#fff; pointer-events:none;
    animation: apTw 3s ease-in-out infinite; }
  @keyframes apTw { 0%,100%{opacity:.15} 50%{opacity:.9} }
  .ap-name { min-height:18px; font-size:12px; font-weight:800; color:#64748b; text-align:center; }
  .ap-name.is-ok { color:#4f46e5; }

  .ap-row { display:flex; align-items:center; justify-content:center; gap:8px; width:100%; }
  .ap-clear { border:0; background:#f1f5f9; color:#334155; border-radius:999px; padding:9px 14px; font-size:12px; font-weight:800; cursor:pointer; }
  .ap-clear:hover { background:#e2e8f0; }
  .ap-submit { flex:1; max-width:230px; border:0; border-radius:999px; padding:12px 18px; cursor:pointer;
    font-size:13.5px; font-weight:800; color:#fff; background:linear-gradient(90deg,#4f46e5,#7c3aed);
    box-shadow:0 12px 24px -12px rgba(79,70,229,.8); transition:opacity .15s, transform .15s, filter .15s; }
  .ap-submit:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.05); }
  .ap-submit:disabled { cursor:not-allowed; opacity:1; background:#e2e8f0; color:#94a3b8; box-shadow:none; }
  `;

  function injectCss() {
    if (document.getElementById('auth-pads-css')) return;
    const st = document.createElement('style');
    st.id = 'auth-pads-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Yanlış giriş geri bildirimi
  function fail(host) {
    const box = host && host.querySelector('.ap');
    if (!box) return;
    box.classList.remove('is-shake');
    void box.offsetWidth;
    box.classList.add('is-shake');
    host.dispatchEvent(new CustomEvent('ap:reset'));
  }

  // ---------------- KLASİK ŞİFRE ----------------
  function strength(pw) {
    let sc = 0;
    if (pw.length >= 8) sc++;
    if (/[a-zçğıöşü]/i.test(pw) && /\d/.test(pw)) sc++;
    if (/[A-ZÇĞİÖŞÜ]/.test(pw) && /[a-zçğıöşü]/.test(pw)) sc++;
    if (pw.length >= 12 || /[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]/.test(pw)) sc++;
    return pw ? Math.max(1, sc) : 0;
  }
  const STRENGTH_TXT = ['', 'Zayıf', 'Orta', 'İyi', 'Güçlü'];

  function mountPassword(host, { mode = 'login', submitLabel = 'Devam Et', onSubmit } = {}) {
    injectCss();
    const isNew = mode !== 'login';
    const field = (id, label, ac, ph) => `
      <label class="ap-field"><span>${label}</span>
        <div class="ap-pw-wrap">
          <input class="ap-pw-input" data-f="${id}" type="password" autocomplete="${ac}" placeholder="${ph}" maxlength="128" spellcheck="false">
          <button type="button" class="ap-eye" data-eye="${id}" aria-label="Şifreyi göster">Göster</button>
        </div>
      </label>`;
    host.innerHTML = `
      <form class="ap ap-pw" novalidate>
        ${mode === 'change' ? field('cur', 'Mevcut şifre', 'current-password', 'Mevcut şifren') : ''}
        ${field('pw', isNew ? (mode === 'change' ? 'Yeni şifre' : 'Şifre oluştur') : 'Şifre', isNew ? 'new-password' : 'current-password', isNew ? 'En az 8 karakter' : 'Şifreni gir')}
        ${isNew ? `
          <div class="ap-meter" data-s="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <ul class="ap-rules"><li data-r="len">En az 8 karakter</li><li data-r="mix">Harf ve rakam</li><li data-r="str">Güç: <b class="ap-str">—</b></li></ul>
          ${field('pw2', 'Şifreyi tekrarla', 'new-password', 'Aynı şifreyi tekrar yaz')}` : ''}
        <div class="ap-caps" hidden>⚠️ Caps Lock açık</div>
        <button type="submit" class="ap-submit" disabled>${escHtml(submitLabel)}</button>
        <p class="ap-note">🔒 Şifren sunucuda düz metin olarak saklanmaz; tek yönlü şifrelenir (PBKDF2).</p>
      </form>`;

    const form = host.querySelector('form');
    const get = (f) => host.querySelector(`[data-f="${f}"]`);
    const pw = get('pw'), pw2 = get('pw2'), cur = get('cur');
    const submit = host.querySelector('.ap-submit');
    const caps = host.querySelector('.ap-caps');

    const valid = () => {
      const v = pw.value;
      if (!isNew) return v.length > 0;
      const len = v.length >= 8, mix = /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v) && /\d/.test(v);
      const same = pw2 && pw2.value === v;
      return len && mix && same && (!cur || cur.value.length > 0);
    };
    const sync = () => {
      if (isNew) {
        const v = pw.value, sc = strength(v);
        host.querySelector('.ap-meter').dataset.s = String(sc);
        host.querySelector('.ap-str').textContent = STRENGTH_TXT[sc] || '—';
        host.querySelector('[data-r="len"]').classList.toggle('ok', v.length >= 8);
        host.querySelector('[data-r="mix"]').classList.toggle('ok', /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v) && /\d/.test(v));
        host.querySelector('[data-r="str"]').classList.toggle('ok', sc >= 3);
        pw2.classList.toggle('is-bad', pw2.value.length > 0 && pw2.value !== v);
      }
      submit.disabled = !valid();
    };
    host.querySelectorAll('.ap-pw-input').forEach((inp) => {
      inp.addEventListener('input', sync);
      inp.addEventListener('keyup', (ev) => { if (ev.getModifierState) caps.hidden = !ev.getModifierState('CapsLock'); });
    });
    host.querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => {
      const inp = get(b.dataset.eye);
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.textContent = show ? 'Gizle' : 'Göster';
      b.setAttribute('aria-label', show ? 'Şifreyi gizle' : 'Şifreyi göster');
      inp.focus();
    }));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!valid() || typeof onSubmit !== 'function') return;
      onSubmit(pw.value, cur ? cur.value : undefined);
    });
    const onReset = () => {
      pw.value = '';
      if (pw2) pw2.value = '';
      if (cur) cur.value = '';
      sync();
      (cur || pw).focus();
    };
    host.addEventListener('ap:reset', onReset);
    sync();
    return () => host.removeEventListener('ap:reset', onReset);
  }

  // ---------------- PIN ----------------
  const SLOT_STYLE = [
    { c: '#fbbf24', e: '⚡' },
    { c: '#38bdf8', e: '💧' },
    { c: '#4ade80', e: '🌱' },
    { c: '#fb7185', e: '☀️' },
  ];
  const KEY_COLORS = ['#6366f1', '#f59e0b', '#0ea5e9', '#22c55e', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#3b82f6', '#ef4444'];

  function mountPin(host, { submitLabel = 'Devam Et', onSubmit } = {}) {
    injectCss();
    let pin = '';
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'B'];
    host.innerHTML = `
      <div class="ap">
        <div class="ap-hint">4 haneli <b>PIN</b> kodunu gir</div>
        <div class="ap-slots" aria-label="PIN göstergesi">
          ${SLOT_STYLE.map((s, i) => `<div class="ap-slot" data-slot="${i}" style="--c:${s.c}"><span></span></div>`).join('')}
        </div>
        <div class="ap-grid">
          ${keys.map((k) => {
            if (k === 'C') return '<button type="button" class="ap-key is-util" data-k="C">Temizle</button>';
            if (k === 'B') return '<button type="button" class="ap-key is-util" data-k="B" aria-label="Sil">⌫</button>';
            return `<button type="button" class="ap-key" data-k="${k}" style="--kc:${KEY_COLORS[+k]}">${k}</button>`;
          }).join('')}
        </div>
        <div class="ap-row"><button type="button" class="ap-submit" disabled>${escHtml(submitLabel)}</button></div>
      </div>`;

    const submit = host.querySelector('.ap-submit');
    const sync = () => {
      host.querySelectorAll('[data-slot]').forEach((el, i) => {
        const on = i < pin.length;
        const was = el.classList.contains('is-on');
        el.classList.toggle('is-on', on);
        if (on && !was) el.querySelector('span').textContent = SLOT_STYLE[i].e;
        if (!on) el.querySelector('span').textContent = '';
      });
      submit.disabled = pin.length !== 4;
    };
    const push = (k) => {
      if (k === 'C') pin = '';
      else if (k === 'B') pin = pin.slice(0, -1);
      else if (/^\d$/.test(k) && pin.length < 4) pin += k;
      sync();
    };
    const flash = (k) => {
      const b = host.querySelector(`[data-k="${k}"]`);
      if (!b) return;
      b.classList.add('is-press');
      setTimeout(() => b.classList.remove('is-press'), 130);
    };
    const go = () => { if (pin.length === 4 && typeof onSubmit === 'function') onSubmit(pin); };

    host.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => push(b.dataset.k)));
    submit.addEventListener('click', go);
    const onReset = () => { pin = ''; sync(); };
    host.addEventListener('ap:reset', onReset);
    const onKey = (ev) => {
      if (!host.isConnected) return;
      if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
      if (/^\d$/.test(ev.key)) { push(ev.key); flash(ev.key); }
      else if (ev.key === 'Backspace') { push('B'); flash('B'); }
      else if (ev.key === 'Enter') go();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      host.removeEventListener('ap:reset', onReset);
    };
  }

  // ---------------- DESEN ----------------
  const NAMES_A = ['Parlak', 'Gizemli', 'Uçan', 'Neşeli', 'Kadim', 'Cesur', 'Sakin', 'Işıltılı', 'Yaramaz'];
  const NAMES_B = ['Tilki', 'Kartal', 'Balina', 'Kelebek', 'Ejderha', 'Baykuş', 'Yunus', 'Geyik', 'Anka'];

  function mountPattern(host, { submitLabel = 'Devam Et', onSubmit } = {}) {
    injectCss();
    const S = 264; // mantıksal boyut
    const NODES = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) NODES.push({ id: r * 3 + c, x: 52 + c * 80, y: 52 + r * 80 });
    // Sabit, rastgele görünümlü arka plan yıldızları
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const DUST = Array.from({ length: 46 }, () => ({ x: rnd() * S, y: rnd() * S, r: 0.4 + rnd() * 1.1, a: 0.25 + rnd() * 0.5 }));
    const TWINKLES = Array.from({ length: 7 }, () => ({ x: 6 + rnd() * 88, y: 6 + rnd() * 88, d: (rnd() * 3).toFixed(2) }));

    host.innerHTML = `
      <div class="ap">
        <div class="ap-hint">Yıldızları sürükleyerek birleştir, <b>kendi takımyıldızını</b> çiz (en az 4)</div>
        <div class="ap-sky">
          ${TWINKLES.map((t) => `<i class="ap-tw" style="left:${t.x}%;top:${t.y}%;animation-delay:${t.d}s"></i>`).join('')}
          <span class="ap-sky-moon"></span>
          <canvas aria-label="Takımyıldız desen kilidi"></canvas>
        </div>
        <div class="ap-name">Henüz yıldız seçilmedi</div>
        <div class="ap-row">
          <button type="button" class="ap-clear">↺ Yeniden</button>
          <button type="button" class="ap-submit" disabled>${escHtml(submitLabel)}</button>
        </div>
      </div>`;

    const sky = host.querySelector('.ap-sky');
    const canvas = host.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const nameEl = host.querySelector('.ap-name');
    const submit = host.querySelector('.ap-submit');
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = S * dpr;
    canvas.height = S * dpr;

    let seq = [];
    let dragging = false;
    let cur = null;

    const drawStar = (x, y, r, fill) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r : r * 0.45;
        ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S, S);
      for (const d of DUST) {
        ctx.globalAlpha = d.a;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // bağlantı çizgisi — altın ışık
      if (seq.length) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(253, 224, 71, .9)';
        ctx.shadowBlur = 14;
        const g = ctx.createLinearGradient(0, 0, S, S);
        g.addColorStop(0, '#fde68a');
        g.addColorStop(1, '#f9a8d4');
        ctx.strokeStyle = g;
        ctx.lineWidth = 4;
        ctx.beginPath();
        seq.forEach((id, i) => { const n = NODES[id]; if (i) ctx.lineTo(n.x, n.y); else ctx.moveTo(n.x, n.y); });
        if (dragging && cur) ctx.lineTo(cur.x, cur.y);
        ctx.stroke();
        ctx.restore();
      }

      for (const n of NODES) {
        const idx = seq.indexOf(n.id);
        const on = idx >= 0;
        // hale
        const halo = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, on ? 30 : 20);
        halo.addColorStop(0, on ? 'rgba(253,230,138,.55)' : 'rgba(165,180,252,.28)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(n.x, n.y, on ? 30 : 20, 0, Math.PI * 2);
        ctx.fill();
        if (on) {
          ctx.save();
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 16;
          drawStar(n.x, n.y, 15, '#fef08a');
          ctx.restore();
          ctx.fillStyle = '#713f12';
          ctx.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), n.x, n.y + 1);
        } else {
          drawStar(n.x, n.y, 8.5, 'rgba(224,231,255,.92)');
        }
      }
    };

    const sync = () => {
      submit.disabled = seq.length < 4;
      if (!seq.length) {
        nameEl.textContent = 'Henüz yıldız seçilmedi';
        nameEl.classList.remove('is-ok');
      } else if (seq.length < 4) {
        nameEl.textContent = `${seq.length} yıldız • ${4 - seq.length} tane daha`;
        nameEl.classList.remove('is-ok');
      } else {
        const h = seq.reduce((a, v, i) => a + (v + 1) * (i + 3), 0);
        nameEl.textContent = `✨ ${NAMES_A[h % 9]} ${NAMES_B[(h * 7 + seq.length) % 9]} takımyıldızı (${seq.length} yıldız)`;
        nameEl.classList.add('is-ok');
      }
      draw();
    };

    const pos = (ev) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / r.width) * S, y: ((ev.clientY - r.top) / r.height) * S };
    };
    const hit = (p) => {
      for (const n of NODES) if (Math.hypot(p.x - n.x, p.y - n.y) <= 27) return n.id;
      return -1;
    };
    const take = (p) => {
      const h = hit(p);
      if (h >= 0 && !seq.includes(h)) { seq.push(h); if (navigator.vibrate) navigator.vibrate(8); sync(); return true; }
      return false;
    };

    const onDown = (ev) => {
      ev.preventDefault();
      dragging = true;
      cur = pos(ev);
      if (!take(cur)) draw();
    };
    const onMove = (ev) => {
      if (!dragging) return;
      cur = pos(ev);
      if (!take(cur)) draw();
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      cur = null;
      draw();
    };
    sky.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    host.querySelector('.ap-clear').addEventListener('click', () => { seq = []; sync(); });
    submit.addEventListener('click', () => {
      if (seq.length >= 4 && typeof onSubmit === 'function') onSubmit(seq.join('-'));
    });
    const onReset = () => { seq = []; sync(); };
    host.addEventListener('ap:reset', onReset);

    sync();
    return () => {
      sky.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      host.removeEventListener('ap:reset', onReset);
    };
  }

  window.AuthPads = { mountPassword, mountPin, mountPattern, fail };
})();
