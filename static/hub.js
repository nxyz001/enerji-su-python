(() => {
  'use strict';

  const TOKEN_KEY = 'enerji_session_token_v1';
  const GUEST_KEY = 'enerji_guest_id_v1';

  let state = null;
  let loginMode = 'password';
  let regMode = 'password';
  let loginPadCleanup = null;
  let regPadCleanup = null;
  let activeGameUnmount = null;
  let lookupTimer = null;
  let toastTimer = null;

  function getSessionToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setSessionToken(tok, rememberMe = true) {
    try {
      if (!tok) {
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
      } else if (rememberMe) {
        localStorage.setItem(TOKEN_KEY, tok);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, tok);
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_e) {}
  }

  function getGuestId() {
    try {
      return sessionStorage.getItem(GUEST_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setGuestId(gid) {
    try {
      if (!gid) sessionStorage.removeItem(GUEST_KEY);
      else sessionStorage.setItem(GUEST_KEY, gid);
    } catch (_e) {}
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    const gid = getGuestId();
    const tok = getSessionToken();
    if (gid) headers['X-Guest-Id'] = gid;
    else if (tok) headers['X-Session-Token'] = tok;
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || 'İşlem tamamlanamadı.');
    }
    return data;
  }

  function showToast(msg) {
    const el = document.getElementById('hub-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 3400);
  }

  function setHidden(el, hide) {
    if (!el) return;
    el.classList.toggle('hidden', Boolean(hide));
  }

  // ==================== Şifre formu (ortak: static/auth_pads.js) ====================
  // Varsayılan: klasik şifre. Yalnızca eski "desen" hesapları için desen pedi açılır.

  // ==================== Pad Bağlama (Login & Kayıt) ====================
  function renderLoginPad() {
    if (typeof loginPadCleanup === 'function') {
      loginPadCleanup();
      loginPadCleanup = null;
    }
    const host = document.getElementById('login-pad-host');
    if (!host) return;

    const submitHandler = async (secret) => {
      const errEl = document.getElementById('login-error');
      setHidden(errEl, true);
      const identifier = (document.getElementById('login-identifier')?.value || '').trim();
      const rememberMe = Boolean(document.getElementById('login-remember')?.checked);
      if (!identifier) {
        errEl.textContent = 'Lütfen Gmail veya telefon numaranızı girin.';
        setHidden(errEl, false);
        return;
      }
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, secret, remember_me: rememberMe }),
        });
        setGuestId('');
        setSessionToken(res.token, rememberMe);
        await refreshState();
        showToast(`👋 Hoş geldin, ${res.user?.display_name || 'Kullanıcı'}!`);
      } catch (err) {
        errEl.textContent = err.message;
        setHidden(errEl, false);
        window.AuthPads.fail(document.getElementById('login-pad-host'));
      }
    };

    loginPadCleanup = loginMode === 'pattern'
      ? window.AuthPads.mountPattern(host, { submitLabel: 'Giriş Yap', onSubmit: submitHandler })
      : window.AuthPads.mountPassword(host, { mode: 'login', submitLabel: 'Giriş Yap', onSubmit: submitHandler });
  }

  function renderRegPad() {
    if (typeof regPadCleanup === 'function') {
      regPadCleanup();
      regPadCleanup = null;
    }
    const host = document.getElementById('reg-pad-host');
    if (!host) return;

    const submitHandler = async (secret) => {
      const errEl = document.getElementById('reg-error');
      setHidden(errEl, true);
      const contact = (document.getElementById('reg-contact')?.value || '').trim();
      const firstName = (document.getElementById('reg-name')?.value || '').trim();
      const rememberMe = Boolean(document.getElementById('reg-remember')?.checked);

      if (!contact) {
        errEl.textContent = 'Lütfen geçerli bir e-posta veya en az 10 haneli telefon numarası girin.';
        setHidden(errEl, false);
        return;
      }

      const payload = {
        contact,
        first_name: firstName,
        last_name: '',
        auth_type: 'password',
        secret,
        remember_me: rememberMe,
      };
      if (contact.includes('@')) payload.email = contact;
      else payload.phone = contact;

      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        setGuestId('');
        setSessionToken(res.token, rememberMe);
        setHidden(document.getElementById('reg-body'), true);
        document.getElementById('toggle-reg-btn')?.setAttribute('aria-expanded', 'false');
        await refreshState();
        showToast('✨ Hesabın oluşturuldu ve oturumun açıldı!');
      } catch (err) {
        errEl.textContent = err.message;
        setHidden(errEl, false);
      }
    };

    regPadCleanup = window.AuthPads.mountPassword(host, { mode: 'register', submitLabel: 'Hesabımı Oluştur', onSubmit: submitHandler });
  }

  // ==================== Durum Güncelleme & Render ====================
  function renderStateUI() {
    const user = state?.current_user || null;
    const isGuest = Boolean(getGuestId() || state?.is_guest_session);
    const wallet = state?.wallet || { points: 0, credits: [] };
    const ep = Number(wallet.points || 0);

    const epText = `⚡ ${ep} EP`;
    document.getElementById('hub-top-ep').textContent = epText;
    document.getElementById('logged-ep-badge').textContent = epText;
    document.getElementById('overlay-ep-pill').textContent = epText;

    // Bubble 1: Giriş Yap / Hesabım
    const authTitle = document.getElementById('auth-bubble-title');
    const authSub = document.getElementById('auth-bubble-sub');
    const authBadge = document.getElementById('auth-bubble-badge');
    const loginBody = document.getElementById('auth-login-body');
    const loggedBody = document.getElementById('auth-logged-body');

    if (user) {
      authTitle.textContent = `👋 Hoş geldin, ${user.display_name}`;
      authSub.textContent = user.email || user.phone || 'Kayıtlı hesabın aktif • Panoya geç';
      authBadge.textContent = `${ep} EP`;
      authBadge.className = 'soft-chip soft-chip-mint';
      document.getElementById('welcome-user-name').textContent = `👋 Hoş geldin, ${user.display_name}`;
      document.getElementById('welcome-user-contact').textContent = [user.email, user.phone].filter(Boolean).join(' • ') || 'Kalıcı hesap';
      setHidden(loginBody, true);
      setHidden(loggedBody, false);
    } else {
      authTitle.textContent = 'Giriş Yap';
      authSub.textContent = 'E-posta veya telefon ve şifrenle giriş yap';
      authBadge.textContent = 'Aç';
      authBadge.className = 'soft-chip';
      setHidden(loginBody, false);
      setHidden(loggedBody, true);
    }

    // Bubble 3: Misafir
    const guestChip = document.getElementById('guest-chip');
    if (guestChip) {
      guestChip.textContent = isGuest ? 'Panoya Geç →' : 'Anında';
      guestChip.className = isGuest ? 'soft-chip soft-chip-blue' : 'soft-chip';
    }

    // Bubble 5: Aktif Üyelik Kredileri
    const todayIso = new Date().toISOString().slice(0, 10);
    const activeCredits = (wallet.credits || []).filter((c) => c && (c.expires_at || '') >= todayIso);
    const creditsBox = document.getElementById('active-credits-box');
    const memChip = document.getElementById('membership-active-chip');
    if (activeCredits.length > 0) {
      const latest = activeCredits[0];
      creditsBox.textContent = `👑 Aktif Paket: ${latest.label} (${latest.expires_at} tarihine kadar)`;
      setHidden(creditsBox, false);
      memChip.textContent = 'Aktif';
      memChip.className = 'soft-chip soft-chip-mint';
    } else {
      setHidden(creditsBox, true);
      memChip.textContent = 'Planlar';
      memChip.className = 'soft-chip';
    }

    renderHomePulse();

    syncGardenMini();
  }

  // ==================== "Evin Bu Ayı" özet kartı ====================
  const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const monthLabel = (mk, short) => {
    const [y, m] = String(mk || '').split('-').map(Number);
    if (!y || !m) return mk || '';
    const name = TR_MONTHS[m - 1];
    return short ? name.slice(0, 3) : `${name} ${y}`;
  };
  const fmtMoney = (v, cur) => {
    try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur || 'TRY', maximumFractionDigits: 2 }).format(v); }
    catch (_e) { return `${Number(v).toFixed(2)} ${cur || ''}`; }
  };
  const fmtNum = (v) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(v);
  const billPart = (actual, est) => {
    const a = Number(actual);
    if (actual !== '' && actual != null && Number.isFinite(a) && a > 0) return { v: a, real: true, cur: est && est.currency };
    if (est && est.status === 'ok' && Number.isFinite(Number(est.total))) return { v: Number(est.total), real: false, cur: est.currency };
    return null;
  };

  function renderHomePulse() {
    const card = document.getElementById('home-pulse');
    if (!card) return;
    const $ = (id) => document.getElementById(id);
    const recs = (state && state.enriched_records) || [];
    const r = recs[0];
    if (!r) {
      $('pulse-month').textContent = 'Henüz veri yok';
      $('pulse-total').textContent = '—';
      $('pulse-due').textContent = '';
      $('pulse-paid').textContent = '';
      $('pulse-spark').innerHTML = '';
      $('pulse-tip').textContent = '📝 İlk sayaç okumanı gir, faturanı burada anında gör.';
      return;
    }
    $('pulse-month').textContent = monthLabel(r.month_key);

    // toplam fatura
    const e = billPart(r.actual_elec_bill, r.elec_estimate);
    const w = billPart(r.actual_water_bill, r.water_estimate);
    const parts = [e, w].filter(Boolean);
    const cur = parts[0] && parts[0].cur;
    const sameCur = parts.every((p) => p.cur === cur);
    $('pulse-total').textContent = parts.length && sameCur ? fmtMoney(parts.reduce((t, p) => t + p.v, 0), cur) : '—';

    // ödeme durumu
    const paid = (state.bill_payments || []).find((p) => p.month_key === r.month_key && p.status === 'Ödendi');
    const paidEl = $('pulse-paid');
    if (paid) { paidEl.textContent = '✓ Ödendi'; paidEl.className = 'pulse-chip is-ok'; }
    else { paidEl.textContent = '💳 Ödenmedi'; paidEl.className = 'pulse-chip is-warn'; }

    // son ödeme günü
    const dueStr = [r.elec_due_date, r.water_due_date].filter(Boolean).sort()[0];
    const dueEl = $('pulse-due');
    if (dueStr && !paid) {
      const days = Math.ceil((new Date(dueStr + 'T23:59:59') - new Date()) / 86400000);
      dueEl.textContent = days < 0 ? `⚠️ ${-days} gün gecikti` : days === 0 ? '⏰ Son gün bugün' : `⏰ ${days} gün kaldı`;
      dueEl.className = `pulse-chip ${days <= 3 ? 'is-bad' : ''}`;
    } else { dueEl.textContent = ''; dueEl.className = 'pulse-chip'; }

    // ölçüm satırları
    const mom = (r.comparisons && r.comparisons.mom) || {};
    const meter = (key, val, unit, cmp, goal) => {
      $(`pulse-${key}-val`).textContent = val != null ? `${fmtNum(val)} ${unit}` : '—';
      const d = $(`pulse-${key}-mom`);
      if (cmp && cmp.available && cmp.percent != null) {
        const up = cmp.percent > 0;
        d.textContent = `${up ? '▲' : cmp.percent < 0 ? '▼' : '•'} %${fmtNum(Math.abs(cmp.percent))}`;
        d.className = `pulse-delta ${up ? 'is-up' : 'is-down'}`;
        d.title = 'Geçen aya göre';
      } else { d.textContent = ''; }
      const bar = $(`pulse-${key}-bar`), g = $(`pulse-${key}-goal`);
      if (goal && goal.has_goal) {
        const pct = Math.max(0, Math.min(100, goal.percent));
        bar.style.width = pct + '%';
        bar.parentElement.classList.toggle('is-over', !!goal.exceeded || goal.percent >= 100);
        g.textContent = goal.exceeded ? `Hedef aşıldı (%${fmtNum(goal.percent)})` : `Hedefin %${fmtNum(goal.percent)}'i • ${fmtNum(goal.remaining)} ${unit} pay`;
      } else { bar.style.width = '0%'; g.textContent = 'Hedef belirlenmedi'; }
    };
    meter('e', r.elec_kwh, 'kWh', mom.elec_consumption, r.elec_goal);
    meter('w', r.water_m3, 'm³', mom.water_consumption, r.water_goal);

    // son 6 ay mini grafik (elektrik)
    const hist = recs.slice(0, 6).reverse();
    const maxK = Math.max(1, ...hist.map((x) => Number(x.elec_kwh) || 0));
    $('pulse-spark').innerHTML = hist.map((x) => {
      const h = Math.round(((Number(x.elec_kwh) || 0) / maxK) * 100);
      return `<div class="pulse-col ${x.month_key === r.month_key ? 'is-cur' : ''}" title="${monthLabel(x.month_key)}: ${fmtNum(x.elec_kwh || 0)} kWh"><i style="height:${Math.max(6, h)}%"></i><span>${monthLabel(x.month_key, true)}</span></div>`;
    }).join('');

    // akıllı ipucu
    let tip;
    const eg = r.elec_goal, wg = r.water_goal;
    if (eg && eg.exceeded) tip = `🔌 Elektrik hedefini aştın. Bekleme modundaki cihazları prizden çekmek ayda ~%5–10 kazandırır.`;
    else if (wg && wg.exceeded) tip = `🚿 Su hedefini aştın. Duş süresini 2 dk kısaltmak ayda ~1 m³ tasarruf sağlar.`;
    else if (eg && eg.has_goal && eg.percent >= 90) tip = `⚡ Elektrik hedefine çok yakınsın — bu ay sadece ${fmtNum(eg.remaining)} kWh payın kaldı.`;
    else if (mom.water_consumption && mom.water_consumption.percent > 10) tip = `💧 Su kullanımın geçen aya göre %${fmtNum(mom.water_consumption.percent)} arttı. Kaçak kontrolü yapmaya değer.`;
    else if (mom.elec_consumption && mom.elec_consumption.percent < 0) tip = `🌱 Harika! Elektriği geçen aya göre %${fmtNum(-mom.elec_consumption.percent)} azalttın.`;
    else tip = '✅ Bu ay hedeflerinin içindesin. Ayrıntılar için panoya dokun.';
    $('pulse-tip').textContent = tip;
  }

  async function refreshState() {
    try {
      state = await apiFetch('/api/state');
      // Yayın modu: hesabı/misafir oturumu olmayan ziyaretçi otomatik misafir olur.
      if (state?.public_mode && !state.current_user && !getGuestId()) {
        setSessionToken('');
        const rand = (window.crypto && typeof window.crypto.randomUUID === 'function')
          ? window.crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);
        setGuestId(`guest-${rand}`);
        state = await apiFetch('/api/state');
      }
      renderStateUI();
    } catch (err) {
      showToast(err.message);
    }
  }

  // ==================== Oyun Overlay & Temiz Kapatma (0% CPU) ====================
  function closeActiveGame() {
    if (typeof activeGameUnmount === 'function') {
      try {
        activeGameUnmount();
      } catch (_e) {}
      activeGameUnmount = null;
    }
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch (_e) {}
    }
    const host = document.getElementById('hub-game-host');
    if (host) host.innerHTML = '';
    setHidden(document.getElementById('game-overlay'), true);
    document.body.style.overflow = '';
  }

  async function handleEarnPoints(game, pts, score, label) {
    try {
      const res = await apiFetch('/api/wallet/earn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game, points: pts, score }),
      });
      if (res.wallet && state) {
        state.wallet = res.wallet;
        renderStateUI();
      }
      if (label) showToast(`${label}: +${pts} EP cüzdanına eklendi!`);
      return res.wallet || null;
    } catch (err) {
      showToast(err.message);
      return null;
    }
  }

  // Yeşil Vadi mini önizleme (giriş sayfası sağ galeri)
  let gardenMini = null;
  function syncGardenMini() {
    if (!window.EcoArcade) return;
    const w = state?.wallet || {};
    const life = Number(w.lifetime_earned != null ? w.lifetime_earned : w.points) || 0;
    const host = document.getElementById('hub-garden-mini');
    if (host && !gardenMini) gardenMini = window.EcoArcade.mountGardenMini(host, life);
    else if (gardenMini) gardenMini.update(life);
    const gi = window.EcoArcade.gardenInfo(life);
    const chip = document.getElementById('games-tree-chip');
    if (chip) chip.textContent = `🌳 ${gi.total} ağaç`;
    const cap = document.getElementById('hub-garden-caption');
    if (cap) cap.textContent = gi.total ? `${gi.total} ağaç • sonrakine ${gi.toNext} EP` : `İlk ağaca ${gi.toNext} EP`;
  }

  function classicGamesForArcade() {
    if (!window.EnerjiGames) return [];
    return [
      {
        id: 'eco_farm',
        title: 'Güneşli Vadi Çiftliği',
        emoji: '🌻',
        launch: (host) => window.EnerjiGames.mountEcoFarm(host, {
          initialState: state?.farm_state || null,
          isGuest: Boolean(getGuestId() || state?.is_guest_session),
          getEpBalance: () => state?.wallet?.points ?? 0,
          onSaveFarm: handleSaveFarm,
          onEarnPoints: (pts, score, reason) => {
            handleEarnPoints('eco_farm', pts, score, reason ? `🌻 Çiftlik (${reason})` : '🌻 Çiftlik');
          },
        }),
      },
      {
        id: 'brick_breaker',
        title: 'Mikro Bricks',
        emoji: '🧱',
        launch: (host) => window.EnerjiGames.mountBrickBreaker(host, {
          highScore: state?.wallet?.high_scores?.brick_breaker || 0,
          onEarnPoints: (pts, score) => {
            handleEarnPoints('brick_breaker', pts, score, '🧱 Mikro Bricks');
          },
        }),
      },
    ];
  }

  async function handleSaveFarm(farmObj) {
    if (state) state.farm_state = farmObj;
    try {
      await apiFetch('/api/farm/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ farm_state: farmObj }),
      });
    } catch (_e) {}
  }

  function launchGame(kind) {
    if (kind === 'arcade' ? !window.EcoArcade : !window.EnerjiGames) {
      showToast('Oyun motoru yüklenemedi.');
      return;
    }
    closeHubModal();
    closeActiveGame();
    const overlay = document.getElementById('game-overlay');
    const card = document.getElementById('game-overlay-card');
    const titleEl = document.getElementById('game-overlay-title');
    const badgeEl = document.getElementById('game-overlay-badge');
    const host = document.getElementById('hub-game-host');
    if (!overlay || !host) return;

    setHidden(overlay, false);
    document.body.style.overflow = 'hidden';

    if (kind === 'arcade') {
      card.classList.remove('is-compact');
      titleEl.textContent = '🌳 Yeşil Vadi & Oyunlar';
      badgeEl.textContent = 'Oyna • Ağaç Dik';
      badgeEl.className = 'soft-chip soft-chip-mint';
      activeGameUnmount = window.EcoArcade.mountArcade(host, {
        getWallet: () => state?.wallet || {},
        earn: (game, pts, score) => handleEarnPoints(game, pts, score, ''),
        classicGames: classicGamesForArcade(),
      });
    } else if (kind === 'farm') {
      card.classList.remove('is-compact');
      titleEl.textContent = '🌻 Güneşli Vadi Çiftliği';
      badgeEl.textContent = 'İzometrik Çiftlik';
      badgeEl.className = 'soft-chip soft-chip-mint';
      activeGameUnmount = window.EnerjiGames.mountEcoFarm(host, {
        initialState: state?.farm_state || null,
        isGuest: Boolean(getGuestId() || state?.is_guest_session),
        getEpBalance: () => state?.wallet?.points ?? 0,
        onSaveFarm: handleSaveFarm,
        onEarnPoints: (pts, score, reason) => {
          handleEarnPoints('eco_farm', pts, score, reason ? `🌻 Çiftlik (${reason})` : '🌻 Çiftlik');
        },
      });
    } else {
      card.classList.add('is-compact');
      titleEl.textContent = '🧱 Mikro Bricks';
      badgeEl.textContent = '9:16 Arcade';
      badgeEl.className = 'soft-chip soft-chip-blue';
      activeGameUnmount = window.EnerjiGames.mountBrickBreaker(host, {
        highScore: state?.wallet?.high_scores?.brick_breaker || 0,
        onEarnPoints: (pts, score) => {
          handleEarnPoints('brick_breaker', pts, score, '🧱 Mikro Bricks');
        },
      });
    }
  }

  function openHubModal(pane) {
    const modal = document.getElementById('hub-modal');
    const titleEl = document.getElementById('hub-modal-title');
    const chipEl = document.getElementById('hub-modal-chip');
    if (!modal) return;
    document.querySelectorAll('.hub-modal-pane').forEach((p) => p.classList.add('hidden'));

    const meta = {
      login: {
        paneId: 'modal-pane-login',
        title: state?.current_user ? 'Hesabım' : 'Giriş Yap',
        chip: 'Hesap',
        chipClass: 'soft-chip soft-chip-blue',
      },
      register: {
        paneId: 'modal-pane-register',
        title: 'Kayıt Ol',
        chip: '3 Adım',
        chipClass: 'soft-chip soft-chip-mint',
      },
      memberships: {
        paneId: 'modal-pane-memberships',
        title: 'Ücretli Üyelikler',
        chip: 'Plus & Pro',
        chipClass: 'soft-chip soft-chip-lavender',
      },
      games: {
        paneId: 'modal-pane-games',
        title: 'Oyunlarımız',
        chip: 'EP Kazan',
        chipClass: 'soft-chip soft-chip-mint',
      },
    }[pane];
    if (!meta) return;

    if (titleEl) titleEl.textContent = meta.title;
    if (chipEl) {
      chipEl.textContent = meta.chip;
      chipEl.className = meta.chipClass;
    }
    setHidden(document.getElementById(meta.paneId), false);
    document.querySelectorAll('[data-auth-only]').forEach((el) => setHidden(el, pane !== 'login' && pane !== 'register'));
    setHidden(modal, false);
    document.body.style.overflow = 'hidden';

    if (pane === 'login' && !state?.current_user) {
      renderLoginPad();
    } else if (pane === 'register') {
      renderRegPad();
    }
  }

  function closeHubModal() {
    const modal = document.getElementById('hub-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    setHidden(modal, true);
    if (typeof loginPadCleanup === 'function') {
      loginPadCleanup();
      loginPadCleanup = null;
    }
    if (typeof regPadCleanup === 'function') {
      regPadCleanup();
      regPadCleanup = null;
    }
    if (document.getElementById('game-overlay')?.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
  }

  // ==================== Etkileşimleri Bağla ====================
  function bindEvents() {
    // Modal kapatma
    document.getElementById('hub-modal-close')?.addEventListener('click', closeHubModal);
    document.getElementById('hub-modal')?.addEventListener('click', (ev) => {
      if (ev.target && ev.target.id === 'hub-modal') closeHubModal();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (!document.getElementById('hub-modal')?.classList.contains('hidden')) {
          closeHubModal();
        }
      }
    });

    // Sekme değişiminde veya pencere gizlendiğinde arka plan oyun döngüsünü durdur (0% CPU)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && activeGameUnmount) {
        closeActiveGame();
      }
    });
    window.addEventListener('beforeunload', () => {
      closeActiveGame();
    });

    // 1. Giriş Yap Modalı
    document.getElementById('toggle-auth-btn')?.addEventListener('click', () => {
      openHubModal('login');
    });

    document.querySelectorAll('[data-back-home]').forEach((b) => b.addEventListener('click', closeHubModal));

    // Hesap arama (PIN vs Desen otomatik tespiti)
    document.getElementById('login-identifier')?.addEventListener('input', (ev) => {
      clearTimeout(lookupTimer);
      const val = ev.target.value.trim();
      const hintEl = document.getElementById('login-lookup-hint');
      if (val.length < 4) {
        setHidden(hintEl, true);
        return;
      }
      lookupTimer = setTimeout(async () => {
        try {
          const lk = await apiFetch(`/api/auth/lookup?identifier=${encodeURIComponent(val)}`);
          if (lk.exists) {
            const legacy = lk.auth_type === 'pin' ? ' • Eski hesap: 4 haneli PIN\'ini şifre alanına yaz'
              : lk.auth_type === 'pattern' ? ' • Eski hesap: deseninle giriş yap' : '';
            hintEl.textContent = `✓ ${lk.display_name} hesabı bulundu${legacy}`;
            setHidden(hintEl, false);
            const want = lk.auth_type === 'pattern' ? 'pattern' : 'password';
            if (want !== loginMode) {
              loginMode = want;
              renderLoginPad();
            }
          } else {
            setHidden(hintEl, true);
          }
        } catch (_e) {
          setHidden(hintEl, true);
        }
      }, 260);
    });

    // Çıkış Yap
    document.getElementById('hub-logout-btn')?.addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      } catch (_e) {}
      setSessionToken('');
      await refreshState();
      closeHubModal();
      showToast('Hesabından güvenli çıkış yapıldı.');
    });

    // 2. Kayıt Ol Modalı
    document.getElementById('toggle-reg-btn')?.addEventListener('click', () => {
      openHubModal('register');
    });


    // 3. Misafir Olarak Devam Et -> Doğrudan Panoya Geç
    document.getElementById('btn-guest-enter')?.addEventListener('click', () => {
      const current = getGuestId();
      if (!current) {
        const rand = (window.crypto && typeof window.crypto.randomUUID === 'function')
          ? window.crypto.randomUUID().slice(0, 10)
          : Math.random().toString(36).slice(2, 12);
        setGuestId(`guest-${rand}`);
      }
      setSessionToken('');
      window.location.href = '/panel';
    });

    // 4. Ücretli Üyelikler Modalı
    document.getElementById('toggle-memberships-btn')?.addEventListener('click', () => {
      openHubModal('memberships');
    });

    // 5. Oyunlarımız Modalı
    document.getElementById('toggle-games-btn')?.addEventListener('click', () => {
      launchGame('arcade');
    });
    document.getElementById('gallery-garden-preview')?.addEventListener('click', () => launchGame('arcade'));

    const showMemFeedback = (msg, kind = 'info') => {
      const box = document.getElementById('membership-feedback');
      if (!box) return;
      box.textContent = msg;
      box.className = `calm-notice ${kind === 'success' ? 'is-success' : kind === 'warn' ? 'is-warn' : ''}`;
      setHidden(box, false);
    };

    document.querySelectorAll('[data-demo-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showMemFeedback('Şu an gerçek para ile satın alma kapalıdır (demo); oyunlardan kazandığın EP ile ücretsiz açabilirsin', 'warn');
      });
    });

    document.querySelectorAll('[data-redeem-plan]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const plan = btn.dataset.redeemPlan;
        try {
          const res = await apiFetch('/api/wallet/redeem', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ plan }),
          });
          if (res.wallet && state) state.wallet = res.wallet;
          renderStateUI();
          showMemFeedback(`👑 ${res.credit?.label || 'Üyelik'} başarıyla aktifleştirildi! (${res.credit?.tx_id || ''})`, 'success');
          showToast('👑 Üyelik paketin EP ile açıldı!');
        } catch (err) {
          showMemFeedback(err.message, 'warn');
        }
      });
    });

    document.getElementById('btn-restore-purchases')?.addEventListener('click', async () => {
      try {
        const res = await apiFetch('/api/purchases/restore', { method: 'POST' });
        if (res.wallet && state) state.wallet = res.wallet;
        renderStateUI();
        showMemFeedback(res.message || 'Satın alımlar kontrol edildi.', 'success');
      } catch (err) {
        showMemFeedback(err.message, 'warn');
      }
    });

    // 6. Oyun Başlat / Kapat
    document.getElementById('btn-launch-farm')?.addEventListener('click', () => launchGame('farm'));
    document.getElementById('gallery-farm-preview')?.addEventListener('click', () => launchGame('farm'));
    document.getElementById('btn-launch-bricks')?.addEventListener('click', () => launchGame('bricks'));
    document.getElementById('gallery-bricks-preview')?.addEventListener('click', () => launchGame('bricks'));
    document.getElementById('btn-close-game')?.addEventListener('click', closeActiveGame);

    // Sağ Galeri Alanı Yumuşak İmleç Paralaksı (Boşta 0% CPU — Sadece fare hareketinde)
    const gallery = document.getElementById('hub-gallery');
    if (gallery) {
      const layers = gallery.querySelectorAll('.parallax-layer');
      gallery.addEventListener('mousemove', (ev) => {
        const r = gallery.getBoundingClientRect();
        const nx = ((ev.clientX - r.left) / (r.width || 1)) - 0.5;
        const ny = ((ev.clientY - r.top) / (r.height || 1)) - 0.5;
        layers.forEach((el) => {
          const depth = Number(el.dataset.depth || 12);
          el.style.setProperty('--px', `${(nx * depth).toFixed(1)}px`);
          el.style.setProperty('--py', `${(ny * depth).toFixed(1)}px`);
        });
      });
      gallery.addEventListener('mouseleave', () => {
        layers.forEach((el) => {
          el.style.setProperty('--px', '0px');
          el.style.setProperty('--py', '0px');
        });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    refreshState();
  });
})();
