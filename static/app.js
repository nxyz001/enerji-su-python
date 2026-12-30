(function () {
  'use strict';

  const TAB_ORDER = ['overview', 'consumption', 'tariffs', 'comparison', 'appliances', 'scenarios', 'games', 'settings'];
  let evimRoomsOpen = false;
  let overviewDetailsOpen = false;
  const MORE_TABS = ['appliances', 'tariffs', 'comparison', 'settings'];
  const WORLD_ATLAS_URL = '/static/vendor/countries-110m.json';
  const nativeFetch = window.fetch.bind(window);

  let authSessionToken = '';
  try {
    authSessionToken = localStorage.getItem('enerji_session_token_v1') || sessionStorage.getItem('enerji_session_token_v1') || '';
  } catch (_e) {}
  let ephemeralGuestId = '';
  try {
    ephemeralGuestId = sessionStorage.getItem('enerji_guest_id_v1') || '';
  } catch (_e) {}
  let authCleanupPad = null;
  let settingsCleanupPad = null;

  function setEphemeralGuestId(id) {
    ephemeralGuestId = id || '';
    try {
      if (ephemeralGuestId) sessionStorage.setItem('enerji_guest_id_v1', ephemeralGuestId);
      else sessionStorage.removeItem('enerji_guest_id_v1');
    } catch (_e) {}
  }

  function setStoredSessionToken(tok, rememberMe = true) {
    authSessionToken = tok || '';
    try {
      if (!authSessionToken) {
        localStorage.removeItem('enerji_session_token_v1');
        sessionStorage.removeItem('enerji_session_token_v1');
      } else if (rememberMe) {
        localStorage.setItem('enerji_session_token_v1', authSessionToken);
        sessionStorage.removeItem('enerji_session_token_v1');
      } else {
        sessionStorage.setItem('enerji_session_token_v1', authSessionToken);
        localStorage.removeItem('enerji_session_token_v1');
      }
    } catch (_e) {}
  }

  function fetch(input, init = {}) {
    const nextInit = { ...init };
    if (typeof input === 'string' && input.startsWith('/api/')) {
      const hdrs = { ...(init.headers || {}) };
      if (ephemeralGuestId) hdrs['X-Guest-Id'] = ephemeralGuestId;
      else if (authSessionToken) hdrs['X-Session-Token'] = authSessionToken;
      nextInit.headers = hdrs;
    }
    return nativeFetch(input, nextInit);
  }

  const ISO_NUMERIC_TO_TR = {
    '792': 'Türkiye', '276': 'Almanya', '250': 'Fransa', '826': 'Birleşik Krallık',
    '840': 'ABD', '380': 'İtalya', '724': 'İspanya', '528': 'Hollanda',
    '300': 'Yunanistan', '031': 'Azerbaycan', '392': 'Japonya', '410': 'Güney Kore',
    '124': 'Kanada', '076': 'Brezilya', '036': 'Avustralya', '643': 'Rusya',
    '156': 'Çin', '356': 'Hindistan', '578': 'Norveç', '752': 'İsveç',
    '756': 'İsviçre', '040': 'Avusturya', '056': 'Belçika', '616': 'Polonya',
    '100': 'Bulgaristan', '642': 'Romanya', '804': 'Ukrayna', '268': 'Gürcistan',
    '818': 'Mısır', '682': 'Suudi Arabistan', '784': 'Birleşik Arap Emirlikleri',
    '484': 'Meksika', '032': 'Arjantin', '710': 'Güney Afrika', '620': 'Portekiz',
    '208': 'Danimarka', '246': 'Finlandiya', '203': 'Çekya', '348': 'Macaristan',
    '372': 'İrlanda', '196': 'Kıbrıs', '368': 'Irak', '364': 'İran',
    '760': 'Suriye', '398': 'Kazakistan', '860': 'Özbekistan', '554': 'Yeni Zelanda',
    '504': 'Fas', '788': 'Tunus', '012': 'Cezayir', '566': 'Nijerya',
    '360': 'Endonezya', '458': 'Malezya', '764': 'Tayland', '704': 'Vietnam',
    '152': 'Şili', '170': 'Kolombiya', '604': 'Peru', '586': 'Pakistan',
    '050': 'Bangladeş', '688': 'Sırbistan', '191': 'Hırvatistan', '070': 'Bosna-Hersek',
    '703': 'Slovakya', '705': 'Slovenya', '233': 'Estonya', '428': 'Letonya',
    '440': 'Litvanya', '352': 'İzlanda', '376': 'İsrail', '400': 'Ürdün',
    '422': 'Lübnan', '634': 'Katar', '414': 'Kuveyt', '512': 'Umman',
  };

  const COUNTRY_ALIASES = {
    'turkey': 'türkiye', 'türkiye': 'türkiye', 'turkiye': 'türkiye',
    'germany': 'almanya', 'almanya': 'almanya',
    'france': 'fransa', 'fransa': 'fransa',
    'united kingdom': 'birleşik krallık', 'uk': 'birleşik krallık', 'ingiltere': 'birleşik krallık', 'birleşik krallık': 'birleşik krallık',
    'united states of america': 'abd', 'united states': 'abd', 'usa': 'abd', 'abd': 'abd',
    'italy': 'italya', 'italya': 'italya',
    'spain': 'ispanya', 'ispanya': 'ispanya',
    'netherlands': 'hollanda', 'hollanda': 'hollanda',
    'greece': 'yunanistan', 'yunanistan': 'yunanistan',
    'azerbaijan': 'azerbaycan', 'azerbaycan': 'azerbaycan',
    'japan': 'japonya', 'japonya': 'japonya',
    'canada': 'kanada', 'kanada': 'kanada',
    'norway': 'norveç', 'norveç': 'norveç',
    'sweden': 'isveç', 'isveç': 'isveç',
    'switzerland': 'isviçre', 'isviçre': 'isviçre',
    'austria': 'avusturya', 'avusturya': 'avusturya',
    'belgium': 'belçika', 'belçika': 'belçika',
    'poland': 'polonya', 'polonya': 'polonya',
    'bulgaria': 'bulgaristan', 'bulgaristan': 'bulgaristan',
    'romania': 'romanya', 'romanya': 'romanya',
  };

  const CITY_PRESETS = [
    { label: 'İstanbul, Türkiye', country: 'Türkiye', city: 'İstanbul', region: 'Marmara', lat: 41.0082, lng: 28.9784, currency: 'TRY' },
    { label: 'Ankara, Türkiye', country: 'Türkiye', city: 'Ankara', region: 'İç Anadolu', lat: 39.9334, lng: 32.8597, currency: 'TRY' },
    { label: 'İzmir, Türkiye', country: 'Türkiye', city: 'İzmir', region: 'Ege', lat: 38.4237, lng: 27.1428, currency: 'TRY' },
    { label: 'Bursa, Türkiye', country: 'Türkiye', city: 'Bursa', region: 'Marmara', lat: 40.1885, lng: 29.0610, currency: 'TRY' },
    { label: 'Antalya, Türkiye', country: 'Türkiye', city: 'Antalya', region: 'Akdeniz', lat: 36.8969, lng: 30.7133, currency: 'TRY' },
    { label: 'Denizli, Türkiye', country: 'Türkiye', city: 'Denizli', region: 'Ege', lat: 37.7765, lng: 29.0864, currency: 'TRY' },
    { label: 'Berlin, Almanya', country: 'Almanya', city: 'Berlin', region: 'Berlin', lat: 52.5200, lng: 13.4050, currency: 'EUR' },
    { label: 'Paris, Fransa', country: 'Fransa', city: 'Paris', region: 'Île-de-France', lat: 48.8566, lng: 2.3522, currency: 'EUR' },
    { label: 'Londra, Birleşik Krallık', country: 'Birleşik Krallık', city: 'Londra', region: 'İngiltere', lat: 51.5072, lng: -0.1276, currency: 'GBP' },
  ];

  const APPLIANCE_PRESETS = {
    electricity: [
      { label: 'Buzdolabı (150W)', name: 'Buzdolabı (No-Frost)', room: 'Mutfak', icon: '🧊', power_watts: 150, hours_per_day: 8, days_per_month: 30, is_always_on: true },
      { label: 'Derin Dondurucu (120W)', name: 'Derin Dondurucu', room: 'Mutfak', icon: '❄️', power_watts: 120, hours_per_day: 7, days_per_month: 30, is_always_on: true },
      { label: 'Çamaşır Makinesi (2000W)', name: 'Çamaşır Makinesi', room: 'Banyo', icon: '🫧', power_watts: 2000, hours_per_day: 1.2, days_per_month: 12, is_always_on: false },
      { label: 'Bulaşık Makinesi (1800W)', name: 'Bulaşık Makinesi', room: 'Mutfak', icon: '🍽️', power_watts: 1800, hours_per_day: 1.5, days_per_month: 18, is_always_on: false },
      { label: 'Kurutma Makinesi (2400W)', name: 'Çamaşır Kurutma Makinesi', room: 'Banyo', icon: '🌀', power_watts: 2400, hours_per_day: 1.2, days_per_month: 10, is_always_on: false },
      { label: 'Ankastre Fırın (2200W)', name: 'Ankastre Fırın', room: 'Mutfak', icon: '🔥', power_watts: 2200, hours_per_day: 1.0, days_per_month: 12, is_always_on: false },
      { label: 'Mikrodalga (1000W)', name: 'Mikrodalga Fırın', room: 'Mutfak', icon: '📻', power_watts: 1000, hours_per_day: 0.3, days_per_month: 25, is_always_on: false },
      { label: 'Airfryer (1700W)', name: 'Airfryer / Sıcak Hava Fritözü', room: 'Mutfak', icon: '🍟', power_watts: 1700, hours_per_day: 0.5, days_per_month: 18, is_always_on: false },
      { label: 'Kettle / Çaycı (2000W)', name: 'Su Isıtıcı (Kettle)', room: 'Mutfak', icon: '🫖', power_watts: 2000, hours_per_day: 0.35, days_per_month: 30, is_always_on: false },
      { label: 'Kahve Makinesi (1100W)', name: 'Kahve Makinesi', room: 'Mutfak', icon: '☕', power_watts: 1100, hours_per_day: 0.25, days_per_month: 26, is_always_on: false },
      { label: 'Tost Makinesi (1800W)', name: 'Tost Makinesi', room: 'Mutfak', icon: '🥪', power_watts: 1800, hours_per_day: 0.3, days_per_month: 20, is_always_on: false },
      { label: 'Klima (1200W)', name: 'Split Klima (Inverter)', room: 'Salon', icon: '🌬️', power_watts: 1200, hours_per_day: 3.5, days_per_month: 20, is_always_on: false },
      { label: 'Akıllı TV (110W)', name: 'Akıllı Televizyon (55")', room: 'Salon', icon: '📺', power_watts: 110, hours_per_day: 4.5, days_per_month: 30, is_always_on: false },
      { label: 'Masaüstü PC (280W)', name: 'Masaüstü Bilgisayar & Monitör', room: 'Yatak Odası', icon: '🖥️', power_watts: 280, hours_per_day: 4, days_per_month: 28, is_always_on: false },
      { label: 'Laptop (55W)', name: 'Dizüstü Bilgisayar (Laptop)', room: 'Yatak Odası', icon: '💻', power_watts: 55, hours_per_day: 5, days_per_month: 28, is_always_on: false },
      { label: 'Modem (20W)', name: 'İnternet Modemi (Wi-Fi)', room: 'Salon', icon: '📡', power_watts: 20, hours_per_day: 24, days_per_month: 30, is_always_on: true },
      { label: 'LED Aydınlatma (45W)', name: 'Ev İçi LED Aydınlatma', room: 'Salon', icon: '💡', power_watts: 45, hours_per_day: 5, days_per_month: 30, is_always_on: false },
      { label: 'Elektrikli Süpürge (800W)', name: 'Elektrikli / Robot Süpürge', room: 'Salon', icon: '🧹', power_watts: 800, hours_per_day: 0.6, days_per_month: 12, is_always_on: false },
      { label: 'Buharlı Ütü (2200W)', name: 'Buharlı Ütü', room: 'Yatak Odası', icon: '👔', power_watts: 2200, hours_per_day: 0.8, days_per_month: 8, is_always_on: false },
      { label: 'Saç Kurutma (1800W)', name: 'Saç Kurutma Makinesi', room: 'Banyo', icon: '💨', power_watts: 1800, hours_per_day: 0.25, days_per_month: 22, is_always_on: false },
      { label: 'Kombi Pompası (130W)', name: 'Doğalgaz Kombisi (Elektrik)', room: 'Balkon & Bahçe', icon: '♨️', power_watts: 130, hours_per_day: 8, days_per_month: 30, is_always_on: false },
    ],
    water: [
      { label: 'Duş (55 L)', name: 'Duş (Ortalama 6 dk)', room: 'Banyo', icon: '🚿', liters_per_use: 55, uses_count: 2, frequency: 'daily' },
      { label: 'Küvet Dolumu (140 L)', name: 'Küvet / Banyo Dolumu', room: 'Banyo', icon: '🛁', liters_per_use: 140, uses_count: 4, frequency: 'monthly' },
      { label: 'Rezervuar (6 L)', name: 'Tuvalet Rezervuarı', room: 'Banyo', icon: '🚽', liters_per_use: 6, uses_count: 10, frequency: 'daily' },
      { label: 'Banyo Lavabosu (8 L)', name: 'Banyo El / Diş Fırçalama', room: 'Banyo', icon: '🪥', liters_per_use: 8, uses_count: 8, frequency: 'daily' },
      { label: 'Çamaşır Mak. Su (50 L)', name: 'Çamaşır Makinesi (Su)', room: 'Banyo', icon: '🧺', liters_per_use: 50, uses_count: 12, frequency: 'monthly' },
      { label: 'Bulaşık Mak. Su (12 L)', name: 'Bulaşık Makinesi (Su)', room: 'Mutfak', icon: '🍽️', liters_per_use: 12, uses_count: 20, frequency: 'monthly' },
      { label: 'Mutfak Lavabosu (18 L)', name: 'Mutfak Elde Durulama / Yıkama', room: 'Mutfak', icon: '🚰', liters_per_use: 18, uses_count: 3, frequency: 'daily' },
      { label: 'Su Arıtma Cihazı (15 L)', name: 'Su Arıtma (İçme + Atık Su)', room: 'Mutfak', icon: '💧', liters_per_use: 15, uses_count: 1, frequency: 'daily' },
      { label: 'Balkon / Bahçe Sulama (35 L)', name: 'Balkon & Bahçe Sulama', room: 'Balkon & Bahçe', icon: '🌿', liters_per_use: 35, uses_count: 8, frequency: 'monthly' },
    ],
  };

  const HOUSEHOLD_MICRO_HABITS = [
    // ⚡ Merak Edilen Günlük Alışkanlıklar (6 adet)
    { id: 'fridge_door', category: 'elec_save', icon: '🧊', title: 'Buzdolabı kapağını açık tutma süresini günde 3 dk kısaltmak', deltaKwh: -4.8, deltaM3: 0 },
    { id: 'empty_lights', category: 'elec_save', icon: '💡', title: 'Boş oda ışıklarını açık bırakmamak', deltaKwh: -6.2, deltaM3: 0 },
    { id: 'kettle_measure', category: 'elec_save', icon: '🫖', title: "Kettle'da sadece içeceğin kadar ölçülü su kaynatmak", deltaKwh: -7.5, deltaM3: 0 },
    { id: 'washer_30c', category: 'elec_save', icon: '🫧', title: "Çamaşırı 60°C yerine 30°C'de yıkamak", deltaKwh: -12.4, deltaM3: 0 },
    { id: 'standby_off', category: 'elec_save', icon: '🔌', title: 'Gece modem ve TV standby fişini kapatmak', deltaKwh: -6.8, deltaM3: 0 },
    { id: 'shower_2min', category: 'water_save', icon: '🚿', title: 'Duş süresini günde 2 dakika kısaltmak', deltaKwh: -3.2, deltaM3: -1.35 },
    // 🤣 Absürt / Eğlenceli (Meme) Baloncuklar (3 adet)
    { id: 'fridge_ac', category: 'increase', icon: '🥶', title: 'Buzdolabını klima niyetine açık bırakmak (Yaz klasiği)', deltaKwh: 85.0, deltaM3: 0 },
    { id: 'neighbor_wifi', category: 'increase', icon: '🕵️', title: "Komşunun Wi-Fi'sine geçip modemi prizden çekmek", deltaKwh: -7.2, deltaM3: 0 },
    { id: 'candle_breakers', category: 'increase', icon: '🕯️', title: 'Mum ışığında yaşayıp tüm sigortaları indirmek', deltaKwh: -180.0, deltaM3: -2.2 },
  ];

  let activeTab = 'overview';
  let state = {
    is_demo_mode: true,
    has_demo_items: true,
    active_elec_tariff_id: '',
    active_water_tariff_id: '',
    records: [],
    enriched_records: [],
    tariffs: [],
    appliances: [],
    rooms: ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Balkon & Bahçe'],
    farm_state: null,
    onboarding_completed: false,
    wallet: { points: 0, credits: [], high_scores: {} },
  };
  let selectedMonthKey = '';
  let editingRecordId = null;
  let editingTariffId = null;
  let prefillTariffCountry = null;
  let editingApplianceId = null;
  let applianceFormUtility = 'electricity';
  let activeInlineGame = 'eco_farm';
  let inlineGameRunning = false;
  let inlineGameUnmount = null;
  let modalGameUnmount = null;

  let comparisonState = {
    utility: 'electricity',
    amount: 285,
    userEditedAmount: false,
    selectedCountryKey: null,
    selectedCountryLabel: null,
    searchQuery: '',
    lastResults: [],
  };
  let compareReqSeq = 0;

  let scenarioState = {
    elecPct: -15,
    waterPct: -10,
    selectedHabits: new Set(),
    habitFilter: 'all',
    elecDisplayed: { kwh: null, total: null, save: null },
    waterDisplayed: { m3: null, total: null, save: null },
    rafIds: {},
    debounceTimer: null,
    reqSeq: 0,
  };

  let charts = { elec: null, water: null };
  let worldGeoCache = null;
  let shouldPlayIntroFlow = true;
  try {
    if (sessionStorage.getItem('py_intro_seen_v2') === '1') shouldPlayIntroFlow = false;
    else sessionStorage.setItem('py_intro_seen_v2', '1');
  } catch (_e) {}

  // ---------- Helpers ----------
  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function formatNum(v, maxDec = 2) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
    return Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: maxDec });
  }

  function formatMoney(v, c) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
    return `${Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c || 'TRY'}`;
  }

  function formatMonthLabel(k) {
    if (!k) return '—';
    const [y, m] = k.split('-');
    const names = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    return names[Number(m) - 1] ? `${names[Number(m) - 1]} ${y}` : k;
  }

  function normalizeCountry(name) {
    if (!name) return '';
    const low = String(name).trim().toLocaleLowerCase('tr-TR');
    return COUNTRY_ALIASES[low] || low;
  }

  function getCountryNameTR(feature) {
    const idStr = String(feature.id || '').padStart(3, '0');
    if (ISO_NUMERIC_TO_TR[idStr]) return ISO_NUMERIC_TO_TR[idStr];
    const eng = feature.properties && feature.properties.name ? feature.properties.name : 'Bilinmeyen Bölge';
    const norm = normalizeCountry(eng);
    for (const val of Object.values(ISO_NUMERIC_TO_TR)) {
      if (val.toLocaleLowerCase('tr-TR') === norm) return val;
    }
    return eng;
  }

  function showToast(msg, isErr = false) {
    const box = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast-item px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-lg ${isErr ? 'bg-[#e11d48] text-white' : 'bg-gradient-to-r from-[#10b981] to-[#2b86ff] text-white'}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function getSelectedRecord() {
    const recs = state.enriched_records || [];
    if (!recs.length) return null;
    return recs.find(r => r.month_key === selectedMonthKey) || recs[0];
  }

  function syncDefaultComparisonAmount() {
    if (comparisonState.userEditedAmount) return;
    const latest = (state.enriched_records || [])[0];
    if (comparisonState.utility === 'electricity') {
      comparisonState.amount = latest && latest.elec_kwh != null ? latest.elec_kwh : 250;
    } else {
      comparisonState.amount = latest && latest.water_m3 != null ? latest.water_m3 : 12;
    }
  }

  function getRoomNames() {
    const raw = Array.isArray(state.rooms) ? state.rooms : [];
    const names = raw
      .map(r => (typeof r === 'string' ? r.trim() : String(r?.name || '').trim()))
      .filter(Boolean);
    return names.length ? names : ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Balkon & Bahçe'];
  }

  function cleanupInlineGame() {
    inlineGameRunning = false;
    if (typeof inlineGameUnmount === 'function') {
      try { inlineGameUnmount(); } catch (_e) {}
      inlineGameUnmount = null;
    }
    const mountEl = document.getElementById('sc-game-mount');
    if (mountEl) mountEl.innerHTML = '';
  }

  function updateWalletBadges() {
    const pts = state.wallet?.points ?? 0;
    const ptsBadge = document.getElementById('header-points-text');
    if (ptsBadge) ptsBadge.textContent = `${pts} EP`;
    const scBtn = document.getElementById('sc-open-wallet');
    if (scBtn) scBtn.textContent = `👑 Üyelik & Cüzdan (${pts} EP)`;
  }

  async function saveFarmState(farmObj) {
    state.farm_state = farmObj;
    try {
      await fetch('/api/farm/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ farm_state: farmObj }),
      });
    } catch (_e) {}
  }

  async function earnGamePoints(game, points, score) {
    try {
      const res = await fetch('/api/wallet/earn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game, points, score }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.wallet) {
          state.wallet = d.wallet;
          updateWalletBadges();
          renderStoriesBar();
        }
      }
    } catch (_e) {}
  }

  async function fetchState(targetMonth = null) {
    const mk = targetMonth || selectedMonthKey;
    const url = mk ? `/api/state?month_key=${encodeURIComponent(mk)}` : '/api/state';
    const res = await fetch(url);
    state = await res.json();
    // Yayın modu: hesabı ya da misafir oturumu olmayan ziyaretçi otomatik misafir olur
    // (verisi yalnızca kendisine ait, geçici bir alanda tutulur).
    if (state.public_mode && !state.current_user && !ephemeralGuestId) {
      setStoredSessionToken('', false);
      const rand = (window.crypto && typeof window.crypto.randomUUID === 'function')
        ? window.crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);
      setEphemeralGuestId('guest-' + rand);
      return fetchState(targetMonth);
    }
    if (!Array.isArray(state.rooms) || !state.rooms.length) {
      state.rooms = ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Balkon & Bahçe'];
    }
    if (state.selected_month_key) {
      selectedMonthKey = state.selected_month_key;
    } else if (state.enriched_records.length > 0) {
      selectedMonthKey = state.enriched_records[0].month_key;
    } else {
      selectedMonthKey = '';
    }
    syncDefaultComparisonAmount();
    renderBanners();
    renderStoriesBar();
    renderActiveTab();
  }

  function renderBanners() {
    const isGuest = Boolean(ephemeralGuestId || state.is_guest_session);
    const curUser = state.current_user || null;
    const guestBanner = document.getElementById('guest-warning-banner');
    if (guestBanner) guestBanner.classList.toggle('hidden', !isGuest);

    const accBtnText = document.getElementById('header-account-text');
    const accBtn = document.getElementById('header-account-pill');
    if (accBtnText && accBtn) {
      if (curUser) {
        accBtnText.textContent = curUser.display_name;
        accBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46] hover:bg-[#d1fae5] shadow-xs transition';
      } else if (isGuest) {
        accBtnText.textContent = 'Misafir • Kayıt Ol';
        accBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#fff1f2] border border-[#fecdd3] text-[#be123c] hover:bg-[#ffe4e6] shadow-xs transition';
      } else {
        accBtnText.textContent = 'Giriş Yap / Kayıt Ol';
        accBtn.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white/90 border border-white text-[#121622] hover:bg-white shadow-xs transition';
      }
    }

    const csvLink = document.getElementById('export-csv-link');
    const jsonLink = document.getElementById('export-json-link');
    const qs = ephemeralGuestId ? `?guest_id=${encodeURIComponent(ephemeralGuestId)}` : '';
    if (csvLink) csvLink.href = `/api/export/csv${qs}`;
    if (jsonLink) jsonLink.href = `/api/export/json${qs}`;
    // Giriş yapmış kullanıcıda indirme, oturum başlığıyla yapılır (bağlantı adresine anahtar yazılmaz).
    [[csvLink, 'enerji-su-kayitlar.csv'], [jsonLink, 'enerji-su-verileri.json']].forEach(([lnk, fname]) => {
      if (!lnk || lnk._authDl) return;
      lnk._authDl = true;
      lnk.addEventListener('click', async (ev) => {
        if (!authSessionToken || ephemeralGuestId) return;
        ev.preventDefault();
        try {
          const r = await fetch(lnk.getAttribute('href').split('?')[0]);
          if (!r.ok) throw new Error();
          const url = URL.createObjectURL(await r.blob());
          const a = document.createElement('a');
          a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch (_e) {
          showToast('Dosya indirilemedi, tekrar deneyin.', true);
        }
      });
    });

    const showDemo = Boolean(state.has_demo_items || state.is_demo_mode);
    document.getElementById('demo-banner').classList.toggle('hidden', !showDemo);
    document.getElementById('user-data-banner').classList.toggle('hidden', showDemo || isGuest);
  }

  function switchTab(tab) {
    if (activeTab !== tab) {
      cleanupInlineGame();
      if (typeof settingsCleanupPad === 'function') {
        try { settingsCleanupPad(); } catch (_e) {}
        settingsCleanupPad = null;
      }
    }
    activeTab = tab;
    renderActiveTab();
  }

  function renderActiveTab() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.setAttribute('aria-selected', btn.dataset.tab === activeTab ? 'true' : 'false');
    });
    document.getElementById('dock-more-btn')?.setAttribute('aria-selected', MORE_TABS.includes(activeTab) ? 'true' : 'false');
    TAB_ORDER.forEach(p => {
      const el = document.getElementById(`panel-${p}`);
      if (!el) return;
      if (p === activeTab) {
        el.classList.remove('hidden', 'panel-animate-up');
        void el.offsetWidth;
        el.classList.add('panel-animate-up');
      } else {
        el.classList.add('hidden');
      }
    });

    if (activeTab === 'overview') renderOverview();
    else if (activeTab === 'consumption') renderConsumption();
    else if (activeTab === 'tariffs') renderTariffs();
    else if (activeTab === 'comparison') renderComparison();
    else if (activeTab === 'appliances') renderAppliances();
    else if (activeTab === 'scenarios') renderScenarios();
    else if (activeTab === 'games') renderGames();
    else if (activeTab === 'settings') renderSettings();

    if (window.lucide) window.lucide.createIcons();
  }

  // ---------- 1. GENEL BAKIŞ ----------
  function renderDeltaPill(deltaObj, unit, label, extraNote = '') {
    if (!deltaObj || !deltaObj.available) {
      return `<div class="text-[11px] text-[#5b6476] bg-[#f1f5f9] px-3 py-1 rounded-full">${esc(label)}: <span class="opacity-75">Veri yok</span></div>`;
    }
    const sign = deltaObj.diff > 0 ? '+' : '';
    const isUp = deltaObj.diff > 0;
    const isDown = deltaObj.diff < 0;
    const tone = isDown ? 'bubble-tint-mint text-[#047857]' : isUp ? 'bg-[#ffe4e6] text-[#be123c]' : 'bg-[#f1f5f9] text-[#475569]';
    const pctText = deltaObj.percent !== null && deltaObj.percent !== undefined ? ` (${sign}%${formatNum(deltaObj.percent, 1)})` : '';
    return `
      <div class="text-[11px] px-3 py-1 rounded-full ${tone} font-semibold">
        <span>${esc(label)}:</span>
        <span class="num-tabular font-bold">${sign}${formatNum(deltaObj.diff, 2)} ${esc(unit)}${pctText}</span>
        ${extraNote ? `<span class="opacity-80 font-normal"> • ${esc(extraNote)}</span>` : ''}
      </div>
    `;
  }

  function renderBreakdownHTML(est, unit, tariff) {
    if (!est || est.status !== 'ok') {
      return `
        <div class="p-3.5 rounded-2xl bg-[#fff1f2] border border-[#fecdd3] text-xs text-[#9f1239] space-y-1">
          <div class="font-bold">Tahmin Hesaplanamadı</div>
          <p>${esc(est?.error || 'Bu hizmet için geçerli tarife veya tüketim bilgisi eksik.')}</p>
        </div>
      `;
    }
    const b = est.breakdown;
    const cur = est.currency;
    return `
      <details class="group soft-bubble bubble-tint-atlas p-4">
        <summary class="cursor-pointer list-none flex items-center justify-between text-xs font-bold text-[#121622]">
          <span class="inline-flex items-center gap-1.5">
            <i data-lucide="calculator" class="w-3.5 h-3.5 text-[#4f46e5]"></i>
            <span>Tahmin Nasıl Hesaplandı? (${esc(tariff?.name || 'Aktif Tarife')})</span>
          </span>
          <span class="text-[#2563eb] group-open:hidden">Ayrıntıyı Göster ▾</span>
          <span class="text-[#2563eb] hidden group-open:inline">Gizle ▴</span>
        </summary>
        <div class="mt-3 pt-3 border-t border-white/75 space-y-2 text-xs">
          <div class="text-[11px] text-[#5b6476]">
            Toplam tüketim: <strong class="text-[#121622]">${formatNum(b.consumption, 2)} ${esc(unit)}</strong>
            ${est.effective_unit_price !== null ? ` • Ortalama birim maliyet: <strong class="text-[#121622]">${formatNum(est.effective_unit_price, 3)} ${esc(cur)}/${esc(unit)}</strong>` : ''}
          </div>
          <div class="space-y-1">
            ${(b.details || []).map(d => `
              <div class="flex justify-between gap-2 text-[#121622]">
                <span>${esc(d.label)} <span class="text-[#5b6476]">(${formatNum(d.used, 2)} ${esc(unit)} × ${formatNum(d.unit_price, 3)} ${esc(cur)})</span></span>
                <strong class="num-tabular shrink-0">${formatMoney(d.cost, cur)}</strong>
              </div>
            `).join('')}
            <div class="flex justify-between gap-2 pt-1 border-t border-dashed border-[#cbd5e1]">
              <span>Sabit Ücret <span class="text-[#5b6476]">(tüketimle çarpılmaz)</span></span>
              <strong class="num-tabular">${formatMoney(b.fixed_fee, cur)}</strong>
            </div>
            ${(b.extra_items || []).map(ex => `
              <div class="flex justify-between gap-2">
                <span>${esc(ex.name)} <span class="text-[#5b6476]">(${esc(ex.basis_text)})</span></span>
                <strong class="num-tabular">${formatMoney(ex.amount, cur)}</strong>
              </div>
            `).join('')}
            <div class="flex justify-between gap-2 pt-1.5 border-t border-white/80 font-extrabold text-sm">
              <span>Tahmini Toplam</span>
              <span class="num-tabular">${formatMoney(est.total, cur)}</span>
            </div>
          </div>
          ${(est.uncertainty_notes || []).length ? `
            <div class="mt-2 p-2.5 rounded-xl bg-white/80 text-[#92400e] text-[11px] space-y-1">
              <div class="font-bold">Girdi & Belirsizlik Notları</div>
              <ul class="list-disc pl-4 space-y-0.5">
                ${est.uncertainty_notes.map(n => `<li>${esc(n)}</li>`).join('')}
              </ul>
            </div>
          ` : ''}
        </div>
      </details>
    `;
  }

  function renderUtilityOverviewCard(cur, utility) {
    const isElec = utility === 'electricity';
    const unit = isElec ? 'kWh' : 'm³';
    const label = isElec ? 'Elektrik Tüketimi' : 'Su Tüketimi';
    const accentBg = isElec ? 'bubble-tint-elec text-[#c2410c]' : 'bubble-tint-water text-[#0369a1]';
    const accentText = isElec ? 'text-[#c2410c]' : 'text-[#0284c7]';
    const iconName = isElec ? 'zap' : 'droplets';

    const amount = isElec ? cur.elec_kwh : cur.water_m3;
    const est = isElec ? cur.elec_estimate : cur.water_estimate;
    const actualRaw = isElec ? cur.actual_elec_bill : cur.actual_water_bill;
    const hasActual = actualRaw !== null && actualRaw !== undefined && actualRaw !== '';
    const actualVal = hasActual ? Number(actualRaw) : null;
    const dueDate = isElec ? cur.elec_due_date : cur.water_due_date;
    const tariff = isElec ? state.active_elec_tariff : state.active_water_tariff;

    const mom = cur.comparisons?.mom || { available: false };
    const yoy = cur.comparisons?.yoy || { available: false };
    const momCons = isElec ? mom.elec_consumption : mom.water_consumption;
    const yoyCons = isElec ? yoy.elec_consumption : yoy.water_consumption;
    const momActBill = isElec ? mom.elec_actual_bill : mom.water_actual_bill;
    const momEstBill = isElec ? mom.elec_estimated_bill : mom.water_estimated_bill;

    const billDiffText = (hasActual && est.status === 'ok')
      ? (() => {
          const diff = Number((actualVal - est.total).toFixed(2));
          const sign = diff > 0 ? '+' : '';
          return `Gerçekleşen ile tahmin farkı: ${sign}${formatMoney(diff, est.currency)}`;
        })()
      : '';

    const dailyAvg = amount != null ? (amount / (cur.period_days || 30)) : null;

    return `
      <article class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-2xl ${accentBg} inline-flex items-center justify-center">
              <i data-lucide="${iconName}" class="w-4 h-4"></i>
            </span>
            <div>
              <h3 class="text-base font-extrabold text-[#18272e] leading-tight">${label}</h3>
              <p class="text-[11px] text-[#617077]">${cur.period_days || 30} günlük dönem • Günlük ort. ${dailyAvg !== null ? `${formatNum(dailyAvg, 2)} ${unit}` : '—'}</p>
            </div>
          </div>
          <span class="px-3 py-1 rounded-full text-xs font-bold ${accentBg}">Birim: ${unit}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="soft-bubble ${isElec ? 'bubble-tint-elec' : 'bubble-tint-water'} p-4">
            <div class="text-[11px] font-bold text-[#475569]">Ölçülen Tüketim</div>
            <div class="text-2xl font-extrabold num-tabular mt-1 text-[#121622]">${formatNum(amount, 2)} <span class="text-xs font-bold ${accentText}">${unit}</span></div>
            <div class="text-[10px] text-[#5b6476] mt-1">${(isElec ? cur.elec_mode_resolved : cur.water_mode_resolved) === 'meter' ? 'Sayaç farkından hesaplandı' : 'Doğrudan girildi'}</div>
          </div>

          <div class="soft-bubble bubble-tint-atlas p-4">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-bold text-[#475569]">Tahmini Fatura</span>
              <span class="bubble-glass-pill px-2 py-0.5 text-[#4338ca] text-[10px] font-extrabold">Tahmin</span>
            </div>
            <div class="text-xl font-extrabold num-tabular mt-1 ${est.status === 'ok' ? 'text-[#121622]' : 'text-[#be123c]'}">
              ${est.status === 'ok' ? formatMoney(est.total, est.currency) : 'Eksik'}
            </div>
            <div class="text-[10px] text-[#5b6476] mt-1">${est.is_expired ? 'Tarife süresi dolmuş!' : 'Aktif tarifeye göre yaklaşık'}</div>
          </div>

          <div class="soft-bubble ${hasActual ? 'bubble-tint-mint' : 'bubble-tint-play'} p-4">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-bold text-[#475569]">Gerçekleşen Fatura</span>
              <span class="px-2 py-0.5 rounded-full ${hasActual ? 'bg-gradient-to-r from-[#22c78a] to-[#10b981] text-white' : 'bubble-glass-pill text-[#7e22ce]'} text-[10px] font-extrabold">${hasActual ? 'Kesin' : 'Girilmedi'}</span>
            </div>
            <div class="text-xl font-extrabold num-tabular mt-1 text-[#121622]">${hasActual ? formatMoney(actualVal, est.currency || 'TRY') : '—'}</div>
            <div class="text-[10px] text-[#5b6476] mt-1">${dueDate ? `Son ödeme: ${esc(dueDate)}` : 'Sayaç & Faturalar sekmesinden eklenebilir'}</div>
          </div>
        </div>

        ${billDiffText ? `<div class="soft-bubble bubble-tint-mint text-[11px] font-bold text-[#047857] px-3.5 py-2">${esc(billDiffText)}</div>` : ''}

        <!-- Önceki Ay ve Geçen Yıl Karşılaştırması -->
        <div class="flex flex-wrap gap-2">
          ${renderDeltaPill(momCons, unit, mom.available ? `Önceki dönem (${formatMonthLabel(mom.reference_month)})` : 'Önceki dönem')}
          ${renderDeltaPill(yoyCons, unit, yoy.available ? `Geçen yıl (${formatMonthLabel(yoy.reference_month)})` : 'Geçen yıl aynı ay')}
          ${momActBill && momActBill.available
            ? renderDeltaPill(momActBill, est.currency || 'TRY', 'Gerçek fatura farkı')
            : (momEstBill && momEstBill.available
                ? renderDeltaPill(momEstBill, est.currency || 'TRY', 'Tahmini fatura farkı', 'güncel tarifeyle')
                : '')}
        </div>

        ${renderBreakdownHTML(est, unit, tariff)}
      </article>
    `;
  }

  function renderSankeyBar(sankey, unit, accentColor) {
    if (!sankey || sankey.meter_total === null) {
      return `<p class="text-xs text-[#5b6476]">Sayaç verisi girildiğinde dağılım burada görünür.</p>`;
    }
    return `
      <div class="space-y-2.5">
        <div class="sankey-bar" role="img" aria-label="Tüketim dağılım çubuğu">
          <div class="sankey-seg" style="width:${sankey.always_on_pct}%; background:#1e293b;" title="Sürekli Açık"></div>
          <div class="sankey-seg" style="width:${sankey.active_pct}%; background:${accentColor};" title="Aktif Cihazlar"></div>
          <div class="sankey-seg" style="width:${sankey.untracked_pct}%; background:#cbd5e1;" title="Ölçülemeyen / Diğer"></div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-[11px]">
          <div class="soft-bubble bubble-tint-atlas p-2.5">
            <div class="flex items-center gap-1 text-[#5b6476] font-semibold"><span class="w-2 h-2 rounded-full bg-[#1e293b]"></span> Sürekli Açık</div>
            <div class="font-extrabold num-tabular mt-0.5 text-[#121622]">${formatNum(sankey.always_on_total, 2)} ${unit}</div>
          </div>
          <div class="soft-bubble ${unit === 'kWh' ? 'bubble-tint-elec' : 'bubble-tint-water'} p-2.5">
            <div class="flex items-center gap-1 text-[#5b6476] font-semibold"><span class="w-2 h-2 rounded-full" style="background:${accentColor};"></span> Aktif Cihazlar</div>
            <div class="font-extrabold num-tabular mt-0.5 text-[#121622]">${formatNum(sankey.active_total, 2)} ${unit}</div>
          </div>
          <div class="soft-bubble bubble-tint-play p-2.5">
            <div class="flex items-center gap-1 text-[#5b6476] font-semibold"><span class="w-2 h-2 rounded-full bg-[#94a3b8]"></span> Diğer / Bilinmeyen</div>
            <div class="font-extrabold num-tabular mt-0.5 text-[#121622]">${formatNum(sankey.untracked_other, 2)} ${unit}</div>
          </div>
        </div>
        ${sankey.overestimated_diff > 0 ? `<p class="text-[11px] text-[#c2410c] font-semibold">Not: Cihaz tahminlerinin toplamı sayaçtan ${formatNum(sankey.overestimated_diff, 2)} ${unit} daha yüksek; cihaz süreleri gerçekte daha kısa olabilir (faturaya zorla eşitlenmez).</p>` : ''}
      </div>
    `;
  }

  function renderOverview() {
    const container = document.getElementById('panel-overview');
    const recs = state.enriched_records || [];
    if (recs.length === 0) {
      container.innerHTML = `
        <div class="paper-card p-10 text-center max-w-xl mx-auto space-y-4">
          <div class="w-14 h-14 rounded-[1.4rem] bubble-tint-mint text-[#047857] inline-flex items-center justify-center mx-auto shadow-sm">
            <i data-lucide="home" class="w-6 h-6"></i>
          </div>
          <h2 class="font-editorial text-3xl text-[#121622]">İlk Kaydınızı Ekleyerek Başlayın</h2>
          <p class="text-sm text-[#5b6476]">Henüz aylık elektrik ve su tüketim kaydı yok. Önce bir dönemin sayaç veya tüketim bilgilerini girin, ardından <strong>Fiyat &amp; Tarifeler</strong> sekmesinden bölgenizin birim fiyatını tanımlayın.</p>
          <div class="flex flex-wrap justify-center gap-2.5 pt-2">
            <button id="empty-go-rec" type="button" class="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">İlk Tüketim Kaydını Ekle</button>
            <button id="empty-go-tf" type="button" class="px-5 py-2.5 rounded-full border border-[#cbd5e1] bg-white text-xs font-extrabold text-[#121622] hover:bg-[#f1f5f9] transition">Tarife Tanımla</button>
          </div>
        </div>
      `;
      document.getElementById('empty-go-rec').onclick = () => switchTab('consumption');
      document.getElementById('empty-go-tf').onclick = () => switchTab('tariffs');
      return;
    }

    const cur = getSelectedRecord();
    selectedMonthKey = cur.month_key;
    const physE = cur.physics?.electricity;
    const physW = cur.physics?.water;
    const ee = cur.elec_estimate;
    const we = cur.water_estimate;

    const sameCurrency = ee?.status === 'ok' && we?.status === 'ok' && ee.currency === we.currency;
    const combinedEst = sameCurrency ? (ee.total + we.total) : null;
    const wallet = state.wallet || { points: 0, credits: [], high_scores: {} };

    // Geçmiş aylar Tahmini vs Gerçek Fatura & Tahmin Başarı Yüzdesi hesaplaması
    // Formül: max(0, 100 - (|Tahmini - Gerçek| / Gerçek) * 100)
    const calcAccuracy = (estVal, actVal) => {
      const est = Number(estVal);
      const act = Number(actVal);
      if (!Number.isFinite(est) || !Number.isFinite(act) || act <= 0) return null;
      return Math.max(0, 100 - (Math.abs(est - act) / act) * 100);
    };

    const accuracyRows = recs.map((r) => {
      const rEe = r.elec_estimate?.status === 'ok' ? r.elec_estimate.total : null;
      const rWe = r.water_estimate?.status === 'ok' ? r.water_estimate.total : null;
      const rCur = r.elec_estimate?.currency || r.water_estimate?.currency || 'TRY';
      const hasActE = r.actual_elec_bill !== '' && r.actual_elec_bill != null && Number(r.actual_elec_bill) > 0;
      const hasActW = r.actual_water_bill !== '' && r.actual_water_bill != null && Number(r.actual_water_bill) > 0;
      const actE = hasActE ? Number(r.actual_elec_bill) : null;
      const actW = hasActW ? Number(r.actual_water_bill) : null;
      const estTotal = (rEe != null && actE != null ? rEe : 0) + (rWe != null && actW != null ? rWe : 0);
      const actTotal = (actE != null ? actE : 0) + (actW != null ? actW : 0);
      const totalAcc = actTotal > 0 && estTotal > 0 ? calcAccuracy(estTotal, actTotal) : null;
      const elecAcc = rEe != null && actE != null ? calcAccuracy(rEe, actE) : null;
      const waterAcc = rWe != null && actW != null ? calcAccuracy(rWe, actW) : null;
      return {
        month_key: r.month_key,
        label: formatMonthLabel(r.month_key),
        currency: rCur,
        estE: rEe,
        actE,
        elecAcc,
        estW: rWe,
        actW,
        waterAcc,
        estTotal: actTotal > 0 ? estTotal : null,
        actTotal: actTotal > 0 ? actTotal : null,
        totalAcc,
      };
    }).filter((x) => x.totalAcc !== null);

    const avgAccuracy = accuracyRows.length
      ? accuracyRows.reduce((acc, x) => acc + x.totalAcc, 0) / accuracyRows.length
      : null;

    container.innerHTML = `
      <!-- ANA ODAK: SADE & BELİRGİN TAHMİNİ FATURA KARTI -->
      <section class="paper-card p-6 sm:p-8 bg-gradient-to-br from-[#ffffff] via-[#f8fafc] to-[#eef2ff] border border-white shadow-md">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-2">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4338ca]/10 text-[#4338ca] text-[11px] font-extrabold uppercase tracking-wider">
              <i data-lucide="receipt" class="w-3.5 h-3.5"></i>
              <span>Tahmini Aylık Fatura</span>
            </div>
            <div class="flex flex-wrap items-baseline gap-3">
              <div class="font-editorial text-5xl sm:text-6xl font-extrabold text-[#121622] num-tabular tracking-tight">
                ${sameCurrency ? formatMoney(combinedEst, ee.currency) : (ee?.status === 'ok' ? formatMoney(ee.total, ee.currency) : 'Tarife Eksik')}
              </div>
              ${avgAccuracy !== null ? `
                <span class="px-3.5 py-1.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#047857] text-xs font-extrabold">
                  🎯 Tahmin Başarısı: %${formatNum(avgAccuracy, 1)}
                </span>
              ` : ''}
            </div>
            <p class="text-xs text-[#5b6476]">
              ${esc(formatMonthLabel(cur.month_key))} dönemi • ${cur.period_days || 30} gün
              ${!sameCurrency ? ' • Elektrik/su para birimi veya tarife kontrolü önerilir' : ''}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="ov-month-select" aria-label="Dönem Seç" class="text-xs bg-white border border-[#e2e8f0] rounded-full px-4 py-2 font-extrabold text-[#121622] shadow-xs cursor-pointer focus:outline-none">
              ${recs.map(r => `<option value="${esc(r.month_key)}" ${r.month_key === cur.month_key ? 'selected' : ''}>${esc(formatMonthLabel(r.month_key))}</option>`).join('')}
            </select>
            ${(() => {
              const paid = findBillPayment(cur.month_key);
              return paid
                ? `<button id="rcpt-paid" type="button" class="px-4 py-2 rounded-full bg-[#dcfce7] border border-[#86efac] text-[#15803d] text-xs font-extrabold shadow-xs hover:bg-[#bbf7d0] transition">✓ Ödendi • ${formatMoney(paid.paid, paid.currency)}</button>`
                : `<button id="rcpt-pay" type="button" class="px-5 py-2 rounded-full bg-[#121622] text-white text-xs font-extrabold shadow-md hover:opacity-90 transition">💳 Faturayı Öde</button>`;
            })()}
            <button id="rcpt-go-usage" type="button" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">Sayaç &amp; Gerçek Fatura Gir</button>
            <button id="rcpt-go-scen" type="button" class="px-4 py-2 rounded-full bg-white border border-[#e2e8f0] text-[#121622] text-xs font-extrabold shadow-xs hover:bg-[#f8fafc] transition">Cüzdanı Kıs →</button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          <button id="hb-elec" type="button" class="health-bubble bubble-elec p-5 text-left flex flex-col justify-between min-h-[140px]">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="text-sm font-extrabold inline-flex items-center gap-1.5"><i data-lucide="zap" class="w-4 h-4"></i> Elektrik</span>
              <span class="px-3 py-0.5 rounded-full bg-white/55 text-[11px] font-extrabold num-tabular">${formatNum(cur.elec_kwh, 1)} kWh</span>
            </div>
            <div class="my-1.5 text-3xl sm:text-4xl font-extrabold num-tabular">
              ${ee?.status === 'ok' ? formatMoney(ee.total, ee.currency) : 'Tarife Eksik'}
            </div>
            <div class="text-xs font-bold opacity-90">
              ${cur.actual_elec_bill !== '' && cur.actual_elec_bill != null ? `Gerçekleşen: ${formatMoney(cur.actual_elec_bill, ee?.currency || 'TRY')}` : (physE?.available ? `${formatNum(physE.megajoules, 0)} MJ enerji` : 'Detay için tıkla')}
            </div>
          </button>

          <button id="hb-water" type="button" class="health-bubble bubble-water p-5 text-left flex flex-col justify-between min-h-[140px]">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="text-sm font-extrabold inline-flex items-center gap-1.5"><i data-lucide="droplets" class="w-4 h-4"></i> Su</span>
              <span class="px-3 py-0.5 rounded-full bg-white/55 text-[11px] font-extrabold num-tabular">${formatNum(cur.water_m3, 1)} m³</span>
            </div>
            <div class="my-1.5 text-3xl sm:text-4xl font-extrabold num-tabular">
              ${we?.status === 'ok' ? formatMoney(we.total, we.currency) : 'Tarife Eksik'}
            </div>
            <div class="text-xs font-bold opacity-90">
              ${cur.actual_water_bill !== '' && cur.actual_water_bill != null ? `Gerçekleşen: ${formatMoney(cur.actual_water_bill, we?.currency || 'TRY')}` : (physW?.available ? `${formatNum(physW.liters, 0)} Litre` : 'Detay için tıkla')}
            </div>
          </button>
        </div>
      </section>

      <!-- GEÇMİŞ AYLAR: TAHMİNİ vs GERÇEK FATURA & TAHMİN BAŞARI YÜZDESİ -->
      <section class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-editorial text-2xl text-[#121622]">Tahmini vs Gerçek Fatura Kıyaslaması</h3>
            <p class="text-xs text-[#5b6476]">Gerçek fatura tutarını girdiğin aylarda uygulamanın tahmin isabet (başarı) yüzdesi otomatik hesaplanır.</p>
          </div>
          ${avgAccuracy !== null ? `
            <span class="px-3.5 py-1.5 rounded-full bg-[#ecfdf5] text-[#047857] text-xs font-extrabold">
              Ortalama İsabet: %${formatNum(avgAccuracy, 1)}
            </span>
          ` : `
            <button id="btn-enter-actual-bill" type="button" class="px-3.5 py-1.5 rounded-full bg-[#eff6ff] text-[#2563eb] text-xs font-extrabold hover:bg-[#dbeafe] transition">
              + Gerçek Fatura Ekle
            </button>
          `}
        </div>
        ${accuracyRows.length ? `
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            ${accuracyRows.slice(0, 6).map((row) => {
              const badgeCls = row.totalAcc >= 90
                ? 'bg-[#dcfce7] text-[#15803d]'
                : row.totalAcc >= 75
                  ? 'bg-[#fef3c7] text-[#b45309]'
                  : 'bg-[#fee2e2] text-[#b91c1c]';
              return `
                <div class="soft-bubble bg-white/90 border border-[#e2e8f0] p-4 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-[#121622]">${esc(row.label)}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${badgeCls}">
                      %${formatNum(row.totalAcc, 1)} İsabet
                    </span>
                  </div>
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded-xl bg-[#f8fafc] p-2.5">
                      <div class="text-[10px] font-semibold text-[#64748b]">Tahmini Fatura</div>
                      <div class="font-extrabold text-[#1e293b] num-tabular mt-0.5">${formatMoney(row.estTotal, row.currency)}</div>
                    </div>
                    <div class="rounded-xl bg-[#f0fdf4] p-2.5">
                      <div class="text-[10px] font-semibold text-[#15803d]">Gerçek Fatura</div>
                      <div class="font-extrabold text-[#14532d] num-tabular mt-0.5">${formatMoney(row.actTotal, row.currency)}</div>
                    </div>
                  </div>
                  <div class="h-1.5 rounded-full bg-[#e2e8f0] overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#2563eb]" style="width:${Math.min(100, Math.max(0, row.totalAcc)).toFixed(1)}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] p-4 text-xs text-[#5b6476]">
            Henüz gerçek fatura tutarı girilmiş bir ay bulunmuyor. <strong>Sayaç</strong> sekmesinden geçmiş ayların gerçek fatura tutarını girdiğinde, burada yan yana kıyaslama ve tahmin başarı yüzdesi görünecek.
          </div>
        `}
      </section>

      <!-- EVİM: EV SİMGESİNE TIKLANINCA AÇILAN ODALAR & AKIŞ SAHNESİ -->
      <section class="paper-card p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <button id="btn-toggle-evim-rooms" type="button" class="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2b86ff] to-[#34c759] text-white inline-flex items-center justify-center shadow-md hover:scale-105 transition cursor-pointer" title="Evinin odalarını aç / kapat" aria-expanded="${evimRoomsOpen ? 'true' : 'false'}">
              <i data-lucide="home" class="w-6 h-6"></i>
            </button>
            <div>
              <h2 class="font-editorial text-2xl text-[#121622] leading-tight">Evim &amp; Odalar (2.5B)</h2>
              <p class="text-xs text-[#5b6476]">${evimRoomsOpen ? 'Odaların açık — detay için bir odaya tıkla veya kapatmak için ev simgesine bas.' : 'Odaları görmek için soldaki ev simgesine tıkla.'}</p>
            </div>
          </div>
          <button id="btn-toggle-evim-rooms-pill" type="button" class="px-4 py-2 rounded-full bg-[#eff6ff] text-[#2563eb] text-xs font-extrabold hover:bg-[#dbeafe] transition">
            ${evimRoomsOpen ? 'Odaları Gizle' : `🏠 Odaları Göster (${getRoomNames().length})`}
          </button>
        </div>

        <div id="intro-flow-card" class="${evimRoomsOpen ? '' : 'hidden'} house-stage soft-bubble p-4 sm:p-5 flex flex-col justify-between gap-4 ${shouldPlayIntroFlow ? 'flow-animate' : ''}" role="region" aria-label="Ev içi odalar, eşyalar ve faturaya dönüşüm akışı">
          ${window.EnerjiFloorplan
            ? window.EnerjiFloorplan.renderHomeStageHTML({
                record: cur,
                monthLabel: formatMonthLabel(cur.month_key),
                rooms: getRoomNames(),
                elecItems: state.appliances_elec?.items || [],
                waterItems: state.appliances_water?.items || [],
                elecGoal: state.elec_goal_kwh || 240,
                waterGoal: state.water_goal_m3 || 10,
                viewMode: '2.5d',
                animateFlow: shouldPlayIntroFlow,
              })
            : ''}
        </div>
      </section>

      <!-- Elektrik & Su Detay Kartları -->
      <div id="ov-utility-cards" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        ${renderUtilityOverviewCard(cur, 'electricity')}
        ${renderUtilityOverviewCard(cur, 'water')}
      </div>

      <!-- Fizik & Günlük Hayat Karşılığı (Basit Anlatım) -->
      <div class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-editorial text-2xl text-[#121622]">Bu Rakamlar Gerçek Hayatta Ne Anlama Geliyor?</h3>
            <p class="text-xs text-[#5b6476]">Fiziksel birim dönüşümleri ve herkesin kolayca gözünde canlandırabileceği yaklaşık karşılıklar.</p>
          </div>
          <span class="px-3.5 py-1 rounded-full bubble-tint-mint text-[#047857] text-[11px] font-extrabold">Fizik &amp; Birim Rehberi</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div class="soft-bubble bubble-tint-elec p-5 space-y-2.5">
            <div class="font-extrabold text-[#c2410c] flex items-center gap-1.5"><i data-lucide="zap" class="w-4 h-4"></i> Elektrik Enerjisi (1 kWh = 3,6 MJ)</div>
            ${physE?.available ? `
              <div class="grid grid-cols-2 gap-2.5 pt-1">
                <div class="bg-white/85 p-3 rounded-2xl border border-white shadow-xs">
                  <div class="text-[10px] font-semibold text-[#5b6476]">Toplam Fiziksel Enerji</div>
                  <div class="font-extrabold text-sm num-tabular text-[#121622]">${formatNum(physE.megajoules, 1)} MJ</div>
                </div>
                <div class="bg-white/85 p-3 rounded-2xl border border-white shadow-xs">
                  <div class="text-[10px] font-semibold text-[#5b6476]">Ortalama Sürekli Güç</div>
                  <div class="font-extrabold text-sm num-tabular text-[#121622]">${formatNum(physE.avg_power_watts, 0)} W</div>
                </div>
              </div>
              <p class="text-[#475569] leading-relaxed">Bu ayki elektrik tüketiminiz, 10 W'lık tek bir LED ampulü yaklaşık <strong class="text-[#121622]">${formatNum(physE.led_10w_hours, 0)} saat</strong> aralıksız yakmaya eşdeğer enerjiye karşılık gelir.</p>
            ` : '<p class="text-[#5b6476]">Elektrik verisi girildiğinde fiziksel karşılık hesaplanır.</p>'}
          </div>
          <div class="soft-bubble bubble-tint-water p-5 space-y-2.5">
            <div class="font-extrabold text-[#0369a1] flex items-center gap-1.5"><i data-lucide="droplets" class="w-4 h-4"></i> Su Hacmi ve Kütlesi (1 m³ = 1000 L)</div>
            ${physW?.available ? `
              <div class="grid grid-cols-2 gap-2.5 pt-1">
                <div class="bg-white/85 p-3 rounded-2xl border border-white shadow-xs">
                  <div class="text-[10px] font-semibold text-[#5b6476]">Toplam Hacim / Kütle</div>
                  <div class="font-extrabold text-sm num-tabular text-[#121622]">${formatNum(physW.liters, 0)} L <span class="text-[10px] font-normal">(≈${formatNum(physW.mass_kg, 0)} kg)</span></div>
                </div>
                <div class="bg-white/85 p-3 rounded-2xl border border-white shadow-xs">
                  <div class="text-[10px] font-semibold text-[#5b6476]">Günlük Ortalama</div>
                  <div class="font-extrabold text-sm num-tabular text-[#121622]">${formatNum(physW.daily_liters, 0)} L/gün</div>
                </div>
              </div>
              <p class="text-[#475569] leading-relaxed">Bu miktar yaklaşık <strong class="text-[#121622]">${formatNum(physW.carboys_19l, 0)} adet 19 L damacana</strong> veya ortalama <strong class="text-[#121622]">${formatNum(physW.showers_50l, 0)} duş</strong> hacmine denktir (yaklaşık benzetme).</p>
            ` : '<p class="text-[#5b6476]">Su verisi girildiğinde hacim karşılığı hesaplanır.</p>'}
          </div>
        </div>
      </div>

      <!-- Hedef Takibi & Enerji/Su Dağılım Çubukları -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="paper-card p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-[#121622]">Aylık Hedef Takibi (Bütçe / Kademe Sınırı)</h3>
            <span class="text-[11px] font-semibold text-[#5b6476]">Sınırı aşmadan kontrol et</span>
          </div>
          <form id="py-goals-form" class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label for="g-elec" class="block text-[10px] font-semibold text-[#5b6476] mb-1">Elektrik Hedefi (kWh)</label>
              <input id="g-elec" type="number" step="1" min="1" value="${state.elec_goal_kwh ?? ''}" placeholder="Örn: 240" class="paper-input w-full px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label for="g-water" class="block text-[10px] font-semibold text-[#5b6476] mb-1">Su Hedefi (m³)</label>
              <input id="g-water" type="number" step="0.5" min="0.5" value="${state.water_goal_m3 ?? ''}" placeholder="Örn: 10" class="paper-input w-full px-3 py-1.5 text-xs" />
            </div>
            <div class="col-span-2 sm:col-span-1 flex items-end">
              <button type="submit" class="w-full py-2 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition">Hedefi Kaydet</button>
            </div>
          </form>
          <div class="space-y-3 text-xs pt-1">
            ${cur.elec_goal?.has_goal ? `
              <div class="soft-bubble bubble-tint-elec p-3.5">
                <div class="flex justify-between mb-1.5">
                  <span class="font-bold text-[#121622]">Elektrik (${formatNum(cur.elec_kwh, 1)} / ${formatNum(cur.elec_goal.target, 1)} kWh)</span>
                  <strong class="${cur.elec_goal.exceeded ? 'text-[#e11d48]' : 'text-[#059669]'}">%${formatNum(cur.elec_goal.percent, 1)} ${cur.elec_goal.exceeded ? '(Aşıldı)' : '(Hedef içinde)'}</strong>
                </div>
                <div class="h-2.5 rounded-full bg-white/80 overflow-hidden"><div style="width:${Math.min(100, cur.elec_goal.percent)}%" class="h-full rounded-full ${cur.elec_goal.exceeded ? 'bg-[#e11d48]' : 'bg-gradient-to-r from-[#ffad49] to-[#ff6b43]'} transition-all duration-500"></div></div>
              </div>
            ` : '<p class="text-[11px] text-[#5b6476]">Elektrik hedefi tanımlanmadı.</p>'}
            ${cur.water_goal?.has_goal ? `
              <div class="soft-bubble bubble-tint-water p-3.5">
                <div class="flex justify-between mb-1.5">
                  <span class="font-bold text-[#121622]">Su (${formatNum(cur.water_m3, 1)} / ${formatNum(cur.water_goal.target, 1)} m³)</span>
                  <strong class="${cur.water_goal.exceeded ? 'text-[#e11d48]' : 'text-[#059669]'}">%${formatNum(cur.water_goal.percent, 1)} ${cur.water_goal.exceeded ? '(Aşıldı)' : '(Hedef içinde)'}</strong>
                </div>
                <div class="h-2.5 rounded-full bg-white/80 overflow-hidden"><div style="width:${Math.min(100, cur.water_goal.percent)}%" class="h-full rounded-full ${cur.water_goal.exceeded ? 'bg-[#e11d48]' : 'bg-gradient-to-r from-[#53dcfe] to-[#249ef8]'} transition-all duration-500"></div></div>
              </div>
            ` : '<p class="text-[11px] text-[#5b6476]">Su hedefi tanımlanmadı.</p>'}
          </div>
        </div>

        <div class="paper-card p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-[#121622]">Cihaz &amp; Bekleme Yükü Dağılımı</h3>
            <button id="btn-goto-app" type="button" class="text-[11px] font-extrabold text-[#2563eb] hover:underline">Cihazları Düzenle →</button>
          </div>
          <div class="space-y-4">
            <div>
              <div class="text-xs font-extrabold text-[#c2410c] mb-1.5">Elektrik Dağılımı (Sayaç: ${formatNum(cur.elec_kwh, 1)} kWh)</div>
              ${renderSankeyBar(state.sankey_elec, 'kWh', '#ff7b47')}
            </div>
            <div>
              <div class="text-xs font-extrabold text-[#0284c7] mb-1.5">Su Dağılımı (Sayaç: ${formatNum(cur.water_m3, 2)} m³)</div>
              ${renderSankeyBar(state.sankey_water, 'm³', '#249ef8')}
            </div>
          </div>
        </div>
      </div>

      <!-- Ayrı Tüketim Grafikleri -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="paper-card p-6">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-extrabold text-[#121622]">Aylık Elektrik Tüketimi</h3>
            <span class="px-2.5 py-0.5 rounded-full bubble-tint-elec text-[11px] font-extrabold text-[#c2410c]">Birim: kWh</span>
          </div>
          <div class="relative h-64"><canvas id="ch-elec"></canvas></div>
        </div>
        <div class="paper-card p-6">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-extrabold text-[#121622]">Aylık Su Tüketimi</h3>
            <span class="px-2.5 py-0.5 rounded-full bubble-tint-water text-[11px] font-extrabold text-[#0369a1]">Birim: m³</span>
          </div>
          <div class="relative h-64"><canvas id="ch-water"></canvas></div>
        </div>
      </div>
    `;

    shouldPlayIntroFlow = false;
    const flowCardEl = document.getElementById('intro-flow-card');
    if (window.EnerjiFloorplan && flowCardEl) {
      window.EnerjiFloorplan.bindHomeStageEvents(flowCardEl, {
        onOpenRoom: (rm) => openRoomExplorerModal(rm),
        onOpenMeters: () => switchTab('consumption'),
        onScrollToBills: scrollToUtilityCards,
        onViewModeChange: () => {
          renderOverview();
          if (window.lucide) window.lucide.createIcons();
        },
      });
    } else {
      document.getElementById('btn-open-rooms')?.addEventListener('click', () => openRoomExplorerModal('Salon'));
    }
    const toggleEvimRooms = () => {
      evimRoomsOpen = !evimRoomsOpen;
      if (evimRoomsOpen) shouldPlayIntroFlow = true;
      renderOverview();
      if (window.lucide) window.lucide.createIcons();
    };
    document.getElementById('btn-toggle-evim-rooms')?.addEventListener('click', toggleEvimRooms);
    document.getElementById('btn-toggle-evim-rooms-pill')?.addEventListener('click', toggleEvimRooms);
    document.getElementById('btn-enter-actual-bill')?.addEventListener('click', () => switchTab('consumption'));

    document.getElementById('rcpt-pay')?.addEventListener('click', () => openBillPayModal(cur.month_key));
    document.getElementById('rcpt-paid')?.addEventListener('click', () => {
      const paid = findBillPayment(cur.month_key);
      if (paid) openBillReceipt(paid);
    });
    document.getElementById('rcpt-go-usage')?.addEventListener('click', () => switchTab('consumption'));
    document.getElementById('rcpt-go-scen')?.addEventListener('click', () => switchTab('scenarios'));
    document.getElementById('btn-goto-app')?.addEventListener('click', () => switchTab('appliances'));
    document.getElementById('hb-elec')?.addEventListener('click', scrollToUtilityCards);
    document.getElementById('hb-water')?.addEventListener('click', scrollToUtilityCards);
    document.getElementById('ov-month-select')?.addEventListener('change', (e) => {
      selectedMonthKey = e.target.value;
      fetchState(selectedMonthKey);
    });
    document.getElementById('py-goals-form').onsubmit = async (e) => {
      e.preventDefault();
      const res = await fetch('/api/settings/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          elec_goal_kwh: document.getElementById('g-elec').value,
          water_goal_m3: document.getElementById('g-water').value,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.detail || 'Hedef kaydedilemedi.', true);
        return;
      }
      showToast('Aylık hedefler güncellendi.');
      fetchState(selectedMonthKey);
    };

    const asc = [...recs].reverse();
    if (charts.elec) charts.elec.destroy();
    if (charts.water) charts.water.destroy();

    if (window.Chart) {
      charts.elec = new Chart(document.getElementById('ch-elec'), {
        type: 'bar',
        data: {
          labels: asc.map(r => formatMonthLabel(r.month_key)),
          datasets: [{
            label: 'Elektrik (kWh)',
            data: asc.map(r => r.elec_kwh ?? 0),
            backgroundColor: asc.map(r => r.month_key === cur.month_key ? '#ff7b47' : '#ffc5a1'),
            borderRadius: 10,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `${formatNum(ctx.parsed.y, 2)} kWh`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              title: { display: true, text: 'Elektrik (kWh)', font: { size: 11, weight: 'bold' } },
            },
          },
        },
      });

      charts.water = new Chart(document.getElementById('ch-water'), {
        type: 'bar',
        data: {
          labels: asc.map(r => formatMonthLabel(r.month_key)),
          datasets: [{
            label: 'Su (m³)',
            data: asc.map(r => r.water_m3 ?? 0),
            backgroundColor: asc.map(r => r.month_key === cur.month_key ? '#249ef8' : '#9edeff'),
            borderRadius: 10,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `${formatNum(ctx.parsed.y, 2)} m³`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              title: { display: true, text: 'Su (m³)', font: { size: 11, weight: 'bold' } },
            },
          },
        },
      });
    }

    collapseOverviewDetails();
  }

  // Evim: yalnızca fatura özeti görünür, diğer analizler "Ayrıntılı analizi göster" ile açılır
  function setOverviewDetailsOpen(open) {
    overviewDetailsOpen = open;
    const box = document.getElementById('overview-details');
    const btn = document.getElementById('overview-details-btn');
    if (box) box.classList.toggle('hidden', !open);
    if (btn) btn.textContent = open ? 'Ayrıntıları gizle ▲' : `Ayrıntılı analizi göster (${box ? box.children.length : 0} bölüm) ▼`;
    if (open) window.dispatchEvent(new Event('resize'));
  }

  function collapseOverviewDetails() {
    const el = document.getElementById('panel-overview');
    if (!el || document.getElementById('overview-details')) return;
    const kids = [...el.children];
    if (kids.length < 3) return;
    const details = document.createElement('div');
    details.id = 'overview-details';
    details.className = 'overview-details';
    kids.slice(1).forEach((k) => details.appendChild(k));
    const toggle = document.createElement('div');
    toggle.className = 'overview-details-toggle';
    toggle.innerHTML = '<button id="overview-details-btn" type="button"></button>';
    el.append(toggle, details);
    toggle.querySelector('button').addEventListener('click', () => setOverviewDetailsOpen(!overviewDetailsOpen));
    setOverviewDetailsOpen(overviewDetailsOpen);
  }

  function scrollToUtilityCards() {
    setOverviewDetailsOpen(true);
    document.getElementById('ov-utility-cards')?.scrollIntoView({ behavior: 'smooth' });
  }

  // ---------- 2. SAYAÇ & FATURALAR ----------
  function renderConsumption() {
    const el = document.getElementById('panel-consumption');
    const editing = editingRecordId ? (state.records || []).find(r => r.id === editingRecordId) : null;
    const defMonth = editing?.month_key || new Date().toISOString().slice(0, 7);
    const eMode = editing?.elec_input_mode || 'meter';
    const wMode = editing?.water_input_mode || 'meter';

    el.innerHTML = `
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl">${editing ? `Dönemi Düzenle (${esc(formatMonthLabel(editing.month_key))})` : 'Yeni Tüketim & Fatura Dönemi Ekle'}</h2>
            <p class="text-xs text-[#617077]">Sayaç başlangıç/bitiş okumalarını veya doğrudan toplam tüketimi (kWh / m³) girebilirsiniz.</p>
          </div>
          ${editing ? `<button id="rec-cancel-edit" type="button" class="px-4 py-1.5 rounded-full border border-[#cbd5e1] bg-white text-xs font-bold hover:bg-[#f1f5f9]">Düzenlemeyi İptal Et</button>` : ''}
        </div>

        <form id="py-rec-form" class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label for="f-month" class="block text-xs font-bold mb-1">Dönem (Ay)</label>
              <input id="f-month" type="month" required class="paper-input w-full px-3 py-2 text-sm" value="${esc(defMonth)}" />
            </div>
            <div>
              <label for="f-start" class="block text-xs font-bold mb-1">Dönem Başlangıç Tarihi</label>
              <input id="f-start" type="date" class="paper-input w-full px-3 py-2 text-sm" value="${esc(editing?.start_date || '')}" />
            </div>
            <div>
              <label for="f-end" class="block text-xs font-bold mb-1">Dönem Bitiş Tarihi</label>
              <input id="f-end" type="date" class="paper-input w-full px-3 py-2 text-sm" value="${esc(editing?.end_date || '')}" />
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <!-- Elektrik Kutusu -->
            <div class="soft-bubble bubble-tint-elec p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-sm font-extrabold text-[#c2410c] inline-flex items-center gap-1.5"><i data-lucide="zap" class="w-4 h-4"></i> Elektrik (kWh)</span>
                <div class="seg-toggle" role="group" aria-label="Elektrik giriş modu">
                  <button type="button" data-emode="meter" class="${eMode === 'meter' ? 'active' : ''}">Sayaç Okuma</button>
                  <button type="button" data-emode="direct" class="${eMode === 'direct' ? 'active' : ''}">Doğrudan kWh</button>
                </div>
              </div>
              <input type="hidden" id="f-emode" value="${esc(eMode)}" />
              <div id="e-meter-fields" class="grid grid-cols-2 gap-3 ${eMode === 'meter' ? '' : 'hidden'}">
                <div>
                  <label for="f-estart" class="block text-[11px] font-semibold text-[#5b6476] mb-1">İlk Okuma (kWh)</label>
                  <input id="f-estart" type="number" step="0.1" min="0" placeholder="Örn: 12610" value="${esc(editing?.elec_start ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="f-eend" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Son Okuma (kWh)</label>
                  <input id="f-eend" type="number" step="0.1" min="0" placeholder="Örn: 12895" value="${esc(editing?.elec_end ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
              </div>
              <div id="e-direct-fields" class="${eMode === 'direct' ? '' : 'hidden'}">
                <label for="f-ekwh" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Toplam Elektrik Tüketimi (kWh)</label>
                <input id="f-ekwh" type="number" step="0.1" min="0" placeholder="Örn: 285" value="${esc(editing?.elec_direct_kwh ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div id="e-preview" class="text-[11px] font-semibold text-[#5b6476]"></div>
              <div class="grid grid-cols-2 gap-3 pt-2 border-t border-white/75">
                <div>
                  <label for="f-ebill" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Gerçekleşen Fatura (opsiyonel)</label>
                  <input id="f-ebill" type="number" step="0.01" min="0" placeholder="Örn: 798" value="${esc(editing?.actual_elec_bill ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="f-edue" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Son Ödeme Tarihi</label>
                  <input id="f-edue" type="date" value="${esc(editing?.elec_due_date || '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
              </div>
            </div>

            <!-- Su Kutusu -->
            <div class="soft-bubble bubble-tint-water p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-sm font-extrabold text-[#0369a1] inline-flex items-center gap-1.5"><i data-lucide="droplets" class="w-4 h-4"></i> Su (m³)</span>
                <div class="seg-toggle" role="group" aria-label="Su giriş modu">
                  <button type="button" data-wmode="meter" class="${wMode === 'meter' ? 'active' : ''}">Sayaç Okuma</button>
                  <button type="button" data-wmode="direct" class="${wMode === 'direct' ? 'active' : ''}">Doğrudan m³</button>
                </div>
              </div>
              <input type="hidden" id="f-wmode" value="${esc(wMode)}" />
              <div id="w-meter-fields" class="grid grid-cols-2 gap-3 ${wMode === 'meter' ? '' : 'hidden'}">
                <div>
                  <label for="f-wstart" class="block text-[11px] font-semibold text-[#5b6476] mb-1">İlk Okuma (m³)</label>
                  <input id="f-wstart" type="number" step="0.1" min="0" placeholder="Örn: 433" value="${esc(editing?.water_start ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="f-wend" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Son Okuma (m³)</label>
                  <input id="f-wend" type="number" step="0.1" min="0" placeholder="Örn: 446" value="${esc(editing?.water_end ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
              </div>
              <div id="w-direct-fields" class="${wMode === 'direct' ? '' : 'hidden'}">
                <label for="f-wm3" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Toplam Su Tüketimi (m³)</label>
                <input id="f-wm3" type="number" step="0.1" min="0" placeholder="Örn: 13" value="${esc(editing?.water_direct_m3 ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div id="w-preview" class="text-[11px] font-semibold text-[#5b6476]"></div>
              <div class="grid grid-cols-2 gap-3 pt-2 border-t border-white/75">
                <div>
                  <label for="f-wbill" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Gerçekleşen Fatura (opsiyonel)</label>
                  <input id="f-wbill" type="number" step="0.01" min="0" placeholder="Örn: 360" value="${esc(editing?.actual_water_bill ?? '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="f-wdue" class="block text-[11px] font-semibold text-[#5b6476] mb-1">Son Ödeme Tarihi</label>
                  <input id="f-wdue" type="date" value="${esc(editing?.water_due_date || '')}" class="paper-input w-full px-3 py-2 text-sm" />
                </div>
              </div>
            </div>
          </div>

          <div id="rec-form-error" class="hidden p-3 rounded-2xl bg-[#fff1f2] border border-[#fecdd3] text-xs font-semibold text-[#9f1239]"></div>

          <button type="submit" class="w-full sm:w-auto px-7 py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-sm font-extrabold shadow-sm hover:opacity-95 transition">
            ${editing ? 'Değişiklikleri Kaydet' : 'Dönemi SQLite Veritabanına Kaydet'}
          </button>
        </form>
      </div>

      <!-- Kayıt Listesi -->
      <div class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-base font-extrabold text-[#121622]">Geçmiş Dönem Kayıtları (${(state.enriched_records || []).length})</h3>
          <span class="text-[11px] text-[#5b6476]">Tahminler mevcut aktif tarifeyle, gerçekleşen tutarlar ise girdiğiniz fatura tutarıyla gösterilir.</span>
        </div>
        ${(state.enriched_records || []).length === 0 ? `
          <div class="soft-bubble bubble-tint-atlas p-6 text-center text-xs text-[#5b6476]">Henüz kayıtlı dönem yok. Yukarıdaki formdan ilk ayınızı ekleyin.</div>
        ` : `
          <div class="table-wrap">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[#e2e8f0] text-[#5b6476]">
                  <th class="py-2.5 pr-3">Dönem</th>
                  <th class="py-2.5 px-3">Elektrik (kWh)</th>
                  <th class="py-2.5 px-3">Elektrik Tahmin / Gerçek</th>
                  <th class="py-2.5 px-3">Su (m³)</th>
                  <th class="py-2.5 px-3">Su Tahmin / Gerçek</th>
                  <th class="py-2.5 pl-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#e2e8f0]">
                ${(state.enriched_records || []).map(r => `
                  <tr class="hover:bg-[#f8fafc]">
                    <td class="py-3 pr-3 font-bold whitespace-nowrap">
                      <div>${esc(formatMonthLabel(r.month_key))} ${r.is_demo ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#78350f] text-[10px]">Demo</span>' : ''}</div>
                      <div class="text-[10px] font-normal text-[#5b6476]">${r.start_date && r.end_date ? `${esc(r.start_date)} → ${esc(r.end_date)}` : `${r.period_days || 30} gün`}</div>
                    </td>
                    <td class="py-3 px-3 num-tabular font-bold text-[#c2410c]">${formatNum(r.elec_kwh, 2)} kWh</td>
                    <td class="py-3 px-3 num-tabular">
                      <div>Tahmin: <strong>${r.elec_estimate?.status === 'ok' ? formatMoney(r.elec_estimate.total, r.elec_estimate.currency) : '—'}</strong></div>
                      <div class="text-[11px] text-[#059669] font-semibold">Gerçek: ${r.actual_elec_bill !== '' && r.actual_elec_bill != null ? formatMoney(r.actual_elec_bill, r.elec_estimate?.currency || 'TRY') : 'Girilmedi'}</div>
                    </td>
                    <td class="py-3 px-3 num-tabular font-bold text-[#0284c7]">${formatNum(r.water_m3, 2)} m³</td>
                    <td class="py-3 px-3 num-tabular">
                      <div>Tahmin: <strong>${r.water_estimate?.status === 'ok' ? formatMoney(r.water_estimate.total, r.water_estimate.currency) : '—'}</strong></div>
                      <div class="text-[11px] text-[#059669] font-semibold">Gerçek: ${r.actual_water_bill !== '' && r.actual_water_bill != null ? formatMoney(r.actual_water_bill, r.water_estimate?.currency || 'TRY') : 'Girilmedi'}</div>
                    </td>
                    <td class="py-3 pl-3 text-right whitespace-nowrap space-x-2">
                      <button type="button" data-edit-rec="${esc(r.id)}" class="text-[#2563eb] font-bold hover:underline">Düzenle</button>
                      <button type="button" data-del-rec="${esc(r.id)}" class="text-[#e11d48] font-bold hover:underline">Sil</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    const updateMeterPreviews = () => {
      const em = document.getElementById('f-emode').value;
      const ePrev = document.getElementById('e-preview');
      if (em === 'meter') {
        const s = parseFloat(document.getElementById('f-estart').value);
        const en = parseFloat(document.getElementById('f-eend').value);
        if (!Number.isNaN(s) && !Number.isNaN(en)) {
          ePrev.innerHTML = en < s
            ? `<span class="text-[#e11d48]">Hata: Son okuma (${en}) ilk okumadan (${s}) küçük olamaz.</span>`
            : `<span class="text-[#059669]">Hesaplanan elektrik tüketimi: <strong>${formatNum(en - s, 2)} kWh</strong></span>`;
        } else {
          ePrev.textContent = 'İlk ve son sayaç değerini girin; tüketim otomatik hesaplanır.';
        }
      } else {
        ePrev.textContent = 'Faturanızda yazan toplam kWh tüketimini doğrudan girin.';
      }

      const wm = document.getElementById('f-wmode').value;
      const wPrev = document.getElementById('w-preview');
      if (wm === 'meter') {
        const s = parseFloat(document.getElementById('f-wstart').value);
        const en = parseFloat(document.getElementById('f-wend').value);
        if (!Number.isNaN(s) && !Number.isNaN(en)) {
          wPrev.innerHTML = en < s
            ? `<span class="text-[#e11d48]">Hata: Son okuma (${en}) ilk okumadan (${s}) küçük olamaz.</span>`
            : `<span class="text-[#059669]">Hesaplanan su tüketimi: <strong>${formatNum(en - s, 2)} m³</strong> (${formatNum((en - s) * 1000, 0)} Litre)</span>`;
        } else {
          wPrev.textContent = 'İlk ve son su sayacı değerini girin; m³ otomatik hesaplanır.';
        }
      } else {
        wPrev.textContent = 'Faturanızda yazan toplam m³ tüketimini doğrudan girin.';
      }
    };

    el.querySelectorAll('[data-emode]').forEach(btn => {
      btn.onclick = () => {
        const mode = btn.dataset.emode;
        document.getElementById('f-emode').value = mode;
        el.querySelectorAll('[data-emode]').forEach(b => b.classList.toggle('active', b.dataset.emode === mode));
        document.getElementById('e-meter-fields').classList.toggle('hidden', mode !== 'meter');
        document.getElementById('e-direct-fields').classList.toggle('hidden', mode !== 'direct');
        updateMeterPreviews();
      };
    });
    el.querySelectorAll('[data-wmode]').forEach(btn => {
      btn.onclick = () => {
        const mode = btn.dataset.wmode;
        document.getElementById('f-wmode').value = mode;
        el.querySelectorAll('[data-wmode]').forEach(b => b.classList.toggle('active', b.dataset.wmode === mode));
        document.getElementById('w-meter-fields').classList.toggle('hidden', mode !== 'meter');
        document.getElementById('w-direct-fields').classList.toggle('hidden', mode !== 'direct');
        updateMeterPreviews();
      };
    });

    ['f-estart', 'f-eend', 'f-wstart', 'f-wend'].forEach(id => {
      const inp = document.getElementById(id);
      if (inp) inp.oninput = updateMeterPreviews;
    });
    updateMeterPreviews();

    if (editing) {
      document.getElementById('rec-cancel-edit').onclick = () => {
        editingRecordId = null;
        renderConsumption();
        if (window.lucide) window.lucide.createIcons();
      };
    }

    document.getElementById('py-rec-form').onsubmit = async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('rec-form-error');
      errBox.classList.add('hidden');
      const payload = {
        id: editingRecordId || undefined,
        month_key: document.getElementById('f-month').value,
        start_date: document.getElementById('f-start').value,
        end_date: document.getElementById('f-end').value,
        elec_input_mode: document.getElementById('f-emode').value,
        elec_start: document.getElementById('f-estart').value,
        elec_end: document.getElementById('f-eend').value,
        elec_direct_kwh: document.getElementById('f-ekwh').value,
        actual_elec_bill: document.getElementById('f-ebill').value,
        elec_due_date: document.getElementById('f-edue').value,
        water_input_mode: document.getElementById('f-wmode').value,
        water_start: document.getElementById('f-wstart').value,
        water_end: document.getElementById('f-wend').value,
        water_direct_m3: document.getElementById('f-wm3').value,
        actual_water_bill: document.getElementById('f-wbill').value,
        water_due_date: document.getElementById('f-wdue').value,
      };
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        errBox.textContent = err.detail || 'Kayıt doğrulanamadı.';
        errBox.classList.remove('hidden');
        showToast(err.detail || 'Giriş hatası.', true);
        return;
      }
      editingRecordId = null;
      selectedMonthKey = payload.month_key;
      showToast('Tüketim kaydı SQLite veritabanına kaydedildi.');
      fetchState(selectedMonthKey);
    };

    el.querySelectorAll('[data-edit-rec]').forEach(btn => {
      btn.onclick = () => {
        editingRecordId = btn.dataset.editRec;
        renderConsumption();
        if (window.lucide) window.lucide.createIcons();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
    el.querySelectorAll('[data-del-rec]').forEach(btn => {
      btn.onclick = async () => {
        await fetch(`/api/records/${encodeURIComponent(btn.dataset.delRec)}`, { method: 'DELETE' });
        if (editingRecordId === btn.dataset.delRec) editingRecordId = null;
        showToast('Kayıt silindi.');
        fetchState();
      };
    });
  }

  // ---------- 3. FİYAT & TARİFELER ----------
  function renderTariffs() {
    const el = document.getElementById('panel-tariffs');
    const editing = editingTariffId ? (state.tariffs || []).find(t => t.id === editingTariffId) : null;
    const mode = editing?.pricing_mode || 'tiered';
    const initialTiers = (editing?.tiers && editing.tiers.length)
      ? editing.tiers
      : [{ label: '1. Kademe', up_to: 240, unit_price: '' }, { label: '2. Kademe (Sınırsız)', up_to: '', unit_price: '' }];
    const initialSlots = (editing?.time_slots && editing.time_slots.length)
      ? editing.time_slots
      : [
          { name: 'Gündüz', share_percent: 45, unit_price: '' },
          { name: 'Puant', share_percent: 30, unit_price: '' },
          { name: 'Gece', share_percent: 25, unit_price: '' },
        ];
    const initialExtras = editing?.extra_fees || [];

    const defaultCountry = editing?.country || prefillTariffCountry || 'Türkiye';
    const todayIso = new Date().toISOString().slice(0, 10);

    el.innerHTML = `
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl">${editing ? 'Tarifeyi Düzenle' : 'Yeni Tarife Ekle'}</h2>
            <p class="text-xs text-[#617077]">Gerçek fiyatları uygulama uydurmaz; faturanızdaki veya resmî kurumdaki tarife bilgilerini buraya girebilirsiniz.</p>
          </div>
          ${editing ? `<button id="tf-cancel-edit" type="button" class="px-4 py-1.5 rounded-full border border-[#cbd5e1] bg-white text-xs font-bold hover:bg-[#f1f5f9]">İptal Et</button>` : ''}
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="font-bold text-[#5b6476]">Hızlı Şehir Koordinatı Doldur (opsiyonel):</span>
          ${CITY_PRESETS.map((c, idx) => `<button type="button" data-city-preset="${idx}" class="px-3 py-1 rounded-full bg-[#eef2ff] hover:bg-[#dbeafe] text-[#1e40af] text-[11px] font-bold transition">${esc(c.city)}</button>`).join('')}
        </div>

        <form id="py-tf-form" class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="sm:col-span-2">
              <label for="tf-name" class="block text-xs font-bold mb-1">Tarife Adı *</label>
              <input id="tf-name" required value="${esc(editing?.name || '')}" placeholder="Örn: Mesken Kademeli Elektrik 2026" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-util" class="block text-xs font-bold mb-1">Hizmet Türü *</label>
              <select id="tf-util" class="paper-input w-full px-3 py-2 text-sm">
                <option value="electricity" ${(editing?.utility || 'electricity') === 'electricity' ? 'selected' : ''}>Elektrik (kWh)</option>
                <option value="water" ${editing?.utility === 'water' ? 'selected' : ''}>Su (m³)</option>
              </select>
            </div>
            <div>
              <label for="tf-sub" class="block text-xs font-bold mb-1">Abone Türü</label>
              <input id="tf-sub" value="${esc(editing?.subscriber_type || 'Mesken')}" placeholder="Mesken / Ticarethane" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-country" class="block text-xs font-bold mb-1">Ülke *</label>
              <input id="tf-country" required value="${esc(defaultCountry)}" placeholder="Türkiye" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-city" class="block text-xs font-bold mb-1">Şehir / Bölge</label>
              <input id="tf-city" value="${esc(editing?.city || editing?.region || '')}" placeholder="Örn: İstanbul" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-cur" class="block text-xs font-bold mb-1">Para Birimi *</label>
              <input id="tf-cur" required value="${esc(editing?.currency || 'TRY')}" placeholder="TRY / EUR / USD" class="paper-input w-full px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label for="tf-fixed" class="block text-xs font-bold mb-1">Aylık Sabit Ücret</label>
              <input id="tf-fixed" type="number" step="0.01" min="0" value="${esc(editing?.fixed_fee ?? 0)}" placeholder="0" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
          </div>

          <!-- Fiyatlandırma Modu -->
          <div class="soft-bubble bubble-tint-atlas p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-[#121622]">Fiyatlandırma Yöntemi</span>
              <div class="seg-toggle" role="group" aria-label="Tarife fiyatlandırma modu">
                <button type="button" data-pmode="flat" class="${mode === 'flat' ? 'active' : ''}">Tek Zamanlı</button>
                <button type="button" data-pmode="tiered" class="${mode === 'tiered' ? 'active' : ''}">Kademeli</button>
                <button type="button" data-pmode="tou" class="${mode === 'tou' ? 'active' : ''}">Çok Zamanlı</button>
              </div>
              <input type="hidden" id="tf-pmode" value="${esc(mode)}" />
            </div>

            <div id="pm-flat" class="${mode === 'flat' ? '' : 'hidden'}">
              <label for="tf-flat-price" class="block text-xs font-bold mb-1">Birim Fiyat (1 kWh veya 1 m³ başına)</label>
              <input id="tf-flat-price" type="number" step="0.0001" min="0" value="${esc(editing?.flat_unit_price ?? '')}" placeholder="Örn: 2.59" class="paper-input w-full sm:w-64 px-3 py-2 text-sm" />
            </div>

            <div id="pm-tiered" class="${mode === 'tiered' ? '' : 'hidden'} space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-[11px] text-[#5b6476]">Son kademenin üst sınırını boş bırakırsanız o kademe sınırsız kabul edilir.</span>
                <button id="btn-add-tier" type="button" class="px-3 py-1 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#7c5cff] text-white text-[11px] font-bold shadow-xs">+ Kademe Ekle</button>
              </div>
              <div id="tiers-container" class="space-y-2"></div>
            </div>

            <div id="pm-tou" class="${mode === 'tou' ? '' : 'hidden'} space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-[#5b6476]">Zaman dilimlerinin kullanım yüzdeleri toplamı <strong>%100</strong> olmalıdır. <span id="tou-sum-badge" class="ml-1 font-bold"></span></span>
                <button id="btn-add-slot" type="button" class="px-3 py-1 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#7c5cff] text-white text-[11px] font-bold shadow-xs">+ Dilim Ekle</button>
              </div>
              <div id="slots-container" class="space-y-2"></div>
            </div>
          </div>

          <!-- Ek Ücret / Vergi Kalemleri -->
          <div class="soft-bubble bubble-tint-mint p-5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-extrabold text-[#121622]">Ek Ücret ve Vergi Kalemleri (Opsiyonel)</div>
                <div class="text-[11px] text-[#5b6476]">Kullanıcı girmedikçe hiçbir vergi (KDV, BTV, ÇTV vb.) otomatik varsayılmaz.</div>
              </div>
              <button id="btn-add-extra" type="button" class="px-3.5 py-1 rounded-full bg-white/95 border border-[#86efac] text-[#047857] text-[11px] font-extrabold hover:bg-white transition">+ Vergi / Ek Ücret Ekle</button>
            </div>
            <div id="extras-container" class="space-y-2"></div>
          </div>

          <!-- Geçerlilik, Kaynak ve Harita Koordinatları -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label for="tf-vfrom" class="block text-xs font-bold mb-1">Geçerlilik Başlangıç</label>
              <input id="tf-vfrom" type="date" value="${esc(editing?.valid_from || '')}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-vto" class="block text-xs font-bold mb-1">Geçerlilik Bitiş</label>
              <input id="tf-vto" type="date" value="${esc(editing?.valid_to || '')}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-updated" class="block text-xs font-bold mb-1">Son Güncelleme</label>
              <input id="tf-updated" type="date" value="${esc(editing?.last_updated || todayIso)}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-lat" class="block text-xs font-bold mb-1">Enlem (Harita için)</label>
              <input id="tf-lat" type="number" step="0.0001" value="${esc(editing?.latitude ?? '')}" placeholder="41.0082" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="tf-lng" class="block text-xs font-bold mb-1">Boylam (Harita için)</label>
              <input id="tf-lng" type="number" step="0.0001" value="${esc(editing?.longitude ?? '')}" placeholder="28.9784" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div class="sm:col-span-2 lg:col-span-5">
              <label for="tf-src" class="block text-xs font-bold mb-1">Resmî Kaynak Bağlantısı (https://...)</label>
              <input id="tf-src" type="url" value="${esc(editing?.source_url || '')}" placeholder="https://www.epdk.gov.tr/..." class="paper-input w-full px-3 py-2 text-sm" />
            </div>
          </div>

          <div id="tf-form-error" class="hidden p-3 rounded-2xl bg-[#fff1f2] border border-[#fecdd3] text-xs font-semibold text-[#9f1239]"></div>

          <button type="submit" class="w-full sm:w-auto px-7 py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-sm font-extrabold shadow-sm hover:opacity-95 transition">
            ${editing ? 'Tarife Değişikliklerini Kaydet' : 'Tarifeyi Kaydet'}
          </button>
        </form>
      </div>

      <!-- Kayıtlı Tarifeler -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${(state.tariffs || []).length === 0 ? `
          <div class="paper-card p-6 md:col-span-2 text-center text-xs text-[#5b6476]">Henüz kayıtlı tarife yok. Yukarıdaki formdan kendi elektrik ve su tarifelerinizi ekleyin.</div>
        ` : (state.tariffs || []).map(t => {
          const isElec = t.utility === 'electricity';
          const isActive = isElec ? state.active_elec_tariff_id === t.id : state.active_water_tariff_id === t.id;
          const expired = t.valid_to && t.valid_to < todayIso;
          const modeLabel = t.pricing_mode === 'tiered'
            ? `Kademeli (${(t.tiers || []).length} kademe)`
            : t.pricing_mode === 'tou'
              ? `Çok Zamanlı (${(t.time_slots || []).length} dilim)`
              : `Tek Zamanlı (${formatNum(t.flat_unit_price, 3)} ${t.currency})`;
          return `
            <article class="paper-card p-5 space-y-3 ${isActive ? 'ring-2 ring-[#2b86ff]' : ''}">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${isElec ? 'bubble-tint-elec text-[#c2410c]' : 'bubble-tint-water text-[#0369a1]'}">${isElec ? '⚡ Elektrik' : '💧 Su'}</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#f1f5f9] text-[#475569] text-[10px] font-bold">${esc(t.subscriber_type || 'Mesken')}</span>
                    ${t.is_demo ? '<span class="px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-bold">Demo</span>' : ''}
                    ${isActive ? '<span class="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#22c78a] to-[#10b981] text-white text-[10px] font-extrabold">Aktif Ev Tarifesi ✓</span>' : ''}
                    ${expired ? '<span class="px-2 py-0.5 rounded-full bg-[#ffe4e6] text-[#be123c] text-[10px] font-bold">Süresi Dolmuş</span>' : ''}
                  </div>
                  <h4 class="font-extrabold text-sm mt-2 text-[#121622]">${esc(t.name)}</h4>
                  <p class="text-xs text-[#5b6476]">${esc(t.country)}${t.city || t.region ? ` / ${esc(t.city || t.region)}` : ''} • <strong>${esc(t.currency)}</strong></p>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <button type="button" data-edit-tf="${esc(t.id)}" class="text-[#2563eb] font-bold hover:underline">Düzenle</button>
                  <button type="button" data-del-tf="${esc(t.id)}" class="text-[#e11d48] font-bold hover:underline">Sil</button>
                </div>
              </div>

              <div class="soft-bubble ${isElec ? 'bubble-tint-elec' : 'bubble-tint-water'} p-3.5 text-xs space-y-1">
                <div class="flex justify-between"><span class="text-[#5b6476]">Fiyat Modeli:</span><strong>${esc(modeLabel)}</strong></div>
                <div class="flex justify-between"><span class="text-[#5b6476]">Sabit Ücret:</span><strong class="num-tabular">${formatMoney(t.fixed_fee || 0, t.currency)}</strong></div>
                <div class="flex justify-between"><span class="text-[#5b6476]">Ek Vergi / Ücret:</span><strong>${(t.extra_fees || []).length ? `${t.extra_fees.length} kalem` : 'Tanımlı değil'}</strong></div>
                <div class="flex justify-between"><span class="text-[#5b6476]">Geçerlilik:</span><span>${t.valid_from || '—'} → ${t.valid_to || '—'}</span></div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                ${t.source_url ? `<a href="${esc(t.source_url)}" target="_blank" rel="noopener noreferrer" class="text-[#2563eb] underline font-semibold">Resmî Kaynak ↗</a>` : '<span class="text-[11px] text-[#5b6476]">Kaynak bağlantısı girilmedi</span>'}
                ${!isActive ? `<button type="button" data-activate-tf="${esc(t.id)}" data-activate-util="${esc(t.utility)}" class="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-[11px] font-extrabold shadow-xs hover:opacity-95 transition">Ev Tarifesi Olarak Seç</button>` : '<span class="text-[11px] font-extrabold text-[#059669]">Fatura tahminlerinde kullanılıyor</span>'}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    prefillTariffCountry = null;

    // Dynamic rows helpers
    const tiersBox = document.getElementById('tiers-container');
    const addTierRow = (t = { label: '', up_to: '', unit_price: '' }) => {
      const row = document.createElement('div');
      row.className = 'grid grid-cols-1 sm:grid-cols-12 gap-2 items-center';
      row.innerHTML = `
        <input type="text" data-k="label" value="${esc(t.label || '')}" placeholder="Kademe adı (örn: 1. Kademe)" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs" />
        <input type="number" step="0.1" min="0" data-k="up_to" value="${esc(t.up_to ?? '')}" placeholder="Üst sınır (boş = sınırsız)" class="sm:col-span-3 paper-input px-3 py-1.5 text-xs" />
        <input type="number" step="0.0001" min="0" data-k="unit_price" value="${esc(t.unit_price ?? '')}" placeholder="Birim fiyat" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs" />
        <button type="button" class="sm:col-span-1 text-xs text-[#9f1239] font-bold hover:underline">Sil</button>
      `;
      row.querySelector('button').onclick = () => row.remove();
      tiersBox.appendChild(row);
    };
    initialTiers.forEach(addTierRow);
    document.getElementById('btn-add-tier').onclick = () => addTierRow();

    const slotsBox = document.getElementById('slots-container');
    const updateTouSum = () => {
      let sum = 0;
      slotsBox.querySelectorAll('[data-k="share_percent"]').forEach(inp => { sum += parseFloat(inp.value) || 0; });
      const b = document.getElementById('tou-sum-badge');
      const ok = Math.abs(sum - 100) <= 0.5;
      b.textContent = `(Toplam: %${formatNum(sum, 1)})`;
      b.className = `ml-1 font-bold ${ok ? 'text-[#059669]' : 'text-[#e11d48]'}`;
    };
    const addSlotRow = (s = { name: '', share_percent: '', unit_price: '' }) => {
      const row = document.createElement('div');
      row.className = 'grid grid-cols-1 sm:grid-cols-12 gap-2 items-center';
      row.innerHTML = `
        <input type="text" data-k="name" value="${esc(s.name || '')}" placeholder="Dilim adı (örn: Gündüz)" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs" />
        <input type="number" step="0.5" min="0" max="100" data-k="share_percent" value="${esc(s.share_percent ?? '')}" placeholder="Pay (%)" class="sm:col-span-3 paper-input px-3 py-1.5 text-xs" />
        <input type="number" step="0.0001" min="0" data-k="unit_price" value="${esc(s.unit_price ?? '')}" placeholder="Birim fiyat" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs" />
        <button type="button" class="sm:col-span-1 text-xs text-[#9f1239] font-bold hover:underline">Sil</button>
      `;
      row.querySelector('[data-k="share_percent"]').oninput = updateTouSum;
      row.querySelector('button').onclick = () => { row.remove(); updateTouSum(); };
      slotsBox.appendChild(row);
      updateTouSum();
    };
    initialSlots.forEach(addSlotRow);
    document.getElementById('btn-add-slot').onclick = () => addSlotRow();

    const extrasBox = document.getElementById('extras-container');
    const addExtraRow = (ex = { name: '', type: 'percent_subtotal', value: '' }) => {
      const row = document.createElement('div');
      row.className = 'grid grid-cols-1 sm:grid-cols-12 gap-2 items-center';
      row.innerHTML = `
        <input type="text" data-k="name" value="${esc(ex.name || '')}" placeholder="Kalem adı (örn: KDV)" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs" />
        <select data-k="type" class="sm:col-span-4 paper-input px-3 py-1.5 text-xs">
          <option value="percent_subtotal" ${ex.type === 'percent_subtotal' ? 'selected' : ''}>Tüketim + Sabit Ücret (%)</option>
          <option value="percent_energy" ${ex.type === 'percent_energy' ? 'selected' : ''}>Yalnızca Tüketim (%)</option>
          <option value="fixed" ${ex.type === 'fixed' ? 'selected' : ''}>Sabit Tutar</option>
        </select>
        <input type="number" step="0.01" min="0" data-k="value" value="${esc(ex.value ?? '')}" placeholder="Değer" class="sm:col-span-3 paper-input px-3 py-1.5 text-xs" />
        <button type="button" class="sm:col-span-1 text-xs text-[#9f1239] font-bold hover:underline">Sil</button>
      `;
      row.querySelector('button').onclick = () => row.remove();
      extrasBox.appendChild(row);
    };
    initialExtras.forEach(addExtraRow);
    document.getElementById('btn-add-extra').onclick = () => addExtraRow();

    // Pricing mode switcher
    el.querySelectorAll('[data-pmode]').forEach(btn => {
      btn.onclick = () => {
        const pm = btn.dataset.pmode;
        document.getElementById('tf-pmode').value = pm;
        el.querySelectorAll('[data-pmode]').forEach(b => b.classList.toggle('active', b.dataset.pmode === pm));
        document.getElementById('pm-flat').classList.toggle('hidden', pm !== 'flat');
        document.getElementById('pm-tiered').classList.toggle('hidden', pm !== 'tiered');
        document.getElementById('pm-tou').classList.toggle('hidden', pm !== 'tou');
      };
    });

    // City coordinate presets
    el.querySelectorAll('[data-city-preset]').forEach(btn => {
      btn.onclick = () => {
        const p = CITY_PRESETS[Number(btn.dataset.cityPreset)];
        if (!p) return;
        document.getElementById('tf-country').value = p.country;
        document.getElementById('tf-city').value = p.city;
        document.getElementById('tf-cur').value = p.currency;
        document.getElementById('tf-lat').value = p.lat;
        document.getElementById('tf-lng').value = p.lng;
        showToast(`${p.city} konum bilgileri dolduruldu.`);
      };
    });

    if (editing) {
      document.getElementById('tf-cancel-edit').onclick = () => {
        editingTariffId = null;
        renderTariffs();
        if (window.lucide) window.lucide.createIcons();
      };
    }

    document.getElementById('py-tf-form').onsubmit = async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('tf-form-error');
      errBox.classList.add('hidden');

      const pmode = document.getElementById('tf-pmode').value;
      const tiers = [...tiersBox.children].map(r => ({
        label: r.querySelector('[data-k="label"]').value,
        up_to: r.querySelector('[data-k="up_to"]').value === '' ? null : Number(r.querySelector('[data-k="up_to"]').value),
        unit_price: r.querySelector('[data-k="unit_price"]').value,
      }));
      const slots = [...slotsBox.children].map(r => ({
        name: r.querySelector('[data-k="name"]').value,
        share_percent: r.querySelector('[data-k="share_percent"]').value,
        unit_price: r.querySelector('[data-k="unit_price"]').value,
      }));
      const extras = [...extrasBox.children].map(r => ({
        name: r.querySelector('[data-k="name"]').value,
        type: r.querySelector('[data-k="type"]').value,
        value: r.querySelector('[data-k="value"]').value,
      })).filter(x => x.value !== '');

      const payload = {
        id: editingTariffId || undefined,
        name: document.getElementById('tf-name').value,
        utility: document.getElementById('tf-util').value,
        subscriber_type: document.getElementById('tf-sub').value,
        country: document.getElementById('tf-country').value,
        city: document.getElementById('tf-city').value,
        region: document.getElementById('tf-city').value,
        currency: document.getElementById('tf-cur').value.toUpperCase(),
        fixed_fee: document.getElementById('tf-fixed').value,
        pricing_mode: pmode,
        flat_unit_price: document.getElementById('tf-flat-price').value,
        tiers,
        time_slots: slots,
        extra_fees: extras,
        valid_from: document.getElementById('tf-vfrom').value,
        valid_to: document.getElementById('tf-vto').value,
        last_updated: document.getElementById('tf-updated').value,
        latitude: document.getElementById('tf-lat').value,
        longitude: document.getElementById('tf-lng').value,
        source_url: document.getElementById('tf-src').value,
      };

      const res = await fetch('/api/tariffs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        errBox.textContent = err.detail || 'Tarife kaydedilemedi.';
        errBox.classList.remove('hidden');
        showToast(err.detail || 'Tarife hatası.', true);
        return;
      }
      editingTariffId = null;
      showToast('Tarife kaydedildi.');
      fetchState(selectedMonthKey);
    };

    el.querySelectorAll('[data-activate-tf]').forEach(btn => {
      btn.onclick = async () => {
        await fetch('/api/settings/active-tariff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ utility: btn.dataset.activateUtil, tariff_id: btn.dataset.activateTf }),
        });
        showToast('Aktif ev tarifesi güncellendi.');
        fetchState(selectedMonthKey);
      };
    });
    el.querySelectorAll('[data-edit-tf]').forEach(btn => {
      btn.onclick = () => {
        editingTariffId = btn.dataset.editTf;
        renderTariffs();
        if (window.lucide) window.lucide.createIcons();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
    el.querySelectorAll('[data-del-tf]').forEach(btn => {
      btn.onclick = async () => {
        await fetch(`/api/tariffs/${encodeURIComponent(btn.dataset.delTf)}`, { method: 'DELETE' });
        if (editingTariffId === btn.dataset.delTf) editingTariffId = null;
        showToast('Tarife silindi.');
        fetchState(selectedMonthKey);
      };
    });
  }

  // ---------- 4. DÜNYA ATLASI & BÖLGE KIYASLA (KARTOGRAFİK STÜDYO) ----------
  async function renderComparison() {
    const el = document.getElementById('panel-comparison');
    const unit = comparisonState.utility === 'electricity' ? 'kWh' : 'm³';

    el.innerHTML = `
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="px-3 py-0.5 rounded-full bubble-tint-atlas text-[#4338ca] text-[10px] font-extrabold tracking-wide uppercase">Kartografik Atlas Stüdyosu</span>
            <h2 class="font-editorial text-2xl sm:text-3xl mt-1 text-[#121622]">Dünya Haritası &amp; Bölge Karşılaştırması</h2>
            <p class="text-xs text-[#5b6476]">Aynı tüketim miktarını kayıtlı bölgelerle karşılaştırın. Haritada bir ülkeye veya şehir noktasına tıklayın — verisi olmayan yerde fiyat uydurulmaz.</p>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-[#7ce6b4] border border-[#22c78a]"></span> Kayıtlı Tarife Var</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-[#dfe6f2] border border-[#cbd5e1]"></span> Veri Yok</span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label for="cmp-u" class="block text-xs font-bold mb-1">Hizmet Türü</label>
            <select id="cmp-u" class="paper-input w-full px-3 py-2 text-sm">
              <option value="electricity" ${comparisonState.utility === 'electricity' ? 'selected' : ''}>⚡ Elektrik (kWh)</option>
              <option value="water" ${comparisonState.utility === 'water' ? 'selected' : ''}>💧 Su (m³)</option>
            </select>
          </div>
          <div>
            <label for="cmp-a" class="block text-xs font-bold mb-1">Karşılaştırılacak Tüketim (${unit})</label>
            <input id="cmp-a" type="number" step="0.5" min="0" value="${esc(comparisonState.amount)}" class="paper-input w-full px-3 py-2 text-sm num-tabular" />
          </div>
          <div>
            <label for="cmp-search" class="block text-xs font-bold mb-1">Ülke / Şehir Ara</label>
            <input id="cmp-search" type="search" value="${esc(comparisonState.searchQuery)}" placeholder="Örn: Türkiye, Berlin, İzmir..." class="paper-input w-full px-3 py-2 text-sm" />
          </div>
        </div>

        <!-- Yan Yana Kartografik Stüdyo: Sol Harita + Sağ Sabit Bölge İnceleme Paneli (Sayfa Zıplamaz!) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div class="lg:col-span-8 relative map-canvas-wrap overflow-hidden min-h-[340px] sm:min-h-[390px]">
            <div class="absolute top-3 left-3 z-10 px-3 py-1 rounded-full bg-white/90 backdrop-blur border border-white text-[10px] font-bold text-[#5b6476] pointer-events-none shadow-xs">
              Sürükle · Yakınlaştır · Ülkeye Tıkla
            </div>
            <div class="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white/92 backdrop-blur px-2 py-1 rounded-full border border-white shadow-sm text-xs">
              <button id="map-zoom-in" type="button" class="px-2 py-0.5 font-bold hover:text-[#2563eb]" aria-label="Yakınlaştır">+</button>
              <button id="map-zoom-out" type="button" class="px-2 py-0.5 font-bold hover:text-[#2563eb]" aria-label="Uzaklaştır">−</button>
              <button id="map-zoom-reset" type="button" class="px-2 py-0.5 text-[11px] font-semibold text-[#5b6476] hover:text-[#121622]">Sıfırla</button>
            </div>
            <div id="py-map" class="w-full h-[340px] sm:h-[390px]"></div>
            <div id="map-tooltip" class="map-tooltip hidden"></div>
          </div>

          <aside id="cmp-inspector" class="lg:col-span-4 receipt-card soft-bubble bubble-tint-atlas p-5 flex flex-col justify-between gap-4 min-h-[260px]">
            <div class="space-y-2">
              <span class="bubble-glass-pill px-3 py-1 text-[#4338ca] text-[10px] font-extrabold uppercase tracking-wide">Bölge İnceleme</span>
              <h3 class="font-editorial text-2xl text-[#121622]">Haritadan bir ülke seç</h3>
              <p class="text-xs text-[#5b6476] leading-relaxed">Yeşil renkle işaretli ülkelerde kayıtlı tarife bulunur. Boş bir ülkeye tıkladığınızda uygulama tahmin uydurmaz; isterseniz tek tıkla o ülke için tarife ekleyebilirsiniz.</p>
            </div>
            <div class="receipt-divider pt-3 text-[11px] text-[#5b6476]">
              Kayıtlı ${comparisonState.utility === 'electricity' ? 'elektrik' : 'su'} tarifeleri aşağıda para birimlerine göre ayrı listelenir.
            </div>
          </aside>
        </div>

        <div id="cmp-currency-warn" class="hidden p-3.5 rounded-2xl bg-[#fef3c7] border border-[#fde68a] text-xs text-[#78350f]"></div>
        <div id="py-cmp-list" class="space-y-5"></div>
      </div>
    `;

    let d3MapState = null;
    let currentZoomK = 1;

    const renderInspectorPanel = (allResults) => {
      const box = document.getElementById('cmp-inspector');
      if (!box) return;
      if (!comparisonState.selectedCountryLabel) {
        const countCountries = new Set((allResults || []).map(r => normalizeCountry(r.tariff.country))).size;
        box.innerHTML = `
          <div class="space-y-3">
            <span class="bubble-glass-pill px-3 py-1 text-[#4338ca] text-[10px] font-extrabold uppercase tracking-wide">Bölge İnceleme</span>
            <h3 class="font-editorial text-2xl text-[#121622]">Haritadan bir ülke seç</h3>
            <p class="text-xs text-[#5b6476] leading-relaxed">Yeşil renkli ülkelerde kayıtlı ${comparisonState.utility === 'electricity' ? 'elektrik' : 'su'} tarifesi bulunur. Şehir noktalarına veya herhangi bir ülkeye tıklayarak buradan anında inceleyebilirsiniz.</p>
          </div>
          <div class="receipt-divider pt-3 grid grid-cols-2 gap-2 text-xs">
            <div class="bg-white/85 rounded-2xl border border-white p-3 shadow-xs">
              <div class="text-[10px] font-semibold text-[#5b6476]">Kayıtlı Ülke</div>
              <div class="text-lg font-extrabold num-tabular text-[#4338ca]">${countCountries}</div>
            </div>
            <div class="bg-white/85 rounded-2xl border border-white p-3 shadow-xs">
              <div class="text-[10px] font-semibold text-[#5b6476]">Kıyas Miktarı</div>
              <div class="text-lg font-extrabold num-tabular text-[#121622]">${formatNum(comparisonState.amount, 1)} ${unit}</div>
            </div>
          </div>
        `;
        return;
      }

      const countryMatches = (allResults || []).filter(r => normalizeCountry(r.tariff.country) === comparisonState.selectedCountryKey);
      if (countryMatches.length === 0) {
        box.innerHTML = `
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-3 py-1 rounded-full bg-[#ffe4e6] text-[#be123c] text-[10px] font-extrabold uppercase">Veri Yok</span>
              <button id="btn-clear-country" type="button" class="text-[11px] font-bold text-[#5b6476] hover:text-[#121622] underline">Seçimi Temizle</button>
            </div>
            <h3 class="font-editorial text-3xl text-[#121622] leading-none">${esc(comparisonState.selectedCountryLabel)}</h3>
            <p class="text-xs text-[#be123c] font-semibold leading-relaxed">
              Bu ülke için kayıtlı ${comparisonState.utility === 'electricity' ? 'elektrik' : 'su'} tarife verisi bulunmadığından karşılaştırmaya dahil edilemedi (tahmin uydurulmaz).
            </p>
          </div>
          <div class="receipt-divider pt-3 flex flex-col gap-2">
            <button id="btn-add-country-tf" type="button" class="w-full py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">
              + ${esc(comparisonState.selectedCountryLabel)} İçin Tarife Ekle
            </button>
          </div>
        `;
      } else {
        box.innerHTML = `
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="bubble-glass-pill px-3 py-1 text-[#047857] text-[10px] font-extrabold uppercase">${countryMatches.length} Tarife Bulundu</span>
              <button id="btn-clear-country" type="button" class="text-[11px] font-bold text-[#5b6476] hover:text-[#121622] underline">Tüm Ülkeler</button>
            </div>
            <h3 class="font-editorial text-3xl text-[#121622] leading-none">${esc(comparisonState.selectedCountryLabel)}</h3>
            <p class="text-[11px] text-[#5b6476]">${formatNum(comparisonState.amount, 2)} ${unit} için kayıtlı bölge/şehir hesaplamaları:</p>
            <div class="space-y-2 max-h-48 overflow-y-auto pr-1">
              ${countryMatches.map(r => `
                <div class="p-3 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-between gap-2 text-xs">
                  <div class="min-w-0">
                    <div class="font-bold text-[#121622] truncate">${esc(r.tariff.city || r.tariff.region || r.tariff.name)}</div>
                    <div class="text-[10px] text-[#5b6476] truncate">${esc(r.tariff.name)}</div>
                  </div>
                  <div class="text-right shrink-0 font-extrabold num-tabular text-[#4338ca]">
                    ${r.estimate.status === 'ok' ? formatMoney(r.estimate.total, r.estimate.currency) : 'Eksik'}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="receipt-divider pt-3">
            <button id="btn-add-country-tf" type="button" class="w-full py-2 rounded-full bg-white/95 border border-white text-xs font-extrabold text-[#121622] shadow-xs hover:bg-white transition">
              + ${esc(comparisonState.selectedCountryLabel)} İçin Yeni Tarife Ekle
            </button>
          </div>
        `;
      }

      const btnAdd = document.getElementById('btn-add-country-tf');
      if (btnAdd) {
        btnAdd.onclick = () => {
          prefillTariffCountry = comparisonState.selectedCountryLabel;
          editingTariffId = null;
          switchTab('tariffs');
        };
      }
      const btnClear = document.getElementById('btn-clear-country');
      if (btnClear) {
        btnClear.onclick = () => {
          comparisonState.selectedCountryKey = null;
          comparisonState.selectedCountryLabel = null;
          if (comparisonState.lastData) renderResultsList(comparisonState.lastData);
          updateMapHighlights();
        };
      }
    };

    const renderResultsList = (data) => {
      const listEl = document.getElementById('py-cmp-list');
      const warnEl = document.getElementById('cmp-currency-warn');
      if (!listEl) return;

      const q = comparisonState.searchQuery.trim().toLocaleLowerCase('tr-TR');
      let filtered = data.results || [];
      if (comparisonState.selectedCountryKey) {
        filtered = filtered.filter(r => normalizeCountry(r.tariff.country) === comparisonState.selectedCountryKey);
      }
      if (q) {
        filtered = filtered.filter(r =>
          `${r.tariff.name} ${r.tariff.country} ${r.tariff.city || ''} ${r.tariff.region || ''}`.toLocaleLowerCase('tr-TR').includes(q)
        );
      }

      renderInspectorPanel(data.results || []);

      // Para birimi gruplaması ve farklı kur uyarısı
      const byCur = {};
      filtered.forEach(r => {
        const cur = r.estimate?.currency || r.tariff?.currency || 'Bilinmiyor';
        if (!byCur[cur]) byCur[cur] = [];
        byCur[cur].push(r);
      });
      const curKeys = Object.keys(byCur).sort();
      if (curKeys.length > 1) {
        warnEl.classList.remove('hidden');
        warnEl.innerHTML = `<strong>Farklı Para Birimleri (${esc(curKeys.join(', '))}):</strong> Güncel döviz kuru verisi olmadığı için farklı para birimindeki toplamlar doğrudan kıyaslanmaz; her para birimi aşağıda kendi grubunda listelenmiştir.`;
      } else {
        warnEl.classList.add('hidden');
      }

      if (filtered.length === 0) {
        listEl.innerHTML = `
          <div class="soft-bubble bubble-tint-atlas p-6 text-center text-xs text-[#5b6476] space-y-2">
            <p>Seçili filtre için karşılaştırılacak tarife kaydı bulunamadı.</p>
          </div>
        `;
        return;
      }

      listEl.innerHTML = curKeys.map(cur => `
        <div class="space-y-3">
          <div class="flex items-center justify-between border-b border-[#e2e8f0] pb-1.5">
            <h3 class="text-xs font-extrabold uppercase tracking-wide text-[#5b6476]">Para Birimi: ${esc(cur)} (${byCur[cur].length} tarife)</h3>
            <span class="text-[11px] text-[#5b6476]">${formatNum(comparisonState.amount, 2)} ${unit} için</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${byCur[cur].map(r => {
              const est = r.estimate;
              const t = r.tariff;
              return `
                <article class="soft-bubble ${comparisonState.utility === 'electricity' ? 'bubble-tint-elec' : 'bubble-tint-water'} p-4 space-y-2.5">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="font-extrabold text-sm text-[#121622]">${esc(t.name)} ${t.is_demo ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px]">Demo</span>' : ''}</div>
                      <div class="text-xs text-[#5b6476]">${esc(t.country)}${t.city || t.region ? ` / ${esc(t.city || t.region)}` : ''} • ${esc(t.subscriber_type || 'Mesken')}</div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="text-lg font-extrabold num-tabular ${est.status === 'ok' ? 'text-[#121622]' : 'text-[#be123c]'}">
                        ${est.status === 'ok' ? formatMoney(est.total, est.currency) : 'Hesaplanamadı'}
                      </div>
                      ${est.effective_unit_price !== null ? `<div class="text-[10px] text-[#5b6476] num-tabular">Ort. ${formatNum(est.effective_unit_price, 3)} ${esc(est.currency)}/${unit}</div>` : ''}
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-1.5 text-[10px]">
                    ${(est.included_items || []).map(it => `<span class="px-2.5 py-0.5 rounded-full bg-white/85 border border-white text-[#475569] font-semibold">${esc(it)}</span>`).join('')}
                    ${est.is_expired ? '<span class="px-2 py-0.5 rounded-full bg-[#ffe4e6] text-[#be123c] font-bold">Süresi dolmuş</span>' : ''}
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5b6476] pt-1 border-t border-white/75">
                    <span>${t.source_url ? `<a href="${esc(t.source_url)}" target="_blank" rel="noopener noreferrer" class="text-[#2563eb] underline font-semibold">Tarife Kaynağı ↗</a>` : 'Kaynak bağlantısı yok'}</span>
                    <span>Güncelleme: ${esc(t.last_updated || '—')}</span>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      `).join('');
    };

    const positionTooltip = (ev, stage, tooltip) => {
      const rect = stage.getBoundingClientRect();
      const rawX = ev.clientX - rect.left + 12;
      const rawY = ev.clientY - rect.top - 32;
      const maxX = Math.max(10, rect.width - tooltip.offsetWidth - 10);
      tooltip.style.left = `${Math.min(maxX, Math.max(8, rawX))}px`;
      tooltip.style.top = `${Math.max(8, rawY)}px`;
    };

    const updatePinRadius = () => {
      if (!d3MapState) return;
      const r = Math.max(2.2, 5.8 / Math.sqrt(currentZoomK));
      d3MapState.pinLayer.selectAll('circle.map-pin').attr('r', r);
    };

    const updateMapHighlights = () => {
      if (!d3MapState) return;
      const tariffCountrySet = new Set(
        (state.tariffs || [])
          .filter(t => t.utility === comparisonState.utility)
          .map(t => normalizeCountry(t.country))
      );
      d3MapState.countries
        .classed('has-tariff', d => tariffCountrySet.has(normalizeCountry(getCountryNameTR(d))))
        .classed('selected-country', d => Boolean(comparisonState.selectedCountryKey) && normalizeCountry(getCountryNameTR(d)) === comparisonState.selectedCountryKey);

      const pins = (state.tariffs || []).filter(t => t.utility === comparisonState.utility && t.latitude !== null && t.longitude !== null);
      const pinColor = comparisonState.utility === 'electricity' ? '#c2590a' : '#0c7490';
      const tooltip = document.getElementById('map-tooltip');
      const stage = document.getElementById('py-map');
      const pinR = Math.max(2.2, 5.8 / Math.sqrt(currentZoomK));

      d3MapState.pinLayer.selectAll('circle').remove();
      d3MapState.pinLayer
        .selectAll('circle')
        .data(pins)
        .enter()
        .append('circle')
        .attr('class', 'map-pin')
        .attr('cx', d => d3MapState.proj([Number(d.longitude), Number(d.latitude)])?.[0] ?? -100)
        .attr('cy', d => d3MapState.proj([Number(d.longitude), Number(d.latitude)])?.[1] ?? -100)
        .attr('r', pinR)
        .attr('fill', pinColor)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.8)
        .on('mouseenter', (ev, d) => {
          if (!tooltip || !stage) return;
          tooltip.textContent = `${d.city || d.country} — ${d.name}`;
          tooltip.classList.remove('hidden');
          positionTooltip(ev, stage, tooltip);
        })
        .on('mousemove', (ev) => {
          if (!tooltip || !stage) return;
          positionTooltip(ev, stage, tooltip);
        })
        .on('mouseleave', () => { if (tooltip) tooltip.classList.add('hidden'); })
        .on('click', (ev, d) => {
          ev.stopPropagation();
          comparisonState.selectedCountryKey = normalizeCountry(d.country);
          comparisonState.selectedCountryLabel = d.country;
          if (comparisonState.lastData) renderResultsList(comparisonState.lastData);
          updateMapHighlights();
        });
    };

    const runCmp = async () => {
      const mySeq = ++compareReqSeq;
      const res = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ utility: comparisonState.utility, amount: comparisonState.amount }),
      });
      if (!res.ok || mySeq !== compareReqSeq) return;
      const data = await res.json();
      comparisonState.lastData = data;
      renderResultsList(data);
      updateMapHighlights();
    };

    document.getElementById('cmp-u').onchange = (e) => {
      comparisonState.utility = e.target.value;
      comparisonState.userEditedAmount = false;
      syncDefaultComparisonAmount();
      renderComparison();
    };
    document.getElementById('cmp-a').oninput = (e) => {
      comparisonState.userEditedAmount = true;
      comparisonState.amount = Math.max(0, Number(e.target.value) || 0);
      runCmp();
    };
    document.getElementById('cmp-search').oninput = (e) => {
      comparisonState.searchQuery = e.target.value;
      if (comparisonState.lastData) renderResultsList(comparisonState.lastData);
    };

    runCmp();

    // Render interactive D3 map (Bug-Free: clean fitExtent, zero pin teleport, zoom-adaptive pins)
    try {
      if (!worldGeoCache) {
        const topo = await fetch(WORLD_ATLAS_URL).then(r => r.json());
        worldGeoCache = window.topojson.feature(topo, topo.objects.countries);
      }
      await new Promise(resolve => requestAnimationFrame(resolve));
      const stage = document.getElementById('py-map');
      if (!stage) return;
      stage.innerHTML = '';
      const w = Math.max(520, stage.clientWidth || 760);
      const h = Math.max(320, stage.clientHeight || 380);
      const svg = window.d3.select(stage)
        .append('svg')
        .attr('viewBox', `0 0 ${w} ${h}`)
        .attr('preserveAspectRatio', 'xMidYMid meet')
        .attr('class', 'w-full h-full block');
      const g = svg.append('g');
      const proj = window.d3.geoNaturalEarth1().fitExtent([[14, 14], [w - 14, h - 14]], worldGeoCache);
      const zoom = window.d3.zoom()
        .scaleExtent([1, 8])
        .translateExtent([[-w * 0.25, -h * 0.25], [w * 1.25, h * 1.25]])
        .on('zoom', ev => {
          currentZoomK = ev.transform.k;
          g.attr('transform', ev.transform);
          updatePinRadius();
        });
      svg.call(zoom);

      const tooltip = document.getElementById('map-tooltip');
      const countries = g.selectAll('path')
        .data(worldGeoCache.features)
        .enter()
        .append('path')
        .attr('d', window.d3.geoPath().projection(proj))
        .attr('class', 'world-country')
        .on('mouseenter', (ev, d) => {
          if (!tooltip) return;
          tooltip.textContent = getCountryNameTR(d);
          tooltip.classList.remove('hidden');
          positionTooltip(ev, stage, tooltip);
        })
        .on('mousemove', (ev) => {
          if (!tooltip) return;
          positionTooltip(ev, stage, tooltip);
        })
        .on('mouseleave', () => { if (tooltip) tooltip.classList.add('hidden'); })
        .on('click', (ev, d) => {
          const trName = getCountryNameTR(d);
          const key = normalizeCountry(trName);
          if (comparisonState.selectedCountryKey === key) {
            comparisonState.selectedCountryKey = null;
            comparisonState.selectedCountryLabel = null;
          } else {
            comparisonState.selectedCountryKey = key;
            comparisonState.selectedCountryLabel = trName;
          }
          if (comparisonState.lastData) renderResultsList(comparisonState.lastData);
          updateMapHighlights();
        });

      const pinLayer = g.append('g');
      d3MapState = { svg, g, proj, zoom, countries, pinLayer };
      updateMapHighlights();

      document.getElementById('map-zoom-in').onclick = () => svg.transition().duration(240).call(zoom.scaleBy, 1.45);
      document.getElementById('map-zoom-out').onclick = () => svg.transition().duration(240).call(zoom.scaleBy, 0.7);
      document.getElementById('map-zoom-reset').onclick = () => {
        currentZoomK = 1;
        svg.transition().duration(260).call(zoom.transform, window.d3.zoomIdentity);
      };
    } catch (_e) {
      const stage = document.getElementById('py-map');
      if (stage) stage.innerHTML = '<div class="p-8 text-center text-xs text-[#565955]">Harita verisi şu an yüklenemedi; aşağıdaki bölge listesi eksiksiz çalışır.</div>';
    }
  }

  // ---------- 5. CİHAZLARIM ----------
  function renderApplianceMeterBanner(analysis, unit) {
    const mc = analysis.meter_comparison;
    if (!mc || !mc.has_meter) {
      return `<div class="soft-bubble bubble-tint-atlas p-3.5 text-xs text-[#475569]">Seçili dönem için sayaç verisi girilmediğinden sayaç farkı hesaplanamadı.</div>`;
    }
    const diffAbs = Math.abs(mc.diff);
    if (mc.status === 'matched') {
      return `<div class="soft-bubble bubble-tint-mint p-3.5 text-xs text-[#047857] font-semibold">Cihaz tahminlerinin toplamı (${formatNum(analysis.total_consumption, 2)} ${unit}), sayaç ölçümüyle (${formatNum(analysis.meter_value, 2)} ${unit}) neredeyse örtüşüyor.</div>`;
    }
    if (mc.status === 'untracked') {
      return `<div class="soft-bubble bubble-tint-atlas p-3.5 text-xs text-[#121622]">
        Sayaç ölçümü <strong>${formatNum(analysis.meter_value, 2)} ${unit}</strong>, kayıtlı cihazların teorik toplamı <strong>${formatNum(analysis.total_consumption, 2)} ${unit}</strong>.
        Aradaki <strong class="text-[#c2410c]">${formatNum(diffAbs, 2)} ${unit} (%${formatNum(mc.diff_percent, 1)})</strong> fark, henüz listelenmeyen diğer cihazlar veya bekleme tüketimidir (cihazlar faturaya zorla eşitlenmez).
      </div>`;
    }
    return `<div class="soft-bubble bubble-tint-elec p-3.5 text-xs text-[#92400e]">
      Teorik cihaz toplamı (<strong>${formatNum(analysis.total_consumption, 2)} ${unit}</strong>), sayaç ölçümünden (<strong>${formatNum(analysis.meter_value, 2)} ${unit}</strong>) <strong>${formatNum(diffAbs, 2)} ${unit}</strong> daha fazla. Cihazların gerçek çalışma süreleri girdiğiniz tahminden daha kısa olabilir (zorla eşitlenmez).
    </div>`;
  }

  function renderAppliances() {
    const el = document.getElementById('panel-appliances');
    const editing = editingApplianceId ? (state.appliances || []).find(a => a.id === editingApplianceId) : null;
    if (editing) applianceFormUtility = editing.utility;
    const isElecForm = applianceFormUtility === 'electricity';

    const ae = state.appliances_elec || { items: [], total_consumption: 0 };
    const aw = state.appliances_water || { items: [], total_consumption: 0 };
    const curRec = getSelectedRecord();

    const rooms = getRoomNames();
    const defaultRoom = editing?.room || (isElecForm ? 'Salon' : 'Banyo');

    el.innerHTML = `
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl">${editing ? 'Cihazı Düzenle' : 'Yeni Cihaz Ekle (Teorik Maliyet Tahmini)'}</h2>
            <p class="text-xs text-[#617077]">Cihaz sonuçları fizik formülleriyle hesaplanan <strong>teorik tahmindir</strong>; sayaçtan ölçülen gerçek tüketim yerine geçmez.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button id="app-open-rooms" type="button" class="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition">
              🏠 Odaları Görsel Yönet (${rooms.length})
            </button>
            <div class="seg-toggle" role="group" aria-label="Cihaz türü">
              <button type="button" data-autil="electricity" class="${isElecForm ? 'active' : ''}">⚡ Elektrikli Cihaz</button>
              <button type="button" data-autil="water" class="${!isElecForm ? 'active' : ''}">💧 Su Kullanan Cihaz</button>
            </div>
            ${editing ? `<button id="app-cancel-edit" type="button" class="px-3.5 py-1.5 rounded-full border border-[#cbd5e1] bg-white text-xs font-bold hover:bg-[#f1f5f9]">İptal</button>` : ''}
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-bold text-[#617077]">Ev Kataloğundan Hızlı Doldur (${APPLIANCE_PRESETS[applianceFormUtility].length} yaygın ev cihazı):</div>
          <div class="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto pr-1">
            ${APPLIANCE_PRESETS[applianceFormUtility].map((p, idx) => `<button type="button" data-app-preset="${idx}" class="px-2.5 py-1 rounded-full bg-[#f1f5f9] hover:bg-[#dbeafe] text-[11px] font-semibold text-[#1e293b] transition">${esc(p.icon || '')} ${esc(p.label)}</button>`).join('')}
          </div>
        </div>

        <form id="py-app-form" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div class="sm:col-span-2 lg:col-span-1">
              <label for="a-name" class="block text-xs font-bold mb-1">Cihaz Adı *</label>
              <input id="a-name" required value="${esc(editing?.name || '')}" placeholder="${isElecForm ? 'Örn: Çamaşır Makinesi' : 'Örn: Duş'}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label for="a-room" class="block text-xs font-bold mb-1">Bulunduğu Oda</label>
              <select id="a-room" class="paper-input w-full px-3 py-2 text-sm">
                ${rooms.map(rm => `<option value="${esc(rm)}" ${defaultRoom === rm ? 'selected' : ''}>${esc(rm)}</option>`).join('')}
              </select>
            </div>

            ${isElecForm ? `
              <div>
                <label for="a-watts" class="block text-xs font-bold mb-1">Güç (Watt - W) *</label>
                <input id="a-watts" type="number" step="1" min="0" required value="${esc(editing?.power_watts ?? '')}" placeholder="Örn: 1800" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div>
                <label for="a-hours" class="block text-xs font-bold mb-1">Günde Kullanım (Saat) *</label>
                <input id="a-hours" type="number" step="0.1" min="0" max="24" required value="${esc(editing?.hours_per_day ?? '')}" placeholder="Örn: 1.5" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div>
                <label for="a-days" class="block text-xs font-bold mb-1">Ayda Kullanım (Gün) *</label>
                <input id="a-days" type="number" step="1" min="0" max="31" required value="${esc(editing?.days_per_month ?? 30)}" placeholder="30" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
            ` : `
              <div>
                <label for="a-liters" class="block text-xs font-bold mb-1">Kullanım Başına Litre (L) *</label>
                <input id="a-liters" type="number" step="0.5" min="0" required value="${esc(editing?.liters_per_use ?? '')}" placeholder="Örn: 55" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div>
                <label for="a-uses" class="block text-xs font-bold mb-1">Kullanım Sayısı *</label>
                <input id="a-uses" type="number" step="0.5" min="0" required value="${esc(editing?.uses_count ?? '')}" placeholder="Örn: 2" class="paper-input w-full px-3 py-2 text-sm" />
              </div>
              <div>
                <label for="a-freq" class="block text-xs font-bold mb-1">Sıklık *</label>
                <select id="a-freq" class="paper-input w-full px-3 py-2 text-sm">
                  <option value="daily" ${(editing?.frequency || 'daily') === 'daily' ? 'selected' : ''}>Günlük (×30 gün)</option>
                  <option value="monthly" ${editing?.frequency === 'monthly' ? 'selected' : ''}>Aylık (doğrudan)</option>
                </select>
              </div>
            `}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            ${isElecForm ? `
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#121622] cursor-pointer">
                <input id="a-always" type="checkbox" ${editing?.is_always_on ? 'checked' : ''} class="w-4 h-4 accent-[#2b86ff] rounded" />
                <span>Sürekli açık / Bekleme yükü (Always-On: Buzdolabı, Modem vb.)</span>
              </label>
            ` : '<span class="text-xs text-[#5b6476]">Formül: (Litre × Aylık Kullanım) ÷ 1000 = m³</span>'}
            <div id="app-live-preview" class="text-xs font-extrabold text-[#2563eb]"></div>
          </div>

          <button type="submit" class="w-full sm:w-auto px-7 py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-sm font-extrabold shadow-sm hover:opacity-95 transition">
            ${editing ? 'Cihazı Güncelle' : 'Cihazı Ekle'}
          </button>
        </form>
      </div>

      <!-- Elektrikli Cihazlar Listesi -->
      <div class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-base font-extrabold text-[#c2410c] inline-flex items-center gap-1.5"><i data-lucide="zap" class="w-4 h-4"></i> Elektrikli Cihazlar (${ae.items.length})</h3>
            <p class="text-[11px] text-[#5b6476]">Formül: (Güç W ÷ 1000) × saat/gün × gün/ay • Karşılaştırma dönemi: ${curRec ? esc(formatMonthLabel(curRec.month_key)) : 'Kayıt yok'}</p>
          </div>
          <div class="text-right">
            <div class="text-sm font-extrabold num-tabular">Toplam: ${formatNum(ae.total_consumption, 2)} kWh/ay</div>
            <div class="text-xs text-[#5b6476] num-tabular">${ae.total_estimated_cost !== null ? `≈ ${formatMoney(ae.total_estimated_cost, ae.currency)} (sabit ücret hariç)` : esc(ae.rate_error || 'Aktif tarife yok')}</div>
          </div>
        </div>
        ${renderApplianceMeterBanner(ae, 'kWh')}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${ae.items.length === 0 ? '<p class="text-xs text-[#5b6476]">Henüz elektrikli cihaz eklenmedi.</p>' : ae.items.map(a => `
            <div class="soft-bubble bubble-tint-elec p-4 flex justify-between items-start gap-3">
              <div class="space-y-1">
                <div class="font-bold text-sm text-[#121622] flex flex-wrap items-center gap-1">
                  <span>${esc(a.name)}</span>
                  <span class="px-2 py-0.5 rounded-full bg-white/85 text-[#1d4ed8] text-[10px] font-bold">🏠 ${esc(a.room || 'Salon')}</span>
                  ${a.is_always_on ? '<span class="px-2 py-0.5 rounded-full bg-[#121622] text-white text-[10px]">Always-On</span>' : ''}
                  ${a.is_demo ? '<span class="px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px]">Demo</span>' : ''}
                </div>
                <div class="text-[11px] text-[#5b6476]">${esc(a.formula_text)}</div>
                <div class="text-xs font-extrabold num-tabular text-[#c2410c]">
                  ${formatNum(a.monthly_consumption, 2)} kWh/ay
                  ${a.estimated_cost !== null ? `<span class="text-[#121622] font-semibold"> • ≈ ${formatMoney(a.estimated_cost, a.currency)}</span>` : ''}
                </div>
              </div>
              <div class="flex flex-col items-end gap-1 text-xs shrink-0">
                <button type="button" data-edit-app="${esc(a.id)}" class="text-[#2563eb] font-bold hover:underline">Düzenle</button>
                <button type="button" data-del-app="${esc(a.id)}" class="text-[#e11d48] font-bold hover:underline">Sil</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Su Cihazları Listesi -->
      <div class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-base font-extrabold text-[#0369a1] inline-flex items-center gap-1.5"><i data-lucide="droplets" class="w-4 h-4"></i> Su Kullanan Cihazlar (${aw.items.length})</h3>
            <p class="text-[11px] text-[#5b6476]">Formül: Litre × aylık kullanım sayısı ÷ 1000 = m³ • Karşılaştırma dönemi: ${curRec ? esc(formatMonthLabel(curRec.month_key)) : 'Kayıt yok'}</p>
          </div>
          <div class="text-right">
            <div class="text-sm font-extrabold num-tabular">Toplam: ${formatNum(aw.total_consumption, 3)} m³/ay (${formatNum(aw.total_liters, 0)} L)</div>
            <div class="text-xs text-[#5b6476] num-tabular">${aw.total_estimated_cost !== null ? `≈ ${formatMoney(aw.total_estimated_cost, aw.currency)} (sabit ücret hariç)` : esc(aw.rate_error || 'Aktif tarife yok')}</div>
          </div>
        </div>
        ${renderApplianceMeterBanner(aw, 'm³')}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${aw.items.length === 0 ? '<p class="text-xs text-[#5b6476]">Henüz su cihazı eklenmedi.</p>' : aw.items.map(a => `
            <div class="soft-bubble bubble-tint-water p-4 flex justify-between items-start gap-3">
              <div class="space-y-1">
                <div class="font-bold text-sm text-[#121622] flex flex-wrap items-center gap-1">
                  <span>${esc(a.name)}</span>
                  <span class="px-2 py-0.5 rounded-full bg-white/85 text-[#0369a1] text-[10px] font-bold">🏠 ${esc(a.room || 'Banyo')}</span>
                  ${a.is_demo ? '<span class="px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px]">Demo</span>' : ''}
                </div>
                <div class="text-[11px] text-[#5b6476]">${esc(a.formula_text)}</div>
                <div class="text-xs font-extrabold num-tabular text-[#0284c7]">
                  ${formatNum(a.monthly_consumption, 3)} m³/ay <span class="font-normal text-[#5b6476]">(${formatNum(a.monthly_liters, 0)} L)</span>
                  ${a.estimated_cost !== null ? `<span class="text-[#121622] font-semibold"> • ≈ ${formatMoney(a.estimated_cost, a.currency)}</span>` : ''}
                </div>
              </div>
              <div class="flex flex-col items-end gap-1 text-xs shrink-0">
                <button type="button" data-edit-app="${esc(a.id)}" class="text-[#2563eb] font-bold hover:underline">Düzenle</button>
                <button type="button" data-del-app="${esc(a.id)}" class="text-[#e11d48] font-bold hover:underline">Sil</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const updateAppPreview = () => {
      const box = document.getElementById('app-live-preview');
      if (!box) return;
      if (isElecForm) {
        const w = parseFloat(document.getElementById('a-watts')?.value);
        const h = parseFloat(document.getElementById('a-hours')?.value);
        const d = parseFloat(document.getElementById('a-days')?.value);
        if (!Number.isNaN(w) && !Number.isNaN(h) && !Number.isNaN(d)) {
          const kwh = (w / 1000) * h * d;
          box.textContent = `Aylık Tahmin: ${formatNum(kwh, 2)} kWh (${formatNum(kwh * 3.6, 1)} MJ)`;
        } else {
          box.textContent = '';
        }
      } else {
        const l = parseFloat(document.getElementById('a-liters')?.value);
        const u = parseFloat(document.getElementById('a-uses')?.value);
        const f = document.getElementById('a-freq')?.value;
        if (!Number.isNaN(l) && !Number.isNaN(u)) {
          const totL = l * (f === 'daily' ? u * 30 : u);
          box.textContent = `Aylık Tahmin: ${formatNum(totL / 1000, 3)} m³ (${formatNum(totL, 0)} Litre)`;
        } else {
          box.textContent = '';
        }
      }
    };

    ['a-watts', 'a-hours', 'a-days', 'a-liters', 'a-uses', 'a-freq'].forEach(id => {
      const node = document.getElementById(id);
      if (node) node.oninput = updateAppPreview;
    });
    updateAppPreview();

    el.querySelectorAll('[data-autil]').forEach(btn => {
      btn.onclick = () => {
        if (editingApplianceId) editingApplianceId = null;
        applianceFormUtility = btn.dataset.autil;
        renderAppliances();
        if (window.lucide) window.lucide.createIcons();
      };
    });

    document.getElementById('app-open-rooms')?.addEventListener('click', () => openRoomExplorerModal());

    el.querySelectorAll('[data-app-preset]').forEach(btn => {
      btn.onclick = () => {
        const p = APPLIANCE_PRESETS[applianceFormUtility][Number(btn.dataset.appPreset)];
        if (!p) return;
        document.getElementById('a-name').value = p.name;
        const roomSel = document.getElementById('a-room');
        if (roomSel && p.room && [...roomSel.options].some(o => o.value === p.room)) {
          roomSel.value = p.room;
        }
        if (isElecForm) {
          document.getElementById('a-watts').value = p.power_watts;
          document.getElementById('a-hours').value = p.hours_per_day;
          document.getElementById('a-days').value = p.days_per_month;
          document.getElementById('a-always').checked = Boolean(p.is_always_on);
        } else {
          document.getElementById('a-liters').value = p.liters_per_use;
          document.getElementById('a-uses').value = p.uses_count;
          document.getElementById('a-freq').value = p.frequency;
        }
        updateAppPreview();
      };
    });

    if (editing) {
      document.getElementById('app-cancel-edit').onclick = () => {
        editingApplianceId = null;
        renderAppliances();
        if (window.lucide) window.lucide.createIcons();
      };
    }

    document.getElementById('py-app-form').onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        id: editingApplianceId || undefined,
        utility: applianceFormUtility,
        name: document.getElementById('a-name').value,
        room: document.getElementById('a-room')?.value || 'Salon',
        is_always_on: isElecForm ? document.getElementById('a-always').checked : false,
      };
      if (isElecForm) {
        payload.power_watts = document.getElementById('a-watts').value;
        payload.hours_per_day = document.getElementById('a-hours').value;
        payload.days_per_month = document.getElementById('a-days').value;
      } else {
        payload.liters_per_use = document.getElementById('a-liters').value;
        payload.uses_count = document.getElementById('a-uses').value;
        payload.frequency = document.getElementById('a-freq').value;
      }
      const res = await fetch('/api/appliances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.detail || 'Cihaz kaydedilemedi.', true);
        return;
      }
      editingApplianceId = null;
      showToast('Cihaz kaydedildi.');
      fetchState(selectedMonthKey);
    };

    el.querySelectorAll('[data-edit-app]').forEach(btn => {
      btn.onclick = () => {
        editingApplianceId = btn.dataset.editApp;
        renderAppliances();
        if (window.lucide) window.lucide.createIcons();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    });
    el.querySelectorAll('[data-del-app]').forEach(btn => {
      btn.onclick = async () => {
        await fetch(`/api/appliances/${encodeURIComponent(btn.dataset.delApp)}`, { method: 'DELETE' });
        if (editingApplianceId === btn.dataset.delApp) editingApplianceId = null;
        showToast('Cihaz silindi.');
        fetchState(selectedMonthKey);
      };
    });
  }

  // ---------- 6. TASARRUF OYUNU (SİLKİ SMOOTH 60FPS + PYTHON DOĞRULAMA) ----------
  function computeClientBillEstimate(consumption, tariff) {
    if (consumption === null || consumption === undefined || !tariff) {
      return { status: 'incomplete', total: null, active_tier: null, currency: tariff?.currency || 'TRY' };
    }
    const cons = Math.max(0, Number(consumption));
    let energyCost = 0;
    let activeTier = null;
    const mode = tariff.pricing_mode || 'flat';

    if (mode === 'flat') {
      const p = Number(tariff.flat_unit_price);
      if (!Number.isFinite(p) || p < 0) return { status: 'incomplete', total: null, currency: tariff.currency };
      energyCost = cons * p;
    } else if (mode === 'tiered') {
      const tiers = [...(tariff.tiers || [])].sort((a, b) => {
        const au = a.up_to === null || a.up_to === '' || a.up_to === undefined ? Infinity : Number(a.up_to);
        const bu = b.up_to === null || b.up_to === '' || b.up_to === undefined ? Infinity : Number(b.up_to);
        return au - bu;
      });
      if (!tiers.length) return { status: 'incomplete', total: null, currency: tariff.currency };
      let rem = cons;
      let prev = 0;
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const up = t.up_to === null || t.up_to === '' || t.up_to === undefined ? Infinity : Number(t.up_to);
        const p = Number(t.unit_price);
        if (!Number.isFinite(p) || p < 0) return { status: 'incomplete', total: null, currency: tariff.currency };
        const cap = up === Infinity ? rem : Math.max(0, up - prev);
        const used = Math.min(rem, cap);
        if (used > 0 || (i === 0 && cons === 0)) activeTier = i + 1;
        energyCost += used * p;
        rem -= used;
        prev = up;
        if (rem <= 0) break;
      }
      if (rem > 0.0001) return { status: 'incomplete', total: null, currency: tariff.currency };
    } else if (mode === 'tou') {
      const slots = tariff.time_slots || [];
      let sumShare = 0;
      for (const s of slots) {
        const sh = Number(s.share_percent);
        const p = Number(s.unit_price);
        if (!Number.isFinite(sh) || !Number.isFinite(p)) return { status: 'incomplete', total: null, currency: tariff.currency };
        sumShare += sh;
        energyCost += cons * (sh / 100) * p;
      }
      if (Math.abs(sumShare - 100) > 0.5) return { status: 'incomplete', total: null, currency: tariff.currency };
    }

    energyCost = Math.round(energyCost * 100) / 100;
    const fixedFee = Number(tariff.fixed_fee) || 0;
    const subtotal = Math.round((energyCost + fixedFee) * 100) / 100;
    let extraTotal = 0;
    for (const ex of tariff.extra_fees || []) {
      const v = Number(ex.value);
      if (!Number.isFinite(v) || v < 0) continue;
      if (ex.type === 'percent_energy') extraTotal += Math.round((energyCost * (v / 100)) * 100) / 100;
      else if (ex.type === 'percent_subtotal') extraTotal += Math.round((subtotal * (v / 100)) * 100) / 100;
      else extraTotal += Math.round(v * 100) / 100;
    }
    const total = Math.round((subtotal + extraTotal) * 100) / 100;
    return { status: 'ok', total, active_tier: activeTier, currency: tariff.currency || 'TRY' };
  }

  function animateValue(key, fromVal, toVal, durationMs, onFrame) {
    if (scenarioState.rafIds[key]) cancelAnimationFrame(scenarioState.rafIds[key]);
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || fromVal === null || fromVal === undefined || Math.abs(toVal - fromVal) < 0.005) {
      onFrame(toVal);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = fromVal + (toVal - fromVal) * eased;
      onFrame(cur);
      if (t < 1) {
        scenarioState.rafIds[key] = requestAnimationFrame(tick);
      } else {
        onFrame(toVal);
        delete scenarioState.rafIds[key];
      }
    };
    scenarioState.rafIds[key] = requestAnimationFrame(tick);
  }

  function styleSliderTrack(slider, val) {
    const min = Number(slider.min);
    const max = Number(slider.max);
    const pct = ((val - min) / (max - min)) * 100;
    const color = val < 0 ? '#10b981' : val > 0 ? '#ff6b43' : '#94a3b8';
    slider.style.background = `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`;
  }

  function renderScenarios() {
    cleanupInlineGame();
    const el = document.getElementById('panel-scenarios');
    const recs = state.enriched_records || [];
    if (!recs.length) {
      el.innerHTML = `<div class="paper-card p-8 text-center text-sm text-[#617077]">Tasarruf simülatörünü kullanmak için önce <strong>Sayaç & Faturalar</strong> sekmesinden en az bir tüketim dönemi ekleyin.</div>`;
      return;
    }

    const cur = getSelectedRecord();
    const eTariff = state.active_elec_tariff;
    const wTariff = state.active_water_tariff;
    const baseEVal = cur.elec_kwh != null ? Number(cur.elec_kwh) : 0;
    const baseWVal = cur.water_m3 != null ? Number(cur.water_m3) : 0;
    const baseEstEForHabits = cur.elec_kwh != null ? computeClientBillEstimate(baseEVal, eTariff) : { status: 'incomplete', total: null };
    const baseEstWForHabits = cur.water_m3 != null ? computeClientBillEstimate(baseWVal, wTariff) : { status: 'incomplete', total: null };

    const computeHabitIndividualImpact = (h) => {
      let diffE = 0;
      let diffW = 0;
      let hasE = false;
      let hasW = false;
      let curE = eTariff?.currency || 'TRY';
      let curW = wTariff?.currency || 'TRY';
      if (h.deltaKwh !== 0 && baseEstEForHabits.status === 'ok') {
        const candE = Math.max(0, Math.round((baseEVal + h.deltaKwh) * 100) / 100);
        const est = computeClientBillEstimate(candE, eTariff);
        if (est.status === 'ok') {
          diffE = Math.round((est.total - baseEstEForHabits.total) * 100) / 100;
          hasE = true;
          curE = est.currency;
        }
      }
      if (h.deltaM3 !== 0 && baseEstWForHabits.status === 'ok') {
        const candW = Math.max(0, Math.round((baseWVal + h.deltaM3) * 100) / 100);
        const est = computeClientBillEstimate(candW, wTariff);
        if (est.status === 'ok') {
          diffW = Math.round((est.total - baseEstWForHabits.total) * 100) / 100;
          hasW = true;
          curW = est.currency;
        }
      }
      if (hasE && hasW) {
        if (curE === curW) {
          return { ok: true, diff: Math.round((diffE + diffW) * 100) / 100, currency: curE };
        }
        return { ok: true, diff: diffE, currency: curE };
      }
      if (hasE) return { ok: true, diff: diffE, currency: curE };
      if (hasW) return { ok: true, diff: diffW, currency: curW };
      return { ok: false, diff: 0, currency: 'TRY' };
    };

    const formatHabitUnitChip = (h) => {
      const parts = [];
      if (h.deltaKwh !== 0) {
        parts.push(`${h.deltaKwh > 0 ? '+' : ''}${formatNum(h.deltaKwh, 1)} kWh/ay`);
      }
      if (h.deltaM3 !== 0) {
        const liters = Math.round(Math.abs(h.deltaM3) * 1000);
        parts.push(`${h.deltaM3 > 0 ? '+' : ''}${formatNum(h.deltaM3, 2)} m³/ay (${formatNum(liters, 0)} L)`);
      }
      return parts.join(' & ');
    };

    el.innerHTML = `
      <!-- CÜZDANI KIS — ALIŞKANLIK & FATURA SİMÜLATÖRÜ -->
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span class="px-3 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] text-[10px] font-extrabold uppercase tracking-wide">Cüzdanı Kıs • Canlı Fatura Etkisi</span>
            <h2 class="font-editorial text-2xl sm:text-3xl mt-1">Neyi Bırakırsak / Neyi Yaparsak Fatura Nasıl Değişir?</h2>
            <p class="text-xs text-[#5b6476] mt-0.5">Günlük alışkanlık ve eğlenceli senaryo baloncuklarına dokun; elektrik, su ve yıllık faturana etkisini anında gör.</p>
          </div>
          <div class="flex items-center gap-2 soft-bubble bubble-tint-atlas px-3.5 py-1.5 rounded-full shrink-0">
            <label for="sc-month" class="text-xs font-bold text-[#4338ca]">Baz Dönem:</label>
            <select id="sc-month" class="text-xs bg-transparent font-extrabold text-[#121622] focus:outline-none">
              ${recs.map(r => `<option value="${esc(r.month_key)}" ${r.month_key === cur.month_key ? 'selected' : ''}>${esc(formatMonthLabel(r.month_key))}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Filtre Baloncukları -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div id="sc-habit-filters" class="flex flex-wrap items-center gap-2">
            <button type="button" data-habit-filter="all" class="habit-filter-pill ${scenarioState.habitFilter === 'all' ? 'is-active' : ''}">Tümü (${HOUSEHOLD_MICRO_HABITS.length})</button>
            <button type="button" data-habit-filter="elec_save" class="habit-filter-pill ${scenarioState.habitFilter === 'elec_save' ? 'is-active' : ''}">⚡ Elektrik (${HOUSEHOLD_MICRO_HABITS.filter(h => h.category === 'elec_save').length})</button>
            <button type="button" data-habit-filter="water_save" class="habit-filter-pill ${scenarioState.habitFilter === 'water_save' ? 'is-active' : ''}">💧 Su (${HOUSEHOLD_MICRO_HABITS.filter(h => h.category === 'water_save').length})</button>
            <button type="button" data-habit-filter="increase" class="habit-filter-pill ${scenarioState.habitFilter === 'increase' ? 'is-active' : ''}">🤣 Absürt / Eğlenceli (${HOUSEHOLD_MICRO_HABITS.filter(h => h.category === 'increase').length})</button>
          </div>
          <button id="sc-habit-clear" type="button" class="px-3.5 py-1.5 rounded-full bg-white border border-[#cbd5e1] text-xs font-bold text-[#475569] hover:bg-[#f8fafc] ${scenarioState.selectedHabits.size ? '' : 'hidden'}">
            ↺ Seçimleri Temizle (<span id="sc-habit-count">${scenarioState.selectedHabits.size}</span>)
          </button>
        </div>

        <!-- Alışkanlık Baloncuk Kartları Izgarası -->
        <div id="sc-habit-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"></div>

        <!-- Birleşik Canlı Sonuç Çubuğu -->
        <div id="sc-habit-summary" class="rounded-[2rem] p-5 bg-gradient-to-br from-[#f8fafc] via-[#eff6ff] to-[#ecfdf5] border border-white shadow-md space-y-4"></div>
      </div>

      <!-- YÜZDE KADRANLARI & ANALOG GÖSTERGELER -->
      <div class="paper-card p-6 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl">Senaryo Kadranları &amp; Yüzde Simülatörü</h2>
            <p class="text-xs text-[#617077]">Sürgüleri kaydırarak veya yukarıdaki alışkanlıkları aktararak tüketim ve kademe değişimini incele.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <button type="button" data-sc-preset="0,0" class="px-3.5 py-1 rounded-full bg-white border border-[#e2e8f0] text-[#475569] font-semibold hover:bg-[#f1f5f9] transition">↺ Kadranları Sıfırla (%0)</button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Elektrik Senaryo Kartı + Canlı Analog Kadran -->
          <article class="soft-bubble bubble-tint-elec p-5 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-extrabold text-sm text-[#c2410c] inline-flex items-center gap-1.5"><i data-lucide="zap" class="w-4 h-4"></i> Elektrik Değişimi</span>
              <span id="sc-el-badge" class="px-3 py-0.5 rounded-full text-xs font-extrabold num-tabular bg-white/90 border border-white shadow-xs">${scenarioState.elecPct > 0 ? '+' : ''}${scenarioState.elecPct}%</span>
            </div>

            <!-- Canlı Analog Elektrik Kadranı -->
            <div class="bg-white/90 rounded-2xl border border-white shadow-xs p-3 flex flex-col sm:flex-row items-center gap-4">
              <svg viewBox="0 0 200 120" class="w-44 h-28 shrink-0 select-none" aria-hidden="true">
                <path d="M 24 104 A 76 76 0 0 1 82 30" fill="none" stroke="#10b981" stroke-width="12" stroke-linecap="round" opacity="0.86" />
                <path d="M 86 29 A 76 76 0 0 1 142 42" fill="none" stroke="#f59e0b" stroke-width="12" stroke-linecap="round" opacity="0.88" />
                <path d="M 146 46 A 76 76 0 0 1 176 104" fill="none" stroke="#e11d48" stroke-width="12" stroke-linecap="round" opacity="0.85" />
                <text x="20" y="116" font-size="8" font-weight="700" fill="#5b6476">Düşük</text>
                <text x="100" y="18" text-anchor="middle" font-size="8" font-weight="700" fill="#5b6476">Kademe</text>
                <text x="180" y="116" text-anchor="end" font-size="8" font-weight="700" fill="#5b6476">Yüksek</text>
                <g id="sc-el-needle" class="meter-needle">
                  <line x1="100" y1="104" x2="100" y2="38" stroke="#121622" stroke-width="3" stroke-linecap="round" />
                  <circle cx="100" cy="104" r="6" fill="#ff6b43" stroke="#ffffff" stroke-width="2" />
                </g>
              </svg>
              <div class="text-xs space-y-1 text-center sm:text-left">
                <div class="text-[11px] font-bold text-[#5b6476]">Anlık Enerji İbresi</div>
                <div id="sc-el-mj" class="font-extrabold text-sm text-[#121622] num-tabular">—</div>
                <div id="sc-el-zone" class="text-[11px] font-semibold text-[#059669]">Sürgüyü hareket ettirin</div>
              </div>
            </div>

            <input id="sc-el" type="range" min="-60" max="100" step="1" value="${scenarioState.elecPct}" class="editorial-slider w-full text-[#ff6b43]" aria-label="Elektrik yüzde değişimi" />
            <div class="flex justify-between text-[10px] text-[#5b6476] font-semibold"><span>-%60 Tasarruf</span><span>0% Mevcut</span><span>+%100 Artış</span></div>

            <div class="grid grid-cols-2 gap-3 pt-1">
              <div class="bg-white/90 p-3.5 rounded-2xl border border-white shadow-xs">
                <div class="text-[11px] text-[#5b6476]">Mevcut Durum</div>
                <div class="text-lg font-extrabold num-tabular mt-0.5 text-[#121622]">${formatNum(cur.elec_kwh, 1)} kWh</div>
                <div class="text-xs font-semibold text-[#5b6476] num-tabular">${cur.elec_estimate?.status === 'ok' ? formatMoney(cur.elec_estimate.total, cur.elec_estimate.currency) : 'Tarife eksik'}</div>
              </div>
              <div class="bg-white/95 p-3.5 rounded-2xl border-2 border-[#ff8450]/45 shadow-xs">
                <div class="text-[11px] text-[#5b6476]">Yeni Senaryo</div>
                <div id="sc-el-kwh" class="text-lg font-extrabold num-tabular text-[#c2410c] mt-0.5">—</div>
                <div id="sc-el-bill" class="text-xs font-extrabold num-tabular text-[#121622]">—</div>
              </div>
            </div>
            <div id="sc-el-save" class="p-3 rounded-2xl text-xs font-bold"></div>
            <div id="sc-el-tier" class="hidden p-2.5 rounded-xl bubble-tint-mint text-[#047857] text-[11px] font-bold"></div>
          </article>

          <!-- Su Senaryo Kartı + Canlı Cam Su Tankı -->
          <article class="soft-bubble bubble-tint-water p-5 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-extrabold text-sm text-[#0369a1] inline-flex items-center gap-1.5"><i data-lucide="droplets" class="w-4 h-4"></i> Su Değişimi</span>
              <span id="sc-wa-badge" class="px-3 py-0.5 rounded-full text-xs font-extrabold num-tabular bg-white/90 border border-white shadow-xs">${scenarioState.waterPct > 0 ? '+' : ''}${scenarioState.waterPct}%</span>
            </div>

            <!-- Canlı Cam Su Tankı -->
            <div class="bg-white/90 rounded-2xl border border-white shadow-xs p-3 flex flex-col sm:flex-row items-center gap-4">
              <svg viewBox="0 0 130 120" class="w-32 h-28 shrink-0 select-none" aria-hidden="true">
                <defs>
                  <clipPath id="sc-tank-clip">
                    <rect x="26" y="12" width="78" height="96" rx="16" />
                  </clipPath>
                  <linearGradient id="scTankGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#53dcfe" stop-opacity="0.9" />
                    <stop offset="100%" stop-color="#249ef8" stop-opacity="0.95" />
                  </linearGradient>
                </defs>
                <rect x="26" y="12" width="78" height="96" rx="16" fill="#f0faff" stroke="#249ef8" stroke-width="2" />
                <g clip-path="url(#sc-tank-clip)">
                  <rect id="sc-wa-tank-rect" class="water-tank-fill" x="26" y="54" width="78" height="54" fill="url(#scTankGrad)" />
                </g>
                <line id="sc-wa-base-line" x1="20" y1="60" x2="110" y2="60" stroke="#121622" stroke-width="1.3" stroke-dasharray="3 3" />
                <text x="65" y="117" text-anchor="middle" font-size="8" font-weight="700" fill="#5b6476">Kesikli çizgi: Mevcut</text>
              </svg>
              <div class="text-xs space-y-1 text-center sm:text-left">
                <div class="text-[11px] font-bold text-[#5b6476]">Canlı Su Haznesi</div>
                <div id="sc-wa-liters" class="font-extrabold text-sm text-[#121622] num-tabular">—</div>
                <div id="sc-wa-carboys" class="text-[11px] font-semibold text-[#0284c7]">—</div>
              </div>
            </div>

            <input id="sc-wa" type="range" min="-60" max="100" step="1" value="${scenarioState.waterPct}" class="editorial-slider w-full text-[#249ef8]" aria-label="Su yüzde değişimi" />
            <div class="flex justify-between text-[10px] text-[#5b6476] font-semibold"><span>-%60 Tasarruf</span><span>0% Mevcut</span><span>+%100 Artış</span></div>

            <div class="grid grid-cols-2 gap-3 pt-1">
              <div class="bg-white/90 p-3.5 rounded-2xl border border-white shadow-xs">
                <div class="text-[11px] text-[#5b6476]">Mevcut Durum</div>
                <div class="text-lg font-extrabold num-tabular mt-0.5 text-[#121622]">${formatNum(cur.water_m3, 2)} m³</div>
                <div class="text-xs font-semibold text-[#5b6476] num-tabular">${cur.water_estimate?.status === 'ok' ? formatMoney(cur.water_estimate.total, cur.water_estimate.currency) : 'Tarife eksik'}</div>
              </div>
              <div class="bg-white/95 p-3.5 rounded-2xl border-2 border-[#249ef8]/45 shadow-xs">
                <div class="text-[11px] text-[#5b6476]">Yeni Senaryo</div>
                <div id="sc-wa-m3" class="text-lg font-extrabold num-tabular text-[#0284c7] mt-0.5">—</div>
                <div id="sc-wa-bill" class="text-xs font-extrabold num-tabular text-[#121622]">—</div>
              </div>
            </div>
            <div id="sc-wa-save" class="p-3 rounded-2xl text-xs font-bold"></div>
            <div id="sc-wa-tier" class="hidden p-2.5 rounded-xl bubble-tint-mint text-[#047857] text-[11px] font-bold"></div>
          </article>
        </div>

        <div id="sc-total-banner" class="p-4 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#7c5cff] text-white flex flex-wrap items-center justify-between gap-3 text-xs px-6"></div>
      </div>
    `;

    const habitGridEl = document.getElementById('sc-habit-grid');
    const habitSummaryEl = document.getElementById('sc-habit-summary');
    const habitClearBtn = document.getElementById('sc-habit-clear');
    const habitCountEl = document.getElementById('sc-habit-count');

    const renderHabitSummary = () => {
      const selectedList = HOUSEHOLD_MICRO_HABITS.filter(h => scenarioState.selectedHabits.has(h.id));
      if (habitClearBtn) habitClearBtn.classList.toggle('hidden', selectedList.length === 0);
      if (habitCountEl) habitCountEl.textContent = String(selectedList.length);

      let sumKwh = 0;
      let sumM3 = 0;
      for (const h of selectedList) {
        sumKwh += h.deltaKwh;
        sumM3 += h.deltaM3;
      }
      sumKwh = Math.round(sumKwh * 100) / 100;
      sumM3 = Math.round(sumM3 * 100) / 100;

      const newE = cur.elec_kwh != null ? Math.max(0, Math.round((baseEVal + sumKwh) * 100) / 100) : null;
      const newW = cur.water_m3 != null ? Math.max(0, Math.round((baseWVal + sumM3) * 100) / 100) : null;
      const newEstE = newE !== null ? computeClientBillEstimate(newE, eTariff) : { status: 'incomplete', total: null };
      const newEstW = newW !== null ? computeClientBillEstimate(newW, wTariff) : { status: 'incomplete', total: null };

      const diffE = newEstE.status === 'ok' && baseEstEForHabits.status === 'ok'
        ? Math.round((newEstE.total - baseEstEForHabits.total) * 100) / 100
        : null;
      const diffW = newEstW.status === 'ok' && baseEstWForHabits.status === 'ok'
        ? Math.round((newEstW.total - baseEstWForHabits.total) * 100) / 100
        : null;

      let netMoneyText = 'Tarife bilgisi eksik';
      let yearlyMoneyText = '—';
      let netTone = 'text-[#475569]';
      if (diffE !== null && diffW !== null) {
        if (newEstE.currency === newEstW.currency) {
          const net = Math.round((diffE + diffW) * 100) / 100;
          if (net < 0) {
            netMoneyText = `-${formatMoney(Math.abs(net), newEstE.currency)} / ay`;
            yearlyMoneyText = `-${formatMoney(Math.abs(net) * 12, newEstE.currency)} / yıl`;
            netTone = 'text-[#059669]';
          } else if (net > 0) {
            netMoneyText = `+${formatMoney(net, newEstE.currency)} / ay`;
            yearlyMoneyText = `+${formatMoney(net * 12, newEstE.currency)} / yıl`;
            netTone = 'text-[#be123c]';
          } else {
            netMoneyText = formatMoney(0, newEstE.currency);
            yearlyMoneyText = formatMoney(0, newEstE.currency);
          }
        } else {
          netMoneyText = `⚡ ${diffE >= 0 ? '+' : '-'}${formatMoney(Math.abs(diffE), newEstE.currency)} | 💧 ${diffW >= 0 ? '+' : '-'}${formatMoney(Math.abs(diffW), newEstW.currency)}`;
          yearlyMoneyText = `⚡ ${diffE >= 0 ? '+' : '-'}${formatMoney(Math.abs(diffE) * 12, newEstE.currency)} | 💧 ${diffW >= 0 ? '+' : '-'}${formatMoney(Math.abs(diffW) * 12, newEstW.currency)}`;
          netTone = 'text-[#1e293b]';
        }
      } else if (diffE !== null) {
        netMoneyText = `${diffE > 0 ? '+' : diffE < 0 ? '-' : ''}${formatMoney(Math.abs(diffE), newEstE.currency)} / ay`;
        yearlyMoneyText = `${diffE > 0 ? '+' : diffE < 0 ? '-' : ''}${formatMoney(Math.abs(diffE) * 12, newEstE.currency)} / yıl`;
        netTone = diffE < 0 ? 'text-[#059669]' : diffE > 0 ? 'text-[#be123c]' : 'text-[#475569]';
      } else if (diffW !== null) {
        netMoneyText = `${diffW > 0 ? '+' : diffW < 0 ? '-' : ''}${formatMoney(Math.abs(diffW), newEstW.currency)} / ay`;
        yearlyMoneyText = `${diffW > 0 ? '+' : diffW < 0 ? '-' : ''}${formatMoney(Math.abs(diffW) * 12, newEstW.currency)} / yıl`;
        netTone = diffW < 0 ? 'text-[#059669]' : diffW > 0 ? 'text-[#be123c]' : 'text-[#475569]';
      }

      const tierAlerts = [];
      if (eTariff?.pricing_mode === 'tiered' && baseEstEForHabits.active_tier && newEstE.active_tier && newEstE.active_tier !== baseEstEForHabits.active_tier) {
        tierAlerts.push(
          newEstE.active_tier < baseEstEForHabits.active_tier
            ? `⚡ Kademe Düşüşü: Elektrik ${baseEstEForHabits.active_tier}. kademeden ${newEstE.active_tier}. kademeye düşüyor!`
            : `⚠️ Kademe Artışı: Elektrik ${baseEstEForHabits.active_tier}. kademeden ${newEstE.active_tier}. kademeye yükseliyor!`
        );
      }
      if (wTariff?.pricing_mode === 'tiered' && baseEstWForHabits.active_tier && newEstW.active_tier && newEstW.active_tier !== baseEstWForHabits.active_tier) {
        tierAlerts.push(
          newEstW.active_tier < baseEstWForHabits.active_tier
            ? `💧 Kademe Düşüşü: Su ${baseEstWForHabits.active_tier}. kademeden ${newEstW.active_tier}. kademeye düşüyor!`
            : `⚠️ Kademe Artışı: Su ${baseEstWForHabits.active_tier}. kademeden ${newEstW.active_tier}. kademeye yükseliyor!`
        );
      }

      habitSummaryEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-[#1e293b]">
            ${selectedList.length === 0
              ? '👆 Yukarıdaki alışkanlık baloncuklarından bir veya birkaçını seçerek faturana etkisini birleştir.'
              : `✅ ${selectedList.length} alışkanlık seçildi (${sumKwh >= 0 ? '+' : ''}${formatNum(sumKwh, 1)} kWh • ${sumM3 >= 0 ? '+' : ''}${formatNum(sumM3, 2)} m³)`}
          </div>
          <button id="sc-apply-habits-btn" type="button" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition disabled:opacity-45" ${selectedList.length === 0 ? 'disabled' : ''}>
            Bu Alışkanlıkları Senaryo Kadranına Aktar →
          </button>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="bg-white/90 rounded-[1.4rem] p-3.5 border border-white shadow-xs">
            <div class="text-[11px] font-bold text-[#64748b]">⚡ Yeni Elektrik</div>
            <div class="text-base font-extrabold num-tabular text-[#c2590a] mt-0.5">${newE !== null ? `${formatNum(newE, 1)} kWh` : '—'}</div>
            <div class="text-xs font-bold text-[#1e293b] num-tabular">${newEstE.status === 'ok' ? formatMoney(newEstE.total, newEstE.currency) : 'Tarife eksik'}</div>
          </div>
          <div class="bg-white/90 rounded-[1.4rem] p-3.5 border border-white shadow-xs">
            <div class="text-[11px] font-bold text-[#64748b]">💧 Yeni Su</div>
            <div class="text-base font-extrabold num-tabular text-[#0284c7] mt-0.5">${newW !== null ? `${formatNum(newW, 2)} m³` : '—'} <span class="text-[10px] font-semibold text-[#64748b]">(${newW !== null ? `${formatNum(newW * 1000, 0)} L` : '—'})</span></div>
            <div class="text-xs font-bold text-[#1e293b] num-tabular">${newEstW.status === 'ok' ? formatMoney(newEstW.total, newEstW.currency) : 'Tarife eksik'}</div>
          </div>
          <div class="bg-white/90 rounded-[1.4rem] p-3.5 border border-white shadow-xs">
            <div class="text-[11px] font-bold text-[#64748b]">📊 Aylık Net Fatura Farkı</div>
            <div class="text-base font-extrabold num-tabular ${netTone} mt-0.5">${netMoneyText}</div>
            <div class="text-[10px] font-semibold text-[#64748b]">${sumKwh < 0 || sumM3 < 0 ? 'Tasarruf / Değişim' : sumKwh > 0 || sumM3 > 0 ? 'Ek Tüketim Etkisi' : 'Baz dönem'}</div>
          </div>
          <div class="bg-white/90 rounded-[1.4rem] p-3.5 border border-white shadow-xs">
            <div class="text-[11px] font-bold text-[#64748b]">📅 Yıllık 12 Ay Etki</div>
            <div class="text-base font-extrabold num-tabular ${netTone} mt-0.5">${yearlyMoneyText}</div>
            <div class="text-[10px] font-semibold text-[#64748b]">12 ay aynı alışkanlıkla</div>
          </div>
        </div>

        ${tierAlerts.length ? `
          <div class="flex flex-wrap gap-2">
            ${tierAlerts.map(msg => `<div class="px-3.5 py-2 rounded-full bg-white/95 border border-[#a7f3d0] text-[11px] font-extrabold text-[#065f46]">${esc(msg)}</div>`).join('')}
          </div>
        ` : ''}
      `;

      const applyBtn = document.getElementById('sc-apply-habits-btn');
      if (applyBtn) {
        applyBtn.onclick = () => {
          const pctE = baseEVal > 0 ? Math.max(-60, Math.min(100, Math.round((sumKwh / baseEVal) * 100))) : 0;
          const pctW = baseWVal > 0 ? Math.max(-60, Math.min(100, Math.round((sumM3 / baseWVal) * 100))) : 0;
          scenarioState.elecPct = pctE;
          scenarioState.waterPct = pctW;
          elSlider.value = pctE;
          waSlider.value = pctW;
          updateScenarioVisuals(true);
          elSlider.scrollIntoView({ behavior: 'smooth', block: 'center' });
          showToast(`Seçili alışkanlıklar kadranlara aktarıldı (Elektrik: ${pctE > 0 ? '+' : ''}${pctE}%, Su: ${pctW > 0 ? '+' : ''}${pctW}%).`);
        };
      }
    };

    const renderHabitCards = () => {
      const filtered = scenarioState.habitFilter === 'all'
        ? HOUSEHOLD_MICRO_HABITS
        : HOUSEHOLD_MICRO_HABITS.filter(h => h.category === scenarioState.habitFilter);

      habitGridEl.innerHTML = filtered.map(h => {
        const isSelected = scenarioState.selectedHabits.has(h.id);
        const isInc = h.category === 'increase';
        const selCls = isSelected ? (isInc ? 'is-selected-inc' : 'is-selected-save') : '';
        const imp = computeHabitIndividualImpact(h);
        const moneyBadge = imp.ok
          ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold num-tabular ${imp.diff < 0 ? 'bg-[#dcfce7] text-[#15803d]' : imp.diff > 0 ? 'bg-[#ffe4e6] text-[#be123c]' : 'bg-[#f1f5f9] text-[#475569]'}">${imp.diff < 0 ? `≈ -${formatMoney(Math.abs(imp.diff), imp.currency)}/ay` : imp.diff > 0 ? `≈ +${formatMoney(imp.diff, imp.currency)}/ay` : '0/ay'}</span>`
          : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#64748b]">Tarife eksik</span>`;

        const catBadge = h.category === 'elec_save'
          ? '<span class="text-[10px] font-extrabold text-[#c2590a]">⚡ Elektrik Tasarrufu</span>'
          : h.category === 'water_save'
            ? '<span class="text-[10px] font-extrabold text-[#0284c7]">💧 Su Tasarrufu</span>'
            : '<span class="text-[10px] font-extrabold text-[#be123c]">📈 Ek Tüketim</span>';

        return `
          <button type="button" data-habit-id="${esc(h.id)}" aria-pressed="${isSelected ? 'true' : 'false'}" class="habit-bubble-card ${selCls}">
            <div class="flex items-center justify-between gap-2 w-full">
              <div class="flex items-center gap-1.5">
                <span class="text-base leading-none">${h.icon}</span>
                ${catBadge}
              </div>
              <span class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold ${isSelected ? (isInc ? 'bg-[#e11d48] text-white' : 'bg-[#10b981] text-white') : 'bg-[#e2e8f0]/80 text-[#64748b]'}">
                ${isSelected ? '✓' : '+'}
              </span>
            </div>
            <div class="text-xs font-bold text-[#121622] leading-snug">${esc(h.title)}</div>
            <div class="flex flex-wrap items-center justify-between gap-1.5 w-full pt-1">
              <span class="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#e2e8f0] text-[10px] font-extrabold num-tabular text-[#334155]">${esc(formatHabitUnitChip(h))}</span>
              ${moneyBadge}
            </div>
          </button>
        `;
      }).join('');

      habitGridEl.querySelectorAll('[data-habit-id]').forEach(card => {
        card.onclick = () => {
          const hid = card.dataset.habitId;
          if (scenarioState.selectedHabits.has(hid)) scenarioState.selectedHabits.delete(hid);
          else scenarioState.selectedHabits.add(hid);
          renderHabitCards();
          renderHabitSummary();
        };
      });
    };

    el.querySelectorAll('[data-habit-filter]').forEach(btn => {
      btn.onclick = () => {
        scenarioState.habitFilter = btn.dataset.habitFilter;
        el.querySelectorAll('[data-habit-filter]').forEach(b => b.classList.toggle('is-active', b.dataset.habitFilter === scenarioState.habitFilter));
        renderHabitCards();
      };
    });

    if (habitClearBtn) {
      habitClearBtn.onclick = () => {
        scenarioState.selectedHabits.clear();
        renderHabitCards();
        renderHabitSummary();
      };
    }

    renderHabitCards();
    renderHabitSummary();

    const elSlider = document.getElementById('sc-el');
    const waSlider = document.getElementById('sc-wa');

    const updateScenarioVisuals = (verifyServer = false) => {
      const ep = scenarioState.elecPct;
      const wp = scenarioState.waterPct;
      styleSliderTrack(elSlider, ep);
      styleSliderTrack(waSlider, wp);

      document.getElementById('sc-el-badge').textContent = `${ep > 0 ? '+' : ''}${ep}%`;
      document.getElementById('sc-wa-badge').textContent = `${wp > 0 ? '+' : ''}${wp}%`;

      const baseE = cur.elec_kwh;
      const baseW = cur.water_m3;
      const newE = baseE !== null ? Math.max(0, Math.round(baseE * (1 + ep / 100) * 100) / 100) : null;
      const newW = baseW !== null ? Math.max(0, Math.round(baseW * (1 + wp / 100) * 100) / 100) : null;

      const baseEstE = cur.elec_estimate;
      const newEstE = computeClientBillEstimate(newE, eTariff);
      const baseEstW = cur.water_estimate;
      const newEstW = computeClientBillEstimate(newW, wTariff);

      // Silky 60fps smooth animated counters + Canlı Analog Kadran & Su Tankı güncellemesi
      if (newE !== null) {
        const prevE = scenarioState.elecDisplayed.kwh ?? newE;
        animateValue('el_kwh', prevE, newE, 170, v => {
          scenarioState.elecDisplayed.kwh = v;
          const node = document.getElementById('sc-el-kwh');
          if (node) node.textContent = `${formatNum(v, 1)} kWh`;
        });
        const maxScaleE = Math.max((state.elec_goal_kwh || 240) * 1.8, (baseE || 200) * 1.6, 100);
        const ratioE = Math.min(1, Math.max(0, newE / maxScaleE));
        const angle = -82 + ratioE * 164;
        const needle = document.getElementById('sc-el-needle');
        if (needle) needle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
        const mjNode = document.getElementById('sc-el-mj');
        if (mjNode) mjNode.textContent = `${formatNum(newE * 3.6, 1)} MJ (${formatNum(newE / (cur.period_days || 30), 1)} kWh/gün)`;
        const zoneNode = document.getElementById('sc-el-zone');
        if (zoneNode) {
          const goalE = state.elec_goal_kwh || 240;
          zoneNode.textContent = newE <= goalE ? `Hedefin altında (≤ ${formatNum(goalE, 0)} kWh)` : `Hedefin ${formatNum(newE - goalE, 1)} kWh üzerinde`;
          zoneNode.className = `text-[11px] font-semibold ${newE <= goalE ? 'text-[#059669]' : 'text-[#c2410c]'}`;
        }
      }
      if (newEstE.status === 'ok' && baseEstE?.status === 'ok') {
        const prevTot = scenarioState.elecDisplayed.total ?? newEstE.total;
        animateValue('el_tot', prevTot, newEstE.total, 170, v => {
          scenarioState.elecDisplayed.total = v;
          const node = document.getElementById('sc-el-bill');
          if (node) node.textContent = formatMoney(v, newEstE.currency);
        });
        const save = Math.round((baseEstE.total - newEstE.total) * 100) / 100;
        const saveBox = document.getElementById('sc-el-save');
        if (save > 0) {
          saveBox.className = 'p-3 rounded-2xl text-xs font-bold bubble-tint-mint text-[#047857]';
          saveBox.innerHTML = `Aylık Tasarruf: <span class="num-tabular">${formatMoney(save, newEstE.currency)}</span> • Yıllık (×12): <span class="num-tabular">${formatMoney(save * 12, newEstE.currency)}</span>`;
        } else if (save < 0) {
          saveBox.className = 'p-3 rounded-2xl text-xs font-bold bg-[#ffe4e6] text-[#be123c]';
          saveBox.innerHTML = `Aylık Ek Maliyet: <span class="num-tabular">+${formatMoney(Math.abs(save), newEstE.currency)}</span> • Yıllık: <span class="num-tabular">+${formatMoney(Math.abs(save) * 12, newEstE.currency)}</span>`;
        } else {
          saveBox.className = 'p-3 rounded-2xl text-xs font-semibold bg-white/90 border border-white text-[#5b6476]';
          saveBox.textContent = 'Mevcut tüketim ile aynı tutar.';
        }
        const tierBox = document.getElementById('sc-el-tier');
        if (eTariff?.pricing_mode === 'tiered' && baseEstE.active_tier && newEstE.active_tier && newEstE.active_tier !== baseEstE.active_tier) {
          tierBox.classList.remove('hidden');
          tierBox.textContent = newEstE.active_tier < baseEstE.active_tier
            ? `Harika! ${baseEstE.active_tier}. kademeden daha ucuz olan ${newEstE.active_tier}. kademeye düşüyorsun!`
            : `Dikkat: ${baseEstE.active_tier}. kademeden daha yüksek olan ${newEstE.active_tier}. kademeye geçiyorsun.`;
        } else {
          tierBox.classList.add('hidden');
        }
      } else {
        document.getElementById('sc-el-bill').textContent = 'Tarife eksik';
        const saveBox = document.getElementById('sc-el-save');
        saveBox.className = 'p-3 rounded-2xl text-xs font-semibold bg-[#fef3c7] text-[#78350f]';
        saveBox.textContent = 'Aktif elektrik tarifesi eksik veya tamamlanmadığı için senaryo tutarı hesaplanamadı.';
      }

      if (newW !== null) {
        const prevW = scenarioState.waterDisplayed.m3 ?? newW;
        animateValue('wa_m3', prevW, newW, 170, v => {
          scenarioState.waterDisplayed.m3 = v;
          const node = document.getElementById('sc-wa-m3');
          if (node) node.textContent = `${formatNum(v, 2)} m³`;
        });
        const maxScaleW = Math.max((baseW || 12) * 1.9, (state.water_goal_m3 || 10) * 1.8, 5);
        const hNew = Math.round(96 * Math.min(1, Math.max(0.05, newW / maxScaleW)));
        const yNew = 12 + (96 - hNew);
        const yBase = 12 + (96 - Math.round(96 * Math.min(1, Math.max(0.05, (baseW || 0) / maxScaleW))));
        const tankRect = document.getElementById('sc-wa-tank-rect');
        if (tankRect) { tankRect.setAttribute('y', String(yNew)); tankRect.setAttribute('height', String(hNew)); }
        const baseLine = document.getElementById('sc-wa-base-line');
        if (baseLine) { baseLine.setAttribute('y1', String(yBase)); baseLine.setAttribute('y2', String(yBase)); }
        const litNode = document.getElementById('sc-wa-liters');
        if (litNode) litNode.textContent = `${formatNum(newW * 1000, 0)} Litre / ay`;
        const carbNode = document.getElementById('sc-wa-carboys');
        if (carbNode && baseW !== null) {
          const diffL = (baseW - newW) * 1000;
          const carboys = Math.round(Math.abs(diffL) / 19);
          carbNode.textContent = diffL > 5
            ? `Ayda ≈ ${formatNum(carboys, 0)} damacana (19 L) tasarruf!`
            : diffL < -5
              ? `Ayda ≈ +${formatNum(carboys, 0)} damacana ek kullanım`
              : 'Mevcut su seviyesiyle aynı';
          carbNode.className = `text-[11px] font-semibold ${diffL > 5 ? 'text-[#059669]' : diffL < -5 ? 'text-[#be123c]' : 'text-[#0284c7]'}`;
        }
      }
      if (newEstW.status === 'ok' && baseEstW?.status === 'ok') {
        const prevTot = scenarioState.waterDisplayed.total ?? newEstW.total;
        animateValue('wa_tot', prevTot, newEstW.total, 170, v => {
          scenarioState.waterDisplayed.total = v;
          const node = document.getElementById('sc-wa-bill');
          if (node) node.textContent = formatMoney(v, newEstW.currency);
        });
        const save = Math.round((baseEstW.total - newEstW.total) * 100) / 100;
        const saveBox = document.getElementById('sc-wa-save');
        if (save > 0) {
          saveBox.className = 'p-3 rounded-2xl text-xs font-bold bubble-tint-mint text-[#047857]';
          saveBox.innerHTML = `Aylık Tasarruf: <span class="num-tabular">${formatMoney(save, newEstW.currency)}</span> • Yıllık (×12): <span class="num-tabular">${formatMoney(save * 12, newEstW.currency)}</span>`;
        } else if (save < 0) {
          saveBox.className = 'p-3 rounded-2xl text-xs font-bold bg-[#ffe4e6] text-[#be123c]';
          saveBox.innerHTML = `Aylık Ek Maliyet: <span class="num-tabular">+${formatMoney(Math.abs(save), newEstW.currency)}</span> • Yıllık: <span class="num-tabular">+${formatMoney(Math.abs(save) * 12, newEstW.currency)}</span>`;
        } else {
          saveBox.className = 'p-3 rounded-2xl text-xs font-semibold bg-white/90 border border-white text-[#5b6476]';
          saveBox.textContent = 'Mevcut tüketim ile aynı tutar.';
        }
        const tierBox = document.getElementById('sc-wa-tier');
        if (wTariff?.pricing_mode === 'tiered' && baseEstW.active_tier && newEstW.active_tier && newEstW.active_tier !== baseEstW.active_tier) {
          tierBox.classList.remove('hidden');
          tierBox.textContent = newEstW.active_tier < baseEstW.active_tier
            ? `Harika! Su tüketiminde ${baseEstW.active_tier}. kademeden ${newEstW.active_tier}. kademeye düşüyorsun!`
            : `Dikkat: Su tüketiminde ${baseEstW.active_tier}. kademeden ${newEstW.active_tier}. kademeye geçiyorsun.`;
        } else {
          tierBox.classList.add('hidden');
        }
      } else {
        document.getElementById('sc-wa-bill').textContent = 'Tarife eksik';
        const saveBox = document.getElementById('sc-wa-save');
        saveBox.className = 'p-3 rounded-2xl text-xs font-semibold bg-[#fef3c7] text-[#78350f]';
        saveBox.textContent = 'Aktif su tarifesi eksik veya tamamlanmadığı için senaryo tutarı hesaplanamadı.';
      }

      // Combined summary banner (only combine if same currency!)
      const totBanner = document.getElementById('sc-total-banner');
      if (newEstE.status === 'ok' && newEstW.status === 'ok' && baseEstE?.status === 'ok' && baseEstW?.status === 'ok') {
        if (newEstE.currency === newEstW.currency) {
          const combSave = (baseEstE.total - newEstE.total) + (baseEstW.total - newEstW.total);
          totBanner.innerHTML = `
            <div>
              <div class="text-[11px] text-[#bbf7d0] font-semibold">Toplam Birleşik Etki (${esc(newEstE.currency)})</div>
              <div class="text-base font-extrabold num-tabular mt-0.5">${combSave >= 0 ? `Ayda ${formatMoney(combSave, newEstE.currency)} tasarruf` : `Ayda ${formatMoney(Math.abs(combSave), newEstE.currency)} ek maliyet`}</div>
            </div>
            <div class="text-right">
              <div class="text-[11px] text-[#bbf7d0]">Yıllık Projeksiyon (12 Ay)</div>
              <div class="text-lg font-extrabold num-tabular">${combSave >= 0 ? formatMoney(combSave * 12, newEstE.currency) : `+${formatMoney(Math.abs(combSave) * 12, newEstE.currency)}`}</div>
            </div>
          `;
        } else {
          totBanner.innerHTML = `<span>Elektrik (${esc(newEstE.currency)}) ve Su (${esc(newEstW.currency)}) farklı para birimlerinde olduğu için birleşik toplam gösterilmiyor.</span>`;
        }
      } else {
        totBanner.innerHTML = `<span>Birleşik senaryo özeti için hem elektrik hem de su için aktif tarife tanımlanmalıdır.</span>`;
      }

      if (verifyServer) {
        clearTimeout(scenarioState.debounceTimer);
        scenarioState.debounceTimer = setTimeout(async () => {
          const seq = ++scenarioState.reqSeq;
          const res = await fetch('/api/scenarios', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month_key: cur.month_key, elec_pct: scenarioState.elecPct, water_pct: scenarioState.waterPct }),
          });
          if (!res.ok || seq !== scenarioState.reqSeq) return;
          const d = await res.json();
          if (d.electricity?.status === 'ok' && document.getElementById('sc-el-bill')) {
            document.getElementById('sc-el-bill').textContent = formatMoney(d.electricity.new_estimate.total, d.electricity.new_estimate.currency);
          }
          if (d.water?.status === 'ok' && document.getElementById('sc-wa-bill')) {
            document.getElementById('sc-wa-bill').textContent = formatMoney(d.water.new_estimate.total, d.water.new_estimate.currency);
          }
        }, 180);
      }
    };

    elSlider.oninput = (e) => {
      scenarioState.elecPct = Number(e.target.value);
      updateScenarioVisuals(true);
    };
    waSlider.oninput = (e) => {
      scenarioState.waterPct = Number(e.target.value);
      updateScenarioVisuals(true);
    };
    document.getElementById('sc-month').onchange = (e) => {
      selectedMonthKey = e.target.value;
      fetchState(selectedMonthKey);
    };
    el.querySelectorAll('[data-sc-preset]').forEach(btn => {
      btn.onclick = () => {
        const [ep, wp] = btn.dataset.scPreset.split(',').map(Number);
        scenarioState.elecPct = ep;
        scenarioState.waterPct = wp;
        elSlider.value = ep;
        waSlider.value = wp;
        updateScenarioVisuals(true);
      };
    });

    const mountInlineGame = () => {
      cleanupInlineGame();
      inlineGameRunning = true;
      const mountEl = document.getElementById('sc-game-mount');
      if (!mountEl || !window.EnerjiGames) return;
      const goalBonus = Boolean(cur?.elec_goal?.has_goal && cur.elec_goal.percent <= 100);
      if (activeInlineGame === 'eco_farm') {
        inlineGameUnmount = window.EnerjiGames.mountEcoFarm(mountEl, {
          initialState: state.farm_state,
          isGuest: Boolean(ephemeralGuestId || state.is_guest_session),
          getEpBalance: () => state.wallet?.points ?? 0,
          goalBonus,
          onSaveFarm: saveFarmState,
          onEarnPoints: (pts, sc, reason) => {
            earnGamePoints('eco_farm', pts, sc);
            showToast(`🌾 Çiftlik Diyarı${reason ? ` (${reason})` : ''}: +${pts} EP kazandın!`);
          },
        });
      } else {
        inlineGameUnmount = window.EnerjiGames.mountBrickBreaker(mountEl, {
          highScore: state.wallet?.high_scores?.brick_breaker || 0,
          onEarnPoints: (pts, sc) => {
            earnGamePoints('brick_breaker', pts, sc);
            showToast(`🧱 Mikro Bricks: +${pts} EP cüzdanına eklendi!`);
          },
        });
      }
    };

    const gameCenterEl = document.getElementById('sc-game-center');
    const renderGameCenter = () => {
      if (!gameCenterEl) return;
      if (!inlineGameRunning) {
        gameCenterEl.innerHTML = `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="game-preview-card flex flex-col justify-between gap-4 bg-gradient-to-br from-[#f0fdf4] via-[#ffffff] to-[#fef9c3]">
              <div class="flex items-start justify-between gap-3">
                <div class="space-y-1.5">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-extrabold">Rahatlatıcı Çiftlik • 2D Dünya</span>
                  <h4 class="font-editorial text-xl text-[#121622]">🌻 Güneşli Vadi Çiftliği</h4>
                  <p class="text-xs text-[#5b6476] leading-relaxed">Tilki çiftçinle buğday, ayçiçeği ve güneş panelli yapılar kur; hasat ettikçe EP kazan.</p>
                </div>
                <div class="w-16 h-16 rounded-[1.35rem] bg-gradient-to-br from-[#86efac] to-[#fde047] flex items-center justify-center text-3xl shadow-sm shrink-0">🦊</div>
              </div>
              <div class="flex items-center justify-between gap-2 pt-1">
                <span class="text-[11px] font-bold text-[#15803d]">Durum: Beklemede (0% CPU)</span>
                <button type="button" data-start-inline="eco_farm" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#22c55e] to-[#16a34a] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">
                  ▶ Oyunu Çalıştır
                </button>
              </div>
            </div>

            <div class="game-preview-card flex flex-col justify-between gap-4 bg-gradient-to-br from-[#18181b] via-[#1f2028] to-[#09090b] text-white border-[#2e2f34]">
              <div class="flex items-start justify-between gap-3">
                <div class="space-y-1.5">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#ea7b2e]/20 text-[#fb923c] text-[10px] font-extrabold">9:16 Dikey Arcade • Rekor: ${state.wallet?.high_scores?.brick_breaker || 0}</span>
                  <h4 class="font-editorial text-xl text-white">🧱 Mikro Bricks</h4>
                  <p class="text-xs text-[#cbd5e1] leading-relaxed">Turuncu kale &amp; mavi kule mikro tuğlalarını parçala; yalnızca fare ile barı yönetip EP topla.</p>
                </div>
                <div class="w-16 h-16 rounded-[1.35rem] bg-[#18181b] border border-[#3f3f46] flex flex-col items-center justify-center gap-1 p-2 shrink-0">
                  <div class="grid grid-cols-4 gap-0.5 w-full">
                    <span class="h-1.5 rounded-[2px] bg-[#ea7b2e]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#ea7b2e]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#2fa4de]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#2fa4de]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#767a80]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#ea7b2e]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#2fa4de]"></span>
                    <span class="h-1.5 rounded-[2px] bg-[#767a80]"></span>
                  </div>
                  <span class="w-2 h-2 rounded-full bg-white mt-0.5"></span>
                  <span class="w-7 h-1.5 rounded-full bg-[#e26b4b]"></span>
                </div>
              </div>
              <div class="flex items-center justify-between gap-2 pt-1">
                <span class="text-[11px] font-bold text-[#94a3b8]">Durum: Beklemede (0% CPU)</span>
                <button type="button" data-start-inline="brick_breaker" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#ea7b2e] to-[#e26b4b] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">
                  ▶ Oyunu Çalıştır
                </button>
              </div>
            </div>
          </div>
        `;
        gameCenterEl.querySelectorAll('[data-start-inline]').forEach(btn => {
          btn.onclick = () => {
            activeInlineGame = btn.dataset.startInline;
            inlineGameRunning = true;
            renderGameCenter();
            mountInlineGame();
          };
        });
      } else {
        const gameLabel = activeInlineGame === 'eco_farm' ? '🌻 Güneşli Vadi Çiftliği' : '🧱 Mikro Bricks';
        gameCenterEl.innerHTML = `
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-[#f8fafc] border border-[#e2e8f0]">
              <span class="text-xs font-extrabold text-[#121622]">Çalışıyor: ${gameLabel}</span>
              <button id="sc-stop-inline-game" type="button" class="px-4 py-1.5 rounded-full bg-[#be123c] text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition">
                ⏹ Oyunu Durdur
              </button>
            </div>
            <div id="sc-game-mount" class="min-h-[430px]"></div>
          </div>
        `;
        document.getElementById('sc-stop-inline-game').onclick = () => {
          cleanupInlineGame();
          renderGameCenter();
        };
      }
    };

    updateScenarioVisuals(false);
  }

  // ---------- 6B. OYUNLAR & YEŞİL VADİ (ağaç bahçesi + oyunlar — static/eco_arcade.js) ----------
  function renderGames() {
    cleanupInlineGame();
    const el = document.getElementById('panel-games');
    if (!el) return;
    const cur = getSelectedRecord();
    el.innerHTML = '<div class="paper-card p-4 sm:p-6"><div id="sc-game-mount"></div></div>';
    const mountEl = document.getElementById('sc-game-mount');
    if (!window.EcoArcade) {
      mountEl.textContent = 'Oyun motoru yüklenemedi.';
      return;
    }
    const goalBonus = Boolean(cur?.elec_goal?.has_goal && cur.elec_goal.percent <= 100);
    const classic = window.EnerjiGames ? [
      {
        id: 'eco_farm',
        title: 'Güneşli Vadi Çiftliği',
        emoji: '🌻',
        launch: (host) => window.EnerjiGames.mountEcoFarm(host, {
          initialState: state.farm_state,
          isGuest: Boolean(ephemeralGuestId || state.is_guest_session),
          getEpBalance: () => state.wallet?.points ?? 0,
          goalBonus,
          onSaveFarm: saveFarmState,
          onEarnPoints: (pts, sc, reason) => {
            earnGamePoints('eco_farm', pts, sc);
            showToast(`🌾 Çiftlik${reason ? ` (${reason})` : ''}: +${pts} EP kazandın!`);
          },
        }),
      },
      {
        id: 'brick_breaker',
        title: 'Mikro Bricks',
        emoji: '🧱',
        launch: (host) => window.EnerjiGames.mountBrickBreaker(host, {
          highScore: state.wallet?.high_scores?.brick_breaker || 0,
          onEarnPoints: (pts, sc) => {
            earnGamePoints('brick_breaker', pts, sc);
            showToast(`🧱 Mikro Bricks: +${pts} EP cüzdanına eklendi!`);
          },
        }),
      },
    ] : [];

    inlineGameRunning = true;
    inlineGameUnmount = window.EcoArcade.mountArcade(mountEl, {
      getWallet: () => state.wallet || {},
      earn: async (game, pts, score) => {
        try {
          const res = await fetch('/api/wallet/earn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ game, points: pts, score }),
          });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) {
            showToast(d.detail || 'Puan kaydedilemedi.', true);
            return null;
          }
          if (d.wallet) {
            state.wallet = d.wallet;
            updateWalletBadges();
          }
          return d.wallet || null;
        } catch (_e) {
          return null;
        }
      },
      classicGames: classic,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cleanupInlineGame();
    }
  });
  window.addEventListener('beforeunload', () => {
    cleanupInlineGame();
  });

  // ---------- INSTAGRAM STORIES BAR, ILLUSTRATED COVERS, ONBOARDING, ROOMS, GAMES & MEMBERSHIP ----------
  function getViewedStories() {
    try { return new Set(JSON.parse(localStorage.getItem('viewed_stories_v1') || '[]')); }
    catch (_e) { return new Set(); }
  }
  function markStoryViewed(key) {
    const s = getViewedStories();
    s.add(key);
    try { localStorage.setItem('viewed_stories_v1', JSON.stringify([...s])); } catch (_e) {}
  }

  function closeStoryModal() {
    if (typeof modalGameUnmount === 'function') {
      try { modalGameUnmount(); } catch (_e) {}
      modalGameUnmount = null;
    }
    if (typeof authCleanupPad === 'function') {
      try { authCleanupPad(); } catch (_e) {}
      authCleanupPad = null;
    }
    const modal = document.getElementById('story-modal');
    const card = document.getElementById('story-modal-card');
    if (card) card.classList.remove('is-wide', 'is-xl');
    if (modal) modal.classList.add('hidden');
  }

  function openStoryModal(html, opts = {}) {
    if (typeof modalGameUnmount === 'function') {
      try { modalGameUnmount(); } catch (_e) {}
      modalGameUnmount = null;
    }
    if (typeof authCleanupPad === 'function') {
      try { authCleanupPad(); } catch (_e) {}
      authCleanupPad = null;
    }
    const modal = document.getElementById('story-modal');
    const card = document.getElementById('story-modal-card');
    if (!modal || !card) return;
    card.classList.toggle('is-wide', Boolean(opts.wide));
    card.classList.toggle('is-xl', Boolean(opts.xl));
    card.innerHTML = html;
    modal.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  }

  function storyCoverBadge(kind, meta = {}) {
    if (kind === 'eco_farm') {
      return '<span class="story-cover-badge" style="background:rgba(21,128,61,0.92);color:#fff;">Çiftlik</span>';
    }
    if (kind === 'brick_breaker') {
      return '<span class="story-cover-badge" style="background:rgba(99,102,241,0.94);color:#fff;">Arcade</span>';
    }
    if (kind === 'membership') {
      return `<span class="story-cover-badge" style="background:rgba(15,23,42,0.88);color:#fde047;">${esc(meta.points ?? 0)} EP</span>`;
    }
    return `<span class="story-cover-badge" style="background:rgba(15,23,42,0.84);color:#fff;">${formatNum(meta.kwh, 0)} kWh</span>`;
  }

  function storyCoverSVG(kind, meta = {}) {
    if (kind === 'eco_farm') {
      return `
        <svg class="story-cover-svg" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="covFarmSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#7dd3fc" />
              <stop offset="100%" stop-color="#fef3c7" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#covFarmSky)" />
          <circle cx="50" cy="14" r="7" fill="#fde047" />
          <path d="M0 44 Q18 30 38 40 T64 38 V64 H0 Z" fill="#86efac" />
          <path d="M0 50 Q26 40 64 48 V64 H0 Z" fill="#22c55e" />
          <rect x="14" y="28" width="18" height="16" rx="2" fill="#ef4444" />
          <polygon points="11,29 23,19 35,29" fill="#b91c1c" />
          <rect x="20" y="35" width="6" height="9" rx="1" fill="#fef3c7" />
          <line x1="48" y1="22" x2="48" y2="42" stroke="#f8fafc" stroke-width="2" />
          <line x1="48" y1="22" x2="55" y2="17" stroke="#f8fafc" stroke-width="1.6" />
          <line x1="48" y1="22" x2="41" y2="18" stroke="#f8fafc" stroke-width="1.6" />
          <line x1="48" y1="22" x2="49" y2="30" stroke="#f8fafc" stroke-width="1.6" />
          <circle cx="48" cy="22" r="2" fill="#38bdf8" />
        </svg>
      `;
    }
    if (kind === 'brick_breaker') {
      return `
        <svg class="story-cover-svg" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="covBrickBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#1e1b4b" />
              <stop offset="100%" stop-color="#3b0764" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#covBrickBg)" />
          <rect x="7" y="10" width="14" height="6" rx="3" fill="#fb923c" />
          <rect x="25" y="10" width="14" height="6" rx="3" fill="#38bdf8" />
          <rect x="43" y="10" width="14" height="6" rx="3" fill="#34d399" />
          <rect x="14" y="19" width="15" height="6" rx="3" fill="#f472b6" />
          <rect x="33" y="19" width="15" height="6" rx="3" fill="#facc15" />
          <circle cx="34" cy="36" r="4.5" fill="#ffffff" />
          <circle cx="34" cy="36" r="7" fill="#38bdf8" opacity="0.28" />
          <rect x="18" y="48" width="28" height="5" rx="2.5" fill="#38bdf8" />
        </svg>
      `;
    }
    if (kind === 'membership') {
      return `
        <svg class="story-cover-svg" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="covCrownBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#7c3aed" />
              <stop offset="55%" stop-color="#2563eb" />
              <stop offset="100%" stop-color="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#covCrownBg)" />
          <circle cx="14" cy="16" r="2" fill="#fef08a" />
          <circle cx="50" cy="14" r="1.8" fill="#ffffff" />
          <path d="M16 40 L20 22 L32 30 L44 22 L48 40 Z" fill="#fde047" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" />
          <circle cx="20" cy="20" r="2.2" fill="#ffffff" />
          <circle cx="32" cy="17" r="2.5" fill="#ffffff" />
          <circle cx="44" cy="20" r="2.2" fill="#ffffff" />
        </svg>
      `;
    }
    const mNum = Number((meta.monthKey || '').split('-')[1]) || 1;
    let c1 = '#38bdf8', c2 = '#1d4ed8', orb = '#e0f2fe', hill = '#0ea5e9';
    if (mNum >= 3 && mNum <= 5) { c1 = '#6ee7b7'; c2 = '#10b981'; orb = '#fef08a'; hill = '#059669'; }
    else if (mNum >= 6 && mNum <= 8) { c1 = '#fdba74'; c2 = '#f97316'; orb = '#fef9c3'; hill = '#ea580c'; }
    else if (mNum >= 9 && mNum <= 11) { c1 = '#fb7185'; c2 = '#9333ea'; orb = '#fed7aa'; hill = '#be185d'; }
    const gid = `covM_${mNum}_${meta.idx ?? 0}`;
    return `
      <svg class="story-cover-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}" />
            <stop offset="100%" stop-color="${c2}" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill="url(#${gid})" />
        <circle cx="46" cy="18" r="8" fill="${orb}" opacity="0.88" />
        <path d="M0 44 Q22 30 42 42 T64 38 V64 H0 Z" fill="${hill}" opacity="0.72" />
        <text x="32" y="34" text-anchor="middle" font-size="13" font-weight="900" fill="#ffffff">${esc(meta.shortLabel || '')}</text>
      </svg>
    `;
  }

  function renderStoriesBar() {
    const bar = document.getElementById('stories-bar');
    const wallet = state.wallet || { points: 0, credits: [], high_scores: {} };
    updateWalletBadges();
    if (!bar) return;

    const viewed = getViewedStories();
    const recs = state.enriched_records || [];
    const monthShort = (k) => {
      const m = Number((k || '').split('-')[1]);
      return ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][m - 1] || k;
    };

    const specialCircles = [
      { id: 'game-farm', ring: 'ring-game', svg: storyCoverSVG('eco_farm'), badge: storyCoverBadge('eco_farm'), label: 'Çiftliğim' },
      { id: 'game-brick', ring: 'ring-quiz', svg: storyCoverSVG('brick_breaker'), badge: storyCoverBadge('brick_breaker'), label: 'Mikro Bricks' },
      { id: 'wallet', ring: 'ring-wallet', svg: storyCoverSVG('membership', { points: wallet.points }), badge: storyCoverBadge('membership', { points: wallet.points }), label: 'Üyelik' },
    ];

    bar.innerHTML = `
      ${specialCircles.map(s => `
        <button type="button" class="story-item" data-story-action="${s.id}">
          <span class="story-ring ${s.ring}">
            <span class="story-core">${s.svg}</span>
            ${s.badge}
          </span>
          <span class="story-label">${esc(s.label)}</span>
        </button>
      `).join('')}
      <div class="w-px h-12 bg-[#cbd5e1]/60 shrink-0 mx-0.5" aria-hidden="true"></div>
      ${recs.map((r, idx) => {
        const isViewed = viewed.has(r.month_key);
        const yr = (r.month_key || '').slice(2, 4);
        const mShort = monthShort(r.month_key);
        return `
          <button type="button" class="story-item" data-story-month-idx="${idx}">
            <span class="story-ring ring-month ${isViewed ? 'is-viewed' : ''}">
              <span class="story-core">${storyCoverSVG('month', { monthKey: r.month_key, shortLabel: mShort, kwh: r.elec_kwh, idx })}</span>
              ${storyCoverBadge('month', { kwh: r.elec_kwh })}
            </span>
            <span class="story-label">${esc(mShort)} '${esc(yr)}</span>
          </button>
        `;
      }).join('')}
    `;

    bar.querySelectorAll('[data-story-action]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.storyAction;
        if (act === 'game-farm') openEcoFarmModal();
        else if (act === 'game-brick') openBrickGameModal();
        else if (act === 'wallet') openWalletModal();
      };
    });
    bar.querySelectorAll('[data-story-month-idx]').forEach(btn => {
      btn.onclick = () => openMonthStory(Number(btn.dataset.storyMonthIdx));
    });
  }

  function openOnboardingBubble() {
    openStoryModal(`
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="px-3 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] text-[10px] font-extrabold uppercase">Hoş Geldin • Kişiselleştirilmiş Başlangıç</span>
          <h3 class="font-editorial text-2xl sm:text-3xl text-[#121622] mt-1">Evinde aylık ne kadar elektrik ve su kullanıyorsun?</h3>
          <p class="text-xs text-[#5b6476] mt-1">Yaklaşık tüketimini girersen tüm grafikler, fatura tahminleri ve odalar senin evine göre şekillenir. Dilersen tek tıkla <strong>Demo Verileri</strong> yükleyip siteyi rahatça gezebilirsin.</p>
        </div>
        <button id="ob-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold shrink-0" aria-label="Kapat">×</button>
      </div>

      <form id="ob-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-4 rounded-[22px] bg-[#fff7ed] border border-[#fed7aa] space-y-2">
            <label for="ob-elec" class="block text-xs font-extrabold text-[#c2410c]">⚡ Aylık Elektrik (kWh)</label>
            <input id="ob-elec" type="number" step="1" min="0" value="240" required class="paper-input w-full px-4 py-2.5 text-base font-extrabold" placeholder="Örn: 240" />
            <div class="text-[11px] text-[#9a3412]">Türkiye ortalama bir hane: 180 – 320 kWh</div>
          </div>
          <div class="p-4 rounded-[22px] bg-[#f0f9ff] border border-[#bae6fd] space-y-2">
            <label for="ob-water" class="block text-xs font-extrabold text-[#0369a1]">💧 Aylık Su (m³)</label>
            <input id="ob-water" type="number" step="0.5" min="0" value="11" required class="paper-input w-full px-4 py-2.5 text-base font-extrabold" placeholder="Örn: 11" />
            <div class="text-[11px] text-[#0c4a6e]">1 m³ = 1.000 Litre (ortalama 8 – 15 m³)</div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <button type="submit" class="flex-1 px-5 py-3 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 transition">
            ✨ Kendi Verilerimle Başla
          </button>
          <button id="ob-demo-btn" type="button" class="flex-1 px-5 py-3 rounded-full bg-[#f1f5f9] border border-[#cbd5e1] text-[#121622] text-xs sm:text-sm font-extrabold hover:bg-[#e2e8f0] transition">
            👀 Demo Verileriyle Siteyi Gez
          </button>
        </div>
      </form>
      <p class="text-[11px] text-[#5b6476] text-center">Merak etme — üstteki <strong>Başlangıç</strong> baloncuğundan veya Veri Yükle menüsünden istediğin zaman değiştirebilirsin.</p>
    `);

    const markDone = () => {
      try { localStorage.setItem('onboarding_dismissed_v3', '1'); } catch (_e) {}
    };

    document.getElementById('ob-close').onclick = () => {
      markDone();
      closeStoryModal();
    };

    document.getElementById('ob-demo-btn').onclick = async () => {
      markDone();
      await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'demo' }),
      });
      closeStoryModal();
      showToast('Demo verileri yüklendi — siteyi özgürce gezebilirsin!');
      fetchState();
    };

    document.getElementById('ob-form').onsubmit = async (e) => {
      e.preventDefault();
      const elecVal = parseFloat(document.getElementById('ob-elec').value);
      const waterVal = parseFloat(document.getElementById('ob-water').value);
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'custom', elec_kwh: elecVal, water_m3: waterVal }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.detail || 'Geçerli sayısal değerler girin.', true);
        return;
      }
      markDone();
      closeStoryModal();
      showToast('Verilerin kaydedildi! Tüm analizler senin tüketimine göre güncellendi.');
      fetchState();
    };
  }

  function openRoomExplorerModal(initialRoom = null) {
    let rooms = getRoomNames();
    let activeRoom = initialRoom && rooms.includes(initialRoom) ? initialRoom : rooms[0];
    let catalogTab = 'electricity';

    const renderRoomModal = () => {
      rooms = getRoomNames();
      if (!rooms.includes(activeRoom)) activeRoom = rooms[0];

      const roomElec = (state.appliances_elec?.items || []).filter(a => (a.room || 'Salon') === activeRoom);
      const roomWater = (state.appliances_water?.items || []).filter(a => (a.room || 'Banyo') === activeRoom);
      const roomItems = [...roomElec, ...roomWater];

      const rawCatalog = APPLIANCE_PRESETS[catalogTab] || [];
      const sortedCatalog = [
        ...rawCatalog.filter(p => p.room === activeRoom),
        ...rawCatalog.filter(p => p.room !== activeRoom),
      ];

      openStoryModal(`
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="px-3 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] text-[10px] font-extrabold uppercase">İnteraktif Ev &amp; Oda Yönetimi</span>
            <h3 class="font-editorial text-2xl text-[#121622] mt-0.5">🏠 Evinin Odaları &amp; Cihaz Kataloğu</h3>
          </div>
          <button id="rm-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold">×</button>
        </div>

        <!-- Kuş Bakışı 2.5B / 2B Ev Planı -->
        <div id="rm-floorplan-host">
          ${window.EnerjiFloorplan
            ? window.EnerjiFloorplan.renderModalFloorplanHTML({
                rooms,
                activeRoom,
                elecItems: state.appliances_elec?.items || [],
                waterItems: state.appliances_water?.items || [],
                viewMode: window.EnerjiFloorplan.getViewMode(),
              })
            : ''}
        </div>

        <!-- Oda Baloncukları + Oda Ekle -->
        <div class="flex flex-wrap items-center gap-2">
          ${rooms.map(rm => `
            <div class="inline-flex items-center">
              <button type="button" data-pick-room="${esc(rm)}" class="room-chip px-3.5 py-1.5 rounded-full text-xs font-extrabold ${rm === activeRoom ? 'is-active' : 'bg-[#f1f5f9] text-[#334155] hover:bg-[#e2e8f0]'}">
                🏠 ${esc(rm)}
              </button>
              ${rooms.length > 1 ? `<button type="button" data-del-room="${esc(rm)}" title="Odayı kaldır" class="-ml-2 mr-1 w-5 h-5 rounded-full bg-white border border-[#cbd5e1] text-[10px] font-bold text-[#64748b] hover:text-[#be123c]">×</button>` : ''}
            </div>
          `).join('')}
          <form id="rm-add-form" class="inline-flex items-center gap-1.5 ml-auto">
            <input id="rm-new-name" type="text" maxlength="24" placeholder="Yeni oda (Örn: Çalışma)" class="paper-input px-3 py-1.5 text-xs w-40" />
            <button type="submit" class="px-3 py-1.5 rounded-full bg-[#121622] text-white text-xs font-extrabold hover:opacity-90">+ Oda</button>
          </form>
        </div>

        <!-- Seçili Odadaki Mevcut Cihazlar -->
        <div class="soft-bubble bubble-tint-atlas p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-extrabold text-[#121622]">${esc(activeRoom)} Odasındaki Cihazlar (${roomItems.length})</div>
            <button id="rm-goto-full" type="button" class="text-[11px] font-bold text-[#2563eb] hover:underline">Detaylı Cihaz Formunu Aç →</button>
          </div>
          ${roomItems.length === 0
            ? `<p class="text-xs text-[#64748b]">Bu odada henüz cihaz yok. Aşağıdaki Türkiye ev kataloğundan tek tıkla elektrikli veya su kullanan cihaz ekleyebilirsin.</p>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${roomItems.map(a => `
                  <div class="px-3.5 py-2.5 rounded-2xl bg-white border border-[#e2e8f0] flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-extrabold text-[#121622] truncate">${a.utility === 'electricity' ? '⚡' : '💧'} ${esc(a.name)}</div>
                      <div class="text-[11px] font-semibold ${a.utility === 'electricity' ? 'text-[#c2410c]' : 'text-[#0369a1]'} num-tabular">
                        ${a.utility === 'electricity' ? `${formatNum(a.monthly_consumption, 1)} kWh/ay` : `${formatNum(a.monthly_consumption, 2)} m³/ay`}
                        ${a.estimated_cost != null ? ` • ≈ ${formatMoney(a.estimated_cost, a.currency)}` : ''}
                      </div>
                    </div>
                    <button type="button" data-rm-del-app="${esc(a.id)}" class="px-2.5 py-1 rounded-full bg-[#fff1f2] text-[#be123c] text-[10px] font-extrabold hover:bg-[#ffe4e6]">Sil</button>
                  </div>
                `).join('')}
              </div>`
          }
        </div>

        <!-- Zengin Türkiye Ev Kataloğu -->
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-extrabold text-[#121622]">Bu Odaya Hızlı Cihaz Ekle (Türkiye Ev Kataloğu)</div>
            <div class="seg-toggle">
              <button type="button" data-rm-cat="electricity" class="${catalogTab === 'electricity' ? 'active' : ''}">⚡ Elektrikli (${APPLIANCE_PRESETS.electricity.length})</button>
              <button type="button" data-rm-cat="water" class="${catalogTab === 'water' ? 'active' : ''}">💧 Su Kullanan (${APPLIANCE_PRESETS.water.length})</button>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[230px] overflow-y-auto pr-1">
            ${sortedCatalog.map((p, idx) => {
              const origIdx = rawCatalog.indexOf(p);
              const isMatch = p.room === activeRoom;
              return `
                <button type="button" data-rm-add-preset="${origIdx}" class="text-left p-3 rounded-2xl border ${isMatch ? 'bg-[#eff6ff] border-[#93c5fd]' : 'bg-white border-[#e2e8f0]'} hover:border-[#2b86ff] transition flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-[#121622] truncate">${esc(p.icon || '')} ${esc(p.name)}</div>
                    <div class="text-[10px] text-[#5b6476]">${catalogTab === 'electricity' ? `${p.power_watts} W • ${p.hours_per_day} sa/gün` : `${p.liters_per_use} L • ${p.uses_count}/${p.frequency === 'daily' ? 'gün' : 'ay'}`}</div>
                  </div>
                  <span class="px-2 py-1 rounded-full bg-[#2b86ff] text-white text-[10px] font-extrabold shrink-0">+ Ekle</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `, { wide: true });

      document.getElementById('rm-close').onclick = closeStoryModal;
      document.getElementById('rm-goto-full').onclick = () => { closeStoryModal(); switchTab('appliances'); };

      const rmFloorHost = document.getElementById('rm-floorplan-host');
      if (window.EnerjiFloorplan && rmFloorHost) {
        window.EnerjiFloorplan.bindModalFloorplanEvents(rmFloorHost, {
          onSelectRoom: (rm) => {
            activeRoom = rm;
            renderRoomModal();
          },
          onToggleMode: (mode) => {
            window.EnerjiFloorplan.setViewMode(mode);
            renderRoomModal();
            if (activeTab === 'overview') {
              renderOverview();
              if (window.lucide) window.lucide.createIcons();
            }
          },
        });
      }

      document.querySelectorAll('[data-pick-room]').forEach(btn => {
        btn.onclick = () => { activeRoom = btn.dataset.pickRoom; renderRoomModal(); };
      });
      document.querySelectorAll('[data-del-room]').forEach(btn => {
        btn.onclick = async () => {
          const target = btn.dataset.delRoom;
          const nextRooms = rooms.filter(r => r !== target);
          if (!nextRooms.length) return;
          await fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rooms: nextRooms }),
          });
          await fetchState(selectedMonthKey);
          activeRoom = nextRooms[0];
          renderRoomModal();
          showToast(`"${target}" odası kaldırıldı.`);
        };
      });
      document.getElementById('rm-add-form').onsubmit = async (e) => {
        e.preventDefault();
        const inp = document.getElementById('rm-new-name');
        const val = (inp.value || '').trim();
        if (!val) return;
        const nextRooms = rooms.includes(val) ? rooms : [...rooms, val];
        await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rooms: nextRooms }),
        });
        await fetchState(selectedMonthKey);
        activeRoom = val;
        renderRoomModal();
        showToast(`"${val}" odası eklendi!`);
      };
      document.querySelectorAll('[data-rm-cat]').forEach(btn => {
        btn.onclick = () => { catalogTab = btn.dataset.rmCat; renderRoomModal(); };
      });
      document.querySelectorAll('[data-rm-del-app]').forEach(btn => {
        btn.onclick = async () => {
          await fetch(`/api/appliances/${encodeURIComponent(btn.dataset.rmDelApp)}`, { method: 'DELETE' });
          await fetchState(selectedMonthKey);
          renderRoomModal();
          showToast('Cihaz odadan silindi.');
        };
      });
      document.querySelectorAll('[data-rm-add-preset]').forEach(btn => {
        btn.onclick = async () => {
          const p = APPLIANCE_PRESETS[catalogTab][Number(btn.dataset.rmAddPreset)];
          if (!p) return;
          const payload = catalogTab === 'electricity'
            ? { utility: 'electricity', name: p.name, room: activeRoom, power_watts: p.power_watts, hours_per_day: p.hours_per_day, days_per_month: p.days_per_month, is_always_on: Boolean(p.is_always_on) }
            : { utility: 'water', name: p.name, room: activeRoom, liters_per_use: p.liters_per_use, uses_count: p.uses_count, frequency: p.frequency };
          const res = await fetch('/api/appliances', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            await fetchState(selectedMonthKey);
            renderRoomModal();
            showToast(`${p.name} → ${activeRoom} odasına eklendi!`);
          }
        };
      });
    };

    renderRoomModal();
  }

  function openEcoFarmModal() {
    const cur = getSelectedRecord();
    const goalBonus = Boolean(cur?.elec_goal?.has_goal && cur.elec_goal.percent <= 100);
    openStoryModal(`
      <div class="flex items-center justify-between gap-2">
        <div>
          <span class="text-[10px] font-extrabold text-[#15803d] uppercase">Piksel Çiftlik Dünyası • Tilki Çiftçi &amp; Anlık Kalıcı Kayıt</span>
          <h3 class="font-editorial text-2xl text-[#121622]">🌻 Güneşli Vadi · Çiftlik Diyarı</h3>
        </div>
        <button id="gm-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold">×</button>
      </div>
      <div id="modal-game-host"></div>
    `, { xl: true });
    document.getElementById('gm-close').onclick = closeStoryModal;
    if (window.EnerjiGames) {
      modalGameUnmount = window.EnerjiGames.mountEcoFarm(document.getElementById('modal-game-host'), {
        initialState: state.farm_state,
        isGuest: Boolean(ephemeralGuestId || state.is_guest_session),
        getEpBalance: () => state.wallet?.points ?? 0,
        goalBonus,
        onSaveFarm: saveFarmState,
        onEarnPoints: (pts, sc, reason) => {
          earnGamePoints('eco_farm', pts, sc);
          showToast(`🌾 Çiftlik Diyarı${reason ? ` (${reason})` : ''}: +${pts} EP kazandın!`);
        },
      });
    }
  }

  function openBrickGameModal() {
    openStoryModal(`
      <div class="flex items-center justify-between gap-2">
        <div>
          <span class="text-[10px] font-extrabold text-[#4f46e5] uppercase">9:16 Arcade • Mikro Tuğla Kırma</span>
          <h3 class="font-editorial text-2xl text-[#121622]">🧱 Mikro Bricks</h3>
        </div>
        <button id="gm-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold">×</button>
      </div>
      <div id="modal-game-host"></div>
    `, { wide: true });
    document.getElementById('gm-close').onclick = closeStoryModal;
    if (window.EnerjiGames) {
      modalGameUnmount = window.EnerjiGames.mountBrickBreaker(document.getElementById('modal-game-host'), {
        highScore: state.wallet?.high_scores?.brick_breaker || 0,
        onEarnPoints: (pts, sc) => {
          earnGamePoints('brick_breaker', pts, sc);
          showToast(`🧱 Mikro Bricks: +${pts} EP cüzdanına eklendi!`);
        },
      });
    }
  }

  function openMonthStory(idx) {
    const recs = state.enriched_records || [];
    if (!recs.length || idx < 0 || idx >= recs.length) return;
    const r = recs[idx];
    markStoryViewed(r.month_key);
    renderStoriesBar();

    const ee = r.elec_estimate;
    const we = r.water_estimate;
    const mom = r.comparisons?.mom;
    const physE = r.physics?.electricity;
    const physW = r.physics?.water;

    openStoryModal(`
      <div class="flex gap-1.5">
        ${recs.map((_, i) => `<div class="h-1 flex-1 rounded-full ${i <= idx ? 'bg-gradient-to-r from-[#ff9f43] to-[#2b86ff]' : 'bg-[#e2e8f0]'}"></div>`).join('')}
      </div>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="w-10 h-10 rounded-full bg-gradient-to-br from-[#ff9f43] to-[#249ef8] text-white text-xs font-extrabold inline-flex items-center justify-center">${esc(r.month_key.slice(5))}</span>
          <div>
            <div class="text-sm font-extrabold text-[#121622]">${esc(formatMonthLabel(r.month_key))} Hikayesi</div>
            <div class="text-[11px] text-[#5b6476]">${r.start_date && r.end_date ? `${esc(r.start_date)} → ${esc(r.end_date)}` : `${r.period_days || 30} günlük dönem`}</div>
          </div>
        </div>
        <button id="st-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] text-[#121622] font-bold hover:bg-[#e2e8f0]" aria-label="Kapat">×</button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="health-bubble bubble-elec p-4 space-y-1">
          <div class="text-[11px] font-extrabold">⚡ Elektrik</div>
          <div class="text-2xl font-extrabold num-tabular">${formatNum(r.elec_kwh, 1)} <span class="text-xs">kWh</span></div>
          <div class="text-[11px] font-bold">${ee?.status === 'ok' ? formatMoney(ee.total, ee.currency) : 'Tarife eksik'}</div>
          ${r.actual_elec_bill !== '' && r.actual_elec_bill != null ? `<div class="text-[10px] font-semibold opacity-80">Gerçek: ${formatMoney(r.actual_elec_bill, ee?.currency || 'TRY')}</div>` : ''}
        </div>
        <div class="health-bubble bubble-water p-4 space-y-1">
          <div class="text-[11px] font-extrabold">💧 Su</div>
          <div class="text-2xl font-extrabold num-tabular">${formatNum(r.water_m3, 1)} <span class="text-xs">m³</span></div>
          <div class="text-[11px] font-bold">${we?.status === 'ok' ? formatMoney(we.total, we.currency) : 'Tarife eksik'}</div>
          ${r.actual_water_bill !== '' && r.actual_water_bill != null ? `<div class="text-[10px] font-semibold opacity-80">Gerçek: ${formatMoney(r.actual_water_bill, we?.currency || 'TRY')}</div>` : ''}
        </div>
      </div>

      <div class="soft-bubble bubble-tint-atlas p-4 text-xs space-y-1.5">
        <div class="font-extrabold text-[#121622]">Bu Ayın Fizik &amp; Karşılaştırma Notu</div>
        <p class="text-[#5b6476]">
          ${physE?.available ? `Toplam <strong>${formatNum(physE.megajoules, 0)} MJ</strong> elektrik enerjisi (ort. ${formatNum(physE.avg_power_watts, 0)} W)` : ''}
          ${physW?.available ? ` ve <strong>${formatNum(physW.liters, 0)} Litre</strong> (≈ ${formatNum(physW.carboys_19l, 0)} damacana) su tüketildi.` : ''}
        </p>
        ${mom?.available && mom.elec_consumption?.available ? `<div class="text-[11px] font-bold text-[#2563eb]">Önceki dönem (${esc(formatMonthLabel(mom.reference_month))}) farkı: Elektrik ${mom.elec_consumption.diff > 0 ? '+' : ''}${formatNum(mom.elec_consumption.diff, 1)} kWh</div>` : ''}
      </div>

      <div class="flex items-center justify-between gap-2 pt-1">
        <button id="st-prev" type="button" ${idx === 0 ? 'disabled' : ''} class="px-4 py-2 rounded-full bg-[#f1f5f9] text-xs font-bold disabled:opacity-40 hover:bg-[#e2e8f0]">← Önceki</button>
        <button id="st-focus" type="button" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#7c5cff] text-white text-xs font-extrabold">Bu Ayı Ekranda Aç</button>
        <button id="st-next" type="button" ${idx === recs.length - 1 ? 'disabled' : ''} class="px-4 py-2 rounded-full bg-[#f1f5f9] text-xs font-bold disabled:opacity-40 hover:bg-[#e2e8f0]">Sonraki →</button>
      </div>
    `);

    document.getElementById('st-close').onclick = closeStoryModal;
    if (idx > 0) document.getElementById('st-prev').onclick = () => openMonthStory(idx - 1);
    if (idx < recs.length - 1) document.getElementById('st-next').onclick = () => openMonthStory(idx + 1);
    document.getElementById('st-focus').onclick = () => {
      selectedMonthKey = r.month_key;
      closeStoryModal();
      activeTab = 'overview';
      fetchState(r.month_key);
    };
  }

  // ---------- FATURA ÖDEME (DEMO — gerçek para çekilmez, kart numarası saklanmaz) ----------
  function findBillPayment(monthKey) {
    return (state.bill_payments || []).find((p) => p.month_key === monthKey && p.status === 'Ödendi') || null;
  }
  function luhnOk(num) {
    let sum = 0;
    let alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = num.charCodeAt(i) - 48;
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      alt = !alt;
    }
    return num.length >= 13 && sum % 10 === 0;
  }
  function cardBrand(num) {
    if (/^4/.test(num)) return 'VISA';
    if (/^(5[1-5]|2[2-7])/.test(num)) return 'Mastercard';
    if (/^(9792|65)/.test(num)) return 'TROY';
    if (/^3[47]/.test(num)) return 'AMEX';
    return '';
  }

  async function openBillPayModal(monthKey) {
    let quote;
    try {
      const res = await fetch(`/api/bills/quote?month_key=${encodeURIComponent(monthKey)}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || 'Tutar hesaplanamadı.');
      quote = d;
    } catch (err) {
      showToast(err.message || 'Tutar hesaplanamadı.', true);
      return;
    }
    const q = quote.quote;
    const cur = q.currency || 'TRY';
    const epPerTl = quote.ep_per_tl || 10;
    const maxEp = Math.max(0, Math.min(q.ep_balance, Math.floor(q.total * (quote.ep_max_share || 0.2) * epPerTl)));
    const history = (state.bill_payments || []).slice(0, 4);

    openStoryModal(`
      <div class="bp-wrap">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="px-2.5 py-0.5 rounded-full bg-[#eef2ff] text-[#4338ca] text-[10px] font-extrabold uppercase">Güvenli Ödeme • Demo</span>
            <h3 class="font-editorial text-2xl sm:text-3xl text-[#121622] mt-1">💳 ${esc(formatMonthLabel(monthKey))} Faturası</h3>
          </div>
          <button id="bp-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold" aria-label="Kapat">×</button>
        </div>

        <div id="bp-form-view" class="grid grid-cols-1 md:grid-cols-[1fr_1.1fr] gap-5 mt-4">
          <div class="space-y-3">
            <div class="rounded-[22px] border border-[#e2e8f0] bg-white p-4 space-y-2 text-sm">
              <div class="flex justify-between"><span class="text-[#5b6476]">⚡ Elektrik <small class="text-[10px]">(${esc(q.elec_source)})</small></span><strong class="num-tabular">${formatMoney(q.elec, cur)}</strong></div>
              <div class="flex justify-between"><span class="text-[#5b6476]">💧 Su <small class="text-[10px]">(${esc(q.water_source)})</small></span><strong class="num-tabular">${formatMoney(q.water, cur)}</strong></div>
              <div class="flex justify-between text-[#15803d]"><span>🌱 EP indirimi</span><strong id="bp-disc" class="num-tabular">−${formatMoney(0, cur)}</strong></div>
              <div class="border-t border-dashed border-[#cbd5e1] pt-2 flex justify-between items-baseline"><span class="font-extrabold">Ödenecek</span><strong id="bp-total" class="text-2xl font-extrabold num-tabular">${formatMoney(q.total, cur)}</strong></div>
            </div>
            <div class="rounded-[22px] border border-[#bbf7d0] bg-[#f0fdf4] p-4 space-y-2">
              <div class="flex items-center justify-between text-xs font-extrabold text-[#166534]">
                <span>Oyun puanınla indirim al (${epPerTl} EP = 1 ${esc(cur)})</span>
                <span>Bakiye: ${q.ep_balance} EP</span>
              </div>
              <input id="bp-ep" type="range" min="0" max="${maxEp}" step="${epPerTl}" value="0" class="w-full accent-[#16a34a]" ${maxEp ? '' : 'disabled'} aria-label="Kullanılacak EP">
              <div class="text-[11px] text-[#166534]"><b id="bp-ep-val">0</b> EP kullanılacak${maxEp ? ` • en fazla ${maxEp} EP (faturanın %${Math.round((quote.ep_max_share || 0.2) * 100)}'i)` : ' • indirim için oyunlardan EP kazan'}</div>
            </div>
            ${history.length ? `
              <div class="rounded-[22px] border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <div class="text-[11px] font-extrabold text-[#334155] mb-1.5">Son ödemeler</div>
                ${history.map((h) => `<button type="button" data-bp-rcpt="${esc(h.id)}" class="w-full flex justify-between text-[11px] py-1 px-1 rounded-lg hover:bg-white"><span>${esc(formatMonthLabel(h.month_key))} • ${esc(h.method)}</span><strong class="num-tabular text-[#15803d]">${formatMoney(h.paid, h.currency)}</strong></button>`).join('')}
              </div>` : ''}
          </div>

          <form id="bp-form" class="space-y-3" autocomplete="off" novalidate>
            <div class="bp-card" id="bp-card">
              <div class="flex justify-between items-start"><span class="bp-chip"></span><span id="bp-brand" class="text-sm font-extrabold tracking-wider">KART</span></div>
              <div id="bp-num-view" class="bp-num">•••• •••• •••• ••••</div>
              <div class="flex justify-between text-[11px] uppercase tracking-wider opacity-90"><span id="bp-name-view">AD SOYAD</span><span id="bp-exp-view">AA/YY</span></div>
            </div>
            <label class="block text-[11px] font-extrabold text-[#334155]">Kart üzerindeki isim
              <input id="bp-name" class="bp-in" maxlength="40" placeholder="Ad Soyad" autocomplete="off"></label>
            <label class="block text-[11px] font-extrabold text-[#334155]">Kart numarası
              <input id="bp-number" class="bp-in num-tabular" inputmode="numeric" maxlength="23" placeholder="0000 0000 0000 0000" autocomplete="off"></label>
            <div class="grid grid-cols-2 gap-3">
              <label class="block text-[11px] font-extrabold text-[#334155]">Son kullanma
                <input id="bp-exp" class="bp-in num-tabular" inputmode="numeric" maxlength="5" placeholder="AA/YY" autocomplete="off"></label>
              <label class="block text-[11px] font-extrabold text-[#334155]">CVC
                <input id="bp-cvc" class="bp-in num-tabular" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="off"></label>
            </div>
            <div id="bp-err" class="hidden text-xs font-bold text-[#be123c] bg-[#fff1f2] border border-[#fecdd3] rounded-xl px-3 py-2"></div>
            <button id="bp-submit" type="submit" class="w-full px-5 py-3 rounded-full bg-gradient-to-r from-[#121622] to-[#334155] text-white text-sm font-extrabold shadow-md hover:opacity-95 transition">🔒 <span id="bp-submit-amt">${formatMoney(q.total, cur)}</span> Öde</button>
            <p class="text-[10.5px] text-[#64748b] leading-relaxed">Bu bir okul projesi demosudur: <b>gerçek para çekilmez</b>, kart numaranız kaydedilmez (yalnızca son 4 hane makbuza yazılır). Deneme kartı: <b>4242 4242 4242 4242</b>, ileri bir tarih ve herhangi bir CVC. Sonu <b>0002</b> ile biten kart bankadan reddedilir.</p>
          </form>
        </div>

        <div id="bp-processing" class="hidden py-10 text-center space-y-4">
          <div class="bp-spinner mx-auto"></div>
          <div id="bp-step" class="text-sm font-extrabold text-[#121622]">Banka ile güvenli bağlantı kuruluyor…</div>
          <div class="text-[11px] text-[#64748b]">Lütfen pencereyi kapatmayın.</div>
        </div>
      </div>
    `, { wide: true });

    const $ = (id) => document.getElementById(id);
    $('bp-close').onclick = closeStoryModal;
    document.querySelectorAll('[data-bp-rcpt]').forEach((b) => {
      b.onclick = () => {
        const r = (state.bill_payments || []).find((x) => x.id === b.dataset.bpRcpt);
        if (r) openBillReceipt(r);
      };
    });

    let epUse = 0;
    const updateTotals = () => {
      const disc = epUse / epPerTl;
      const pay = Math.max(0, q.total - disc);
      $('bp-ep-val').textContent = String(epUse);
      $('bp-disc').textContent = `−${formatMoney(disc, cur)}`;
      $('bp-total').textContent = formatMoney(pay, cur);
      $('bp-submit-amt').textContent = formatMoney(pay, cur);
    };
    $('bp-ep').addEventListener('input', (e) => { epUse = Number(e.target.value) || 0; updateTotals(); });

    const num = $('bp-number');
    const exp = $('bp-exp');
    const cvc = $('bp-cvc');
    const name = $('bp-name');
    num.addEventListener('input', () => {
      const digits = num.value.replace(/\D/g, '').slice(0, 19);
      num.value = digits.replace(/(.{4})/g, '$1 ').trim();
      const brand = cardBrand(digits);
      $('bp-brand').textContent = brand || 'KART';
      $('bp-card').dataset.brand = brand.toLowerCase();
      $('bp-num-view').textContent = (digits.padEnd(16, '•').match(/.{1,4}/g) || []).join(' ');
    });
    exp.addEventListener('input', () => {
      let v = exp.value.replace(/\D/g, '').slice(0, 4);
      if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
      exp.value = v;
      $('bp-exp-view').textContent = v || 'AA/YY';
    });
    cvc.addEventListener('input', () => { cvc.value = cvc.value.replace(/\D/g, '').slice(0, 4); });
    name.addEventListener('input', () => { $('bp-name-view').textContent = name.value.toUpperCase() || 'AD SOYAD'; });

    const showErr = (msg) => {
      const box = $('bp-err');
      box.textContent = msg;
      box.classList.toggle('hidden', !msg);
    };

    $('bp-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const digits = num.value.replace(/\D/g, '');
      if (name.value.trim().length < 3) return showErr('Kart üzerindeki ad soyadı girin.');
      if (!luhnOk(digits)) return showErr('Kart numarası geçersiz görünüyor.');
      if (!/^\d{2}\/\d{2}$/.test(exp.value)) return showErr('Son kullanma tarihini AA/YY biçiminde girin.');
      {
        const [mm, yy] = exp.value.split('/').map(Number);
        const nowD = new Date();
        const cy = nowD.getFullYear() % 100, cm = nowD.getMonth() + 1;
        if (mm < 1 || mm > 12) return showErr('Son kullanma ayı 01-12 arasında olmalı.');
        if (yy < cy || (yy === cy && mm < cm)) return showErr('Kartın son kullanma tarihi geçmiş.');
      }
      if (cvc.value.length < 3) return showErr('CVC 3 haneli olmalı.');
      if (digits.endsWith('0002')) return showErr('Banka ödemeyi reddetti (yetersiz bakiye). Başka bir kart deneyin.');
      showErr('');
      // Kart bilgileri bu cihazda kalır: sunucuya yalnızca kart türü + son 4 hane gider.
      const BRAND_MAP = { VISA: 'Visa', Mastercard: 'Mastercard', TROY: 'Troy', AMEX: 'Amex' };
      const safeCard = { brand: BRAND_MAP[cardBrand(digits)] || 'Kart', last4: digits.slice(-4) };
      num.value = ''; cvc.value = '';
      $('bp-form-view').classList.add('hidden');
      $('bp-processing').classList.remove('hidden');
      const steps = ['Banka ile güvenli bağlantı kuruluyor…', '3D Secure doğrulaması yapılıyor…', 'Ödeme onaylanıyor…'];
      let si = 0;
      const stepTimer = setInterval(() => { si = Math.min(steps.length - 1, si + 1); const el = $('bp-step'); if (el) el.textContent = steps[si]; }, 650);
      let result = null;
      let error = '';
      try {
        const [res] = await Promise.all([
          fetch('/api/bills/pay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month_key: monthKey, use_ep: epUse, card: safeCard }),
          }),
          new Promise((r) => setTimeout(r, 1900)),
        ]);
        const d = await res.json().catch(() => ({}));
        if (!res.ok) error = d.detail || 'Ödeme tamamlanamadı.';
        else result = d;
      } catch (_e) {
        error = 'Bağlantı hatası, tekrar deneyin.';
      }
      clearInterval(stepTimer);
      if (!$('bp-form-view')) return;
      if (error) {
        $('bp-processing').classList.add('hidden');
        $('bp-form-view').classList.remove('hidden');
        showErr(error);
        return;
      }
      state.bill_payments = result.bill_payments;
      if (result.wallet) { state.wallet = { ...(state.wallet || {}), ...result.wallet }; updateWalletBadges(); }
      renderOverview();
      if (window.lucide) window.lucide.createIcons();
      openBillReceipt(result.receipt, true);
    });
  }

  function openBillReceipt(r, fresh = false) {
    const cur = r.currency || 'TRY';
    openStoryModal(`
      <div class="bp-receipt" id="bp-receipt">
        <div class="text-center space-y-2">
          <div class="bp-check ${fresh ? 'is-fresh' : ''}">✓</div>
          <h3 class="font-editorial text-2xl text-[#121622]">${fresh ? 'Ödeme Başarılı!' : 'Ödeme Makbuzu'}</h3>
          <p class="text-xs text-[#5b6476]">${esc(formatMonthLabel(r.month_key))} dönemi elektrik + su faturası</p>
        </div>
        <div class="rounded-[22px] border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-4 mt-4 space-y-1.5 text-sm">
          <div class="flex justify-between"><span class="text-[#5b6476]">Makbuz No</span><strong class="font-mono text-xs">${esc(r.id)}</strong></div>
          <div class="flex justify-between"><span class="text-[#5b6476]">Tarih</span><strong>${esc(r.paid_at)}</strong></div>
          <div class="flex justify-between"><span class="text-[#5b6476]">Ödeme yöntemi</span><strong>${esc(r.method)}</strong></div>
          <div class="flex justify-between"><span class="text-[#5b6476]">⚡ Elektrik</span><span class="num-tabular">${formatMoney(r.elec, cur)}</span></div>
          <div class="flex justify-between"><span class="text-[#5b6476]">💧 Su</span><span class="num-tabular">${formatMoney(r.water, cur)}</span></div>
          ${r.ep_used ? `<div class="flex justify-between text-[#15803d]"><span>🌱 EP indirimi (${r.ep_used} EP)</span><span class="num-tabular">−${formatMoney(r.discount, cur)}</span></div>` : ''}
          <div class="border-t border-[#e2e8f0] pt-2 flex justify-between items-baseline"><span class="font-extrabold">Ödenen</span><strong class="text-2xl num-tabular">${formatMoney(r.paid, cur)}</strong></div>
        </div>
        <p class="text-[10.5px] text-center text-[#64748b] mt-3">Demo ödeme: gerçek bir para transferi yapılmamıştır.</p>
        <div class="flex flex-wrap justify-center gap-2 mt-4">
          <button id="bp-print" type="button" class="px-4 py-2 rounded-full bg-white border border-[#cbd5e1] text-xs font-extrabold hover:bg-[#f8fafc]">🖨️ Yazdır / PDF</button>
          <button id="bp-done" type="button" class="px-5 py-2 rounded-full bg-[#121622] text-white text-xs font-extrabold hover:opacity-90">Tamam</button>
        </div>
      </div>
    `);
    document.getElementById('bp-done').onclick = closeStoryModal;
    document.getElementById('bp-print').onclick = () => {
      const w = window.open('', '_blank', 'width=480,height=640');
      if (!w) { showToast('Açılır pencere engellendi.', true); return; }
      const box = document.getElementById('bp-receipt').cloneNode(true);
      box.querySelectorAll('button').forEach((b) => b.remove());
      w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(r.id)}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#121622}.flex{display:flex}.justify-between{justify-content:space-between}.text-center{text-align:center}.bp-check{font-size:40px;color:#16a34a}div{margin:4px 0}</style></head><body>${box.innerHTML}</body></html>`);
      w.document.close();
      w.focus();
      w.print();
    };
  }

  function openWalletModal() {
    const wallet = state.wallet || { points: 0, credits: [], high_scores: {} };
    openStoryModal(`
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-extrabold uppercase">Demo Üyelik Planları &amp; EP Kredi Cüzdanı</span>
          <h3 class="font-editorial text-2xl sm:text-3xl text-[#121622] mt-0.5">👑 Üyelik Paketleri &amp; Kredim</h3>
        </div>
        <button id="wl-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold">×</button>
      </div>

      <div class="health-bubble bubble-play p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="text-xs font-bold opacity-85">Mevcut Enerji Puanı (EP) Bakiyen</div>
          <div class="text-3xl sm:text-4xl font-extrabold num-tabular mt-0.5">${wallet.points} <span class="text-base">EP</span></div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button id="wl-play-farm" type="button" class="px-3.5 py-2 rounded-full bg-white/90 text-[#121622] text-xs font-extrabold hover:bg-white transition">🌾 Çiftlikten Kazan</button>
          <button id="wl-play-brick" type="button" class="px-3.5 py-2 rounded-full bg-white/90 text-[#121622] text-xs font-extrabold hover:bg-white transition">🧱 Kırıcıdan Kazan</button>
        </div>
      </div>

      <!-- Para ile satın alma uyarısı kutusu (tıklanınca görünür) -->
      <div id="wl-payment-alert" class="hidden p-4 rounded-2xl bg-[#fffbeb] border border-[#fcd34d] text-xs text-[#92400e] space-y-1">
        <div class="font-extrabold">ℹ️ Şu An İçin Gerçek Para ile Satın Alınamaz (Demo Sürümü)</div>
        <p>Bu uygulama bir fizik final projesi demosudur; kredi kartı veya gerçek ödeme altyapısı kapalıdır. Ancak aşağıdaki tüm Plus ve Pro avantajlarını <strong>Güneşli Vadi Çiftliği</strong> ve <strong>Enerji Kırıcı</strong> oyunlarından topladığın <strong>EP kredisiyle tamamen ücretsiz</strong> açabilirsin!</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Haftalık Plus -->
        <div class="p-5 rounded-[26px] bg-white border border-[#e2e8f0] flex flex-col justify-between gap-4 shadow-xs">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-3 py-0.5 rounded-full bg-[#eff6ff] text-[#1d4ed8] text-[10px] font-extrabold uppercase">Haftalık Plus • 7 Gün</span>
              <span class="text-[10px] font-bold text-[#64748b]">Demo Plan</span>
            </div>
            <div>
              <div class="text-2xl font-extrabold text-[#121622] num-tabular">₺ 49,90 <span class="text-xs font-semibold text-[#64748b]">/ hafta</span></div>
              <div class="text-xs font-extrabold text-[#2563eb] mt-0.5">veya 100 EP Kredi ile Ücretsiz</div>
            </div>
            <ul class="text-xs text-[#334155] space-y-1.5">
              <li>✓ <strong>Çiftlikte +%20 hızlı mahsul</strong> &amp; güneş paneli bonusu</li>
              <li>✓ <strong>Sınırsız oda ve cihaz</strong> ekleme &amp; odalara göre maliyet kırılımı</li>
              <li>✓ <strong>Kademe sınırı erken uyarısı</strong> (1. kademede kalma ipuçları)</li>
              <li>✓ Hikaye halkalarında özel <strong>Plus rozeti</strong></li>
            </ul>
          </div>
          <div class="space-y-2">
            <button type="button" data-demo-pay="Haftalık Plus (₺ 49,90)" class="w-full px-4 py-2.5 rounded-full bg-[#f1f5f9] border border-[#cbd5e1] text-[#121622] text-xs font-extrabold hover:bg-[#e2e8f0] transition">
              💳 ₺ 49,90 ile Satın Al (Demo)
            </button>
            <button type="button" data-redeem="weekly" ${wallet.points < 100 ? 'disabled' : ''} class="w-full px-4 py-2.5 rounded-full bg-[#121622] text-white text-xs font-extrabold disabled:opacity-40 hover:opacity-90 transition">
              ✨ 100 EP Kredi ile Ücretsiz Aç
            </button>
          </div>
        </div>

        <!-- Aylık Pro -->
        <div class="p-5 rounded-[26px] bg-gradient-to-br from-[#eef2ff] via-[#ffffff] to-[#f0fdf4] border-2 border-[#7c5cff]/40 flex flex-col justify-between gap-4 shadow-sm">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-3 py-0.5 rounded-full bg-gradient-to-r from-[#7c5cff] to-[#2b86ff] text-white text-[10px] font-extrabold uppercase">Aylık Pro • 30 Gün</span>
              <span class="text-[10px] font-extrabold text-[#6d28d9]">En Popüler</span>
            </div>
            <div>
              <div class="text-2xl font-extrabold text-[#121622] num-tabular">₺ 149,90 <span class="text-xs font-semibold text-[#64748b]">/ ay</span></div>
              <div class="text-xs font-extrabold text-[#7c3aed] mt-0.5">veya 350 EP Kredi ile Ücretsiz</div>
            </div>
            <ul class="text-xs text-[#334155] space-y-1.5">
              <li>✓ <strong>Tüm Haftalık Plus avantajları</strong> eksiksiz dahil</li>
              <li>✓ <strong>Çiftlikte 2× rüzgar türbini &amp; hidroelektrik baraj</strong> verim bonusu</li>
              <li>✓ <strong>Sınırsız Dünya Atlası</strong> özel şehir/tarife karşılaştırması</li>
              <li>✓ <strong>Gelişmiş Fizik &amp; Tasarruf Raporu</strong> (JSON/CSV tam yedekleme + Pro taç)</li>
            </ul>
          </div>
          <div class="space-y-2">
            <button type="button" data-demo-pay="Aylık Pro (₺ 149,90)" class="w-full px-4 py-2.5 rounded-full bg-white border border-[#cbd5e1] text-[#121622] text-xs font-extrabold hover:bg-[#f8fafc] transition">
              💳 ₺ 149,90 ile Satın Al (Demo)
            </button>
            <button type="button" data-redeem="monthly" ${wallet.points < 350 ? 'disabled' : ''} class="w-full px-4 py-2.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#7c5cff] text-white text-xs font-extrabold disabled:opacity-40 hover:opacity-95 transition">
              👑 350 EP Kredi ile Ücretsiz Aç
            </button>
          </div>
        </div>
      </div>

      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-[#121622]">Aktif Üyelik Kredilerin (${(wallet.credits || []).length})</div>
          <button id="wl-restore-btn" type="button" class="text-xs font-extrabold text-[#2563eb] hover:underline inline-flex items-center gap-1">
            🔄 Satın Alımları Geri Yükle
          </button>
        </div>
        <div id="wl-restore-msg" class="hidden p-3 rounded-2xl text-xs font-bold"></div>
        ${(wallet.credits || []).length === 0
          ? '<p class="text-xs text-[#5b6476]">Henüz aktif edilmiş kredi yok. Çiftlik ve Enerji Kırıcı oyunlarında EP toplayarak haftalık veya aylık kredini anında aktifleştirebilirsin.</p>'
          : (wallet.credits || []).map(c => `
            <div class="px-4 py-2.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-xs flex items-center justify-between gap-2">
              <strong class="text-[#065f46]">✓ ${esc(c.label)}</strong>
              <span class="text-[11px] text-[#047857]">Bitiş: ${esc(c.expires_at)}</span>
            </div>
          `).join('')}
      </div>
    `, { wide: true });

    document.getElementById('wl-close').onclick = closeStoryModal;
    document.getElementById('wl-play-farm').onclick = () => openEcoFarmModal();
    document.getElementById('wl-play-brick').onclick = () => openBrickGameModal();
    document.getElementById('wl-restore-btn').onclick = async (ev) => {
      const btn = ev.currentTarget;
      const box = document.getElementById('wl-restore-msg');
      btn.disabled = true;
      btn.textContent = '⟳ Kontrol ediliyor...';
      try {
        const res = await fetch('/api/purchases/restore', { method: 'POST' });
        const d = await res.json();
        if (box) {
          box.classList.remove('hidden');
          box.className = `p-3 rounded-2xl text-xs font-bold ${res.ok ? 'bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0]' : 'bg-[#fff1f2] text-[#9f1239] border border-[#fecdd3]'}`;
          box.textContent = res.ok ? d.message : (d.detail || 'Geri yükleme yapılamadı.');
        }
        if (res.ok) {
          showToast(d.message);
          await fetchState(selectedMonthKey);
        }
      } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Satın Alımları Geri Yükle';
      }
    };
    document.querySelectorAll('[data-demo-pay]').forEach(btn => {
      btn.onclick = () => {
        const alertBox = document.getElementById('wl-payment-alert');
        if (alertBox) {
          alertBox.classList.remove('hidden');
          alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        showToast(`${btn.dataset.demoPay}: Şu an gerçek para ile satın alma kapalıdır (demo). EP kredisiyle ücretsiz açabilirsin!`, true);
      };
    });
    document.querySelectorAll('[data-redeem]').forEach(btn => {
      btn.onclick = async () => {
        const res = await fetch('/api/wallet/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: btn.dataset.redeem }),
        });
        const d = await res.json();
        if (!res.ok) {
          showToast(d.detail || 'Kredi dönüştürülemedi.', true);
          return;
        }
        showToast(`${d.credit.label} aktif edildi!`);
        await fetchState(selectedMonthKey);
        openWalletModal();
      };
    });
  }

  // ---------- TELEFON TİPİ 4 HANELİ PIN KLAVYESİ & EĞLENCELİ TAKIMYILDIZ ŞEKİL KİLİDİ ----------
  function mountPhonePinPad(hostEl, opts = {}) {
    return window.AuthPads.mountPin(hostEl, { submitLabel: '4 Haneli PIN ile Devam Et', ...opts });
  }

  function mountPlayfulPatternPad(hostEl, opts = {}) {
    return window.AuthPads.mountPattern(hostEl, { submitLabel: 'Bu Desenle Devam Et', ...opts });
  }

  function openAuthGateModal(opts = {}) {
    let tab = opts.defaultTab || 'login'; // 'login' | 'register' | 'guest'
    let regDraft = {
      first_name: '',
      contact: '',
      auth_type: 'password',
      remember_me: true,
    };
    let loginDraft = {
      identifier: '',
      auth_type: 'password',
      remember_me: true,
    };

    const renderAuth = () => {
      if (typeof authCleanupPad === 'function') {
        try { authCleanupPad(); } catch (_e) {}
        authCleanupPad = null;
      }

      openStoryModal(`
        <div class="flex items-center justify-between gap-3">
          <a href="/" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#eef2ff] border border-[#c7d2fe] text-[#3730a3] text-[13px] font-extrabold hover:bg-[#e0e7ff] transition">← Ana Ekrana Dön</a>
          <button id="ag-close" type="button" class="w-9 h-9 rounded-full bg-[#f1f5f9] font-bold" aria-label="Kapat">×</button>
        </div>
        <div>
          <h3 class="font-editorial text-2xl text-[#121622]">Hesabına giriş yap</h3>
          <p class="text-xs text-[#5b6476] mt-0.5">Fatura ve ödeme bilgilerin şifreli hesabında güvende kalır.</p>
        </div>

        <div class="seg-toggle w-full justify-center">
          <button type="button" data-ag-tab="login" class="flex-1 ${tab === 'login' ? 'active' : ''}">🔑 Giriş Yap</button>
          <button type="button" data-ag-tab="register" class="flex-1 ${tab === 'register' ? 'active' : ''}">✨ Kayıt Ol</button>
          <button type="button" data-ag-tab="guest" class="flex-1 ${tab === 'guest' ? 'active' : ''}">👀 Misafir</button>
        </div>

        <div id="ag-body"></div>
      `);

      const closeBtn = document.getElementById('ag-close');
      if (closeBtn) closeBtn.onclick = closeStoryModal;

      document.querySelectorAll('[data-ag-tab]').forEach(btn => {
        btn.onclick = () => {
          tab = btn.dataset.agTab;
          renderAuth();
        };
      });

      const bodyEl = document.getElementById('ag-body');

      if (tab === 'guest') {
        bodyEl.innerHTML = `
          <div class="p-4 rounded-[26px] bg-[#fff1f2] space-y-3">
            <p class="text-xs text-[#881337] font-semibold leading-relaxed">
              Misafir modunda verileriniz yalnızca bu sekme açıkken tutulur; sekme veya tarayıcı kapatıldığında silinir.
            </p>
            <button id="ag-confirm-guest" type="button" class="w-full px-5 py-3 rounded-full bg-white border border-[#fda4af] text-[#9f1239] text-xs font-extrabold hover:bg-[#ffe4e6] transition">
              Misafir Olarak Devam Et
            </button>
          </div>
        `;
        document.getElementById('ag-confirm-guest').onclick = async () => {
          setStoredSessionToken('', false);
          setEphemeralGuestId('guest-' + Math.random().toString(36).slice(2, 11));
          closeStoryModal();
          showToast('Misafir modu açıldı (verileriniz bu oturum sonunda silinir).', true);
          await fetchState();
        };
        return;
      }

      if (tab === 'register') {
        bodyEl.innerHTML = `
          <div class="space-y-3.5">
            <div class="space-y-2.5">
              <div>
                <label class="block text-xs font-bold mb-1 text-[#334155]">E-posta veya telefon numarası *</label>
                <input id="rg-contact" value="${esc(regDraft.contact)}" placeholder="ornek@gmail.com veya 05XX XXX XX XX" autocomplete="username" class="paper-input w-full px-3.5 py-2.5 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold mb-1 text-[#334155]">İsim <span class="text-[#64748b] font-normal">(İsteğe bağlı)</span></label>
                <input id="rg-fn" value="${esc(regDraft.first_name)}" placeholder="Örn: Deniz" class="paper-input w-full px-3.5 py-2 text-sm" />
              </div>
            </div>

            <div id="rg-pad-host"></div>

            <div class="flex items-center justify-end gap-2">
              <label class="flex items-center gap-1.5 text-xs font-bold text-[#1e293b] cursor-pointer">
                <input id="rg-rem" type="checkbox" ${regDraft.remember_me ? 'checked' : ''} class="w-4 h-4 accent-[#2b86ff] rounded" />
                <span>Beni hatırla</span>
              </label>
            </div>

            ${ephemeralGuestId ? `<p class="text-[11px] font-bold text-[#059669]">✓ Misafir oturumundaki verilerin yeni hesabına aktarılacak.</p>` : ''}

          </div>
        `;

        const syncReg = () => {
          regDraft.contact = document.getElementById('rg-contact')?.value || '';
          regDraft.first_name = document.getElementById('rg-fn')?.value || '';
          regDraft.remember_me = Boolean(document.getElementById('rg-rem')?.checked);
        };


        const padHost = document.getElementById('rg-pad-host');
        const finishReg = async (secretVal) => {
          syncReg();
          const contact = regDraft.contact.trim();
          const isEmail = contact.includes('@') && contact.includes('.');
          const digits = contact.replace(/\D/g, '');
          const isPhone = !contact.includes('@') && digits.length >= 10;
          if (!isEmail && !isPhone) {
            showToast('Lütfen geçerli bir e-posta veya en az 10 haneli telefon numarası girin.', true);
            return;
          }
          const payload = {
            first_name: regDraft.first_name.trim(),
            contact,
            email: isEmail ? contact : '',
            phone: isPhone ? contact : '',
            auth_type: 'password',
            remember_me: regDraft.remember_me,
            onboarding_mode: ephemeralGuestId ? 'keep_current' : 'demo',
            secret: secretVal,
          };
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const d = await res.json();
          if (!res.ok) {
            showToast(d.detail || 'Kayıt oluşturulamadı.', true);
            return;
          }
          setEphemeralGuestId('');
          setStoredSessionToken(d.token, d.remember_me);
          closeStoryModal();
          showToast(`Hoş geldin ${d.user.display_name}! Hesabın artık kalıcı güvende.`);
          await fetchState();
        };

        authCleanupPad = window.AuthPads.mountPassword(padHost, { mode: 'register', submitLabel: 'Hesabımı Oluştur', onSubmit: finishReg });
        return;
      }

      if (tab === 'login') {
        bodyEl.innerHTML = `
          <div class="space-y-3.5">
            <div>
              <label class="block text-xs font-bold mb-1 text-[#334155]">E-posta veya telefon numarası</label>
              <input id="lg-ident" value="${esc(loginDraft.identifier)}" placeholder="ornek@gmail.com veya 05XX..." autocomplete="username" class="paper-input w-full px-3.5 py-2.5 text-sm" />
            </div>
            <div id="lg-lookup-hint" class="text-[11px] font-bold text-[#2563eb] min-h-[16px] -mt-1"></div>
            <div id="lg-pad-host"></div>
            <div class="flex items-center justify-end gap-2">
              <label class="flex items-center gap-1.5 text-xs font-bold text-[#1e293b] cursor-pointer">
                <input id="lg-rem" type="checkbox" ${loginDraft.remember_me ? 'checked' : ''} class="w-4 h-4 accent-[#2b86ff] rounded" />
                <span>Beni hatırla</span>
              </label>
            </div>
          </div>
        `;

        const identInput = document.getElementById('lg-ident');
        const hintEl = document.getElementById('lg-lookup-hint');
        let lookupTimer = null;
        identInput.oninput = () => {
          loginDraft.identifier = identInput.value;
          clearTimeout(lookupTimer);
          lookupTimer = setTimeout(async () => {
            const val = identInput.value.trim();
            if (val.length < 4) return;
            const r = await fetch(`/api/auth/lookup?identifier=${encodeURIComponent(val)}`);
            if (!r.ok) return;
            const info = await r.json();
            if (info.exists) {
              const legacy = info.auth_type === 'pin' ? ' • Eski hesap: 4 haneli PIN\'ini şifre olarak yaz'
                : info.auth_type === 'pattern' ? ' • Eski hesap: deseninle giriş yap' : '';
              const want = info.auth_type === 'pattern' ? 'pattern' : 'password';
              if (want !== loginDraft.auth_type) {
                loginDraft.auth_type = want;
                renderAuth();
              }
              const h2 = document.getElementById('lg-lookup-hint');
              if (h2) h2.textContent = `✓ Merhaba ${info.display_name}!${legacy}`;
            } else if (hintEl) {
              hintEl.textContent = '';
            }
          }, 320);
        };


        const doLogin = async (secretVal) => {
          const ident = document.getElementById('lg-ident')?.value.trim() || loginDraft.identifier;
          const rem = Boolean(document.getElementById('lg-rem')?.checked);
          if (!ident) {
            showToast('Lütfen önce e-posta veya telefon numaranızı yazın.', true);
            return;
          }
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: ident, secret: secretVal, remember_me: rem }),
          });
          const d = await res.json();
          if (!res.ok) {
            showToast(d.detail || 'Giriş yapılamadı.', true);
            window.AuthPads.fail(document.getElementById('lg-pad-host'));
            return;
          }
          setEphemeralGuestId('');
          setStoredSessionToken(d.token, d.remember_me);
          closeStoryModal();
          showToast(`Tekrar hoş geldin ${d.user.display_name}!`);
          await fetchState();
        };

        const padHost = document.getElementById('lg-pad-host');
        authCleanupPad = loginDraft.auth_type === 'pattern'
          ? mountPlayfulPatternPad(padHost, { submitLabel: 'Desenle Giriş Yap', onSubmit: doLogin })
          : window.AuthPads.mountPassword(padHost, { mode: 'login', submitLabel: 'Giriş Yap', onSubmit: doLogin });
      }
    };

    renderAuth();
  }

  // ---------- 7. AYARLAR SEKMESİ (HESAP, SATIN ALIMLARI GERİ YÜKLE, GÜVENLİK, BİLDİRİMLER) ----------
  let settingsSecType = 'password';
  let settingsSecOpen = false;

  function renderSettings() {
    const el = document.getElementById('panel-settings');
    if (!el) return;
    if (typeof settingsCleanupPad === 'function') {
      try { settingsCleanupPad(); } catch (_e) {}
      settingsCleanupPad = null;
    }

    const user = state.current_user || null;
    const isGuest = Boolean(ephemeralGuestId || state.is_guest_session);
    const wallet = state.wallet || { points: 0, credits: [], purchase_history: [], high_scores: {} };
    const credits = wallet.credits || [];
    const history = wallet.purchase_history || [];
    const todayIso = new Date().toISOString().slice(0, 10);
    const activeSub = credits.find(c => (c.expires_at || '') >= todayIso) || null;
    const notifs = user?.notifications || { email_updates: true, sms_alerts: true, bill_reminders: true, farm_harvest: true };
    const isRemembered = Boolean((() => { try { return localStorage.getItem('enerji_session_token_v1'); } catch (_e) { return false; } })());
    const qs = ephemeralGuestId ? `?guest_id=${encodeURIComponent(ephemeralGuestId)}` : '';

    el.innerHTML = `
      <!-- 1. HESAP & PROFİL ÖZETİ (En Üst Öncelik) -->
      <div class="paper-card p-6 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-14 h-14 rounded-full bg-gradient-to-br from-[#2b86ff] via-[#7c5cff] to-[#34c759] text-white text-xl font-extrabold inline-flex items-center justify-center shadow-md">
              ${esc(user ? (user.display_name[0] || 'K').toUpperCase() : 'M')}
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-editorial text-2xl text-[#121622]">${esc(user ? user.display_name : (isGuest ? 'Misafir Kullanıcı' : 'Giriş Yapılmadı'))}</h2>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${user ? 'bg-[#ecfdf5] text-[#065f46]' : 'bg-[#fff1f2] text-[#be123c]'}">
                  ${user ? '✓ Kalıcı Hesap & Otomatik Senkron' : '⚠️ Misafir • Veriler Korunmuyor'}
                </span>
              </div>
              <p class="text-xs text-[#5b6476] mt-0.5">
                ${user ? `${esc(user.email)} • ${esc(user.phone)} • Giriş: ${user.auth_type === 'password' ? 'Şifre' : user.auth_type === 'pin' ? 'Eski PIN (şifreye geçmen önerilir)' : 'Eski desen (şifreye geçmen önerilir)'}` : 'Verilerinizin ve çiftlik ilerlemenizin kaybolmaması için 15 saniyede ücretsiz hesabınızı oluşturun.'}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            ${user ? `
              <button id="st-logout-btn" type="button" class="px-4 py-2 rounded-full bg-[#f1f5f9] border border-[#cbd5e1] text-xs font-extrabold text-[#121622] hover:bg-[#e2e8f0]">
                Çıkış Yap
              </button>
            ` : `
              <button id="st-open-reg" type="button" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-xs font-extrabold shadow-sm">
                ✨ Hesap Oluştur &amp; Verilerimi Kaydet
              </button>
              <button id="st-open-login" type="button" class="px-4 py-2 rounded-full bg-[#121622] text-white text-xs font-extrabold">
                🔑 Giriş Yap
              </button>
            `}
          </div>
        </div>

        ${user ? `
          <form id="st-profile-form" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#e2e8f0]">
            <div>
              <label class="block text-xs font-bold mb-1">İsim (İsteğe bağlı)</label>
              <input id="stp-fn" value="${esc(user.first_name)}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1">Soyisim (İsteğe bağlı)</label>
              <input id="stp-ln" value="${esc(user.last_name)}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1">Gmail / E-posta *</label>
              <input id="stp-em" type="email" required value="${esc(user.email)}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1">Telefon Numarası *</label>
              <input id="stp-ph" type="tel" required value="${esc(user.phone)}" class="paper-input w-full px-3 py-2 text-sm" />
            </div>
            <div class="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button type="submit" class="px-5 py-2 rounded-full bg-[#121622] text-white text-xs font-extrabold hover:opacity-90">Profil Bilgilerini Kaydet</button>
            </div>
          </form>
        ` : ''}
      </div>

      <!-- 2. ÜYELİK, SATIN ALIMLAR & SATIN ALIMLARI GERİ YÜKLE (Subscription & Restore Hub) -->
      <div class="paper-card p-6 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span class="px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-extrabold uppercase">Abonelik &amp; Mağaza İşlemleri</span>
            <h3 class="font-editorial text-2xl text-[#121622] mt-0.5">👑 Satın Alımlar &amp; Satın Alımları Geri Yükle</h3>
            <p class="text-xs text-[#5b6476]">Aktif üyelik paketini yönet, kredi geçmişini görüntüle veya başka bir oturumda açtığın üyelikleri hesabına geri yükle.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="st-restore-purchases" type="button" class="px-4 py-2.5 rounded-full bg-[#eff6ff] border border-[#93c5fd] text-[#1d4ed8] text-xs font-extrabold hover:bg-[#dbeafe] transition">
              🔄 Satın Alımları Geri Yükle
            </button>
            <button id="st-manage-plans" type="button" class="px-4 py-2.5 rounded-full bg-gradient-to-r from-[#7c5cff] to-[#2b86ff] text-white text-xs font-extrabold shadow-sm hover:opacity-95 transition">
              👑 Paketleri İncele (${wallet.points} EP)
            </button>
          </div>
        </div>

        <div id="st-restore-banner" class="hidden p-3.5 rounded-2xl text-xs font-bold"></div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="soft-bubble bubble-tint-play p-4">
            <div class="text-[11px] font-bold text-[#6b21a8]">Mevcut Plan Durumu</div>
            <div class="text-base font-extrabold text-[#121622] mt-0.5">${activeSub ? esc(activeSub.label) : 'Ücretsiz Standart Plan'}</div>
            <div class="text-[11px] font-semibold ${activeSub ? 'text-[#059669]' : 'text-[#5b6476]'} mt-0.5">
              ${activeSub ? `Aktif • Bitiş tarihi: ${esc(activeSub.expires_at)}` : 'Çiftlikten EP kazanarak Plus/Pro açabilirsin'}
            </div>
          </div>
          <div class="soft-bubble bubble-tint-atlas p-4">
            <div class="text-[11px] font-bold text-[#4338ca]">Enerji Puanı (EP) Cüzdanı</div>
            <div class="text-2xl font-extrabold text-[#2563eb] num-tabular mt-0.5">${wallet.points} EP</div>
            <div class="text-[11px] text-[#5b6476]">100 EP = Haftalık Plus • 350 EP = Aylık Pro</div>
          </div>
          <div class="soft-bubble bubble-tint-mint p-4">
            <div class="text-[11px] font-bold text-[#047857]">Çiftlik Kayıt Durumu</div>
            <div class="text-base font-extrabold text-[#15803d] mt-0.5">Güneşli Vadi Sv. ${state.farm_state?.level || 1}</div>
            <div class="text-[11px] text-[#5b6476]">${state.farm_state?.coins ?? 260} Altın • ${user ? 'Hesaba Yedekli' : 'Geçici Oturum'}</div>
          </div>
        </div>

        <!-- Satın Alım & Kredi Geçmişi -->
        <div class="space-y-2 pt-1">
          <div class="text-xs font-extrabold text-[#121622]">Satın Alım &amp; Kredi Geçmişi (${history.length || credits.length})</div>
          ${(history.length || credits.length) === 0
            ? '<p class="text-xs text-[#64748b]">Bu hesaba ait henüz bir üyelik veya kredi işlemi bulunmuyor.</p>'
            : `<div class="space-y-1.5">
                ${(history.length ? history : credits).map(tx => `
                  <div class="px-4 py-2.5 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span class="font-extrabold text-[#121622]">${esc(tx.label)}</span>
                      <span class="text-[#64748b] ml-1.5">(${esc(tx.tx_id || tx.id)})</span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="font-bold text-[#4f46e5]">${esc(tx.payment_method || `${tx.cost_points} EP`)}</span>
                      <span class="text-[11px] text-[#64748b]">${esc(tx.redeemed_at)} → ${esc(tx.expires_at)}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${(tx.expires_at || '') >= todayIso ? 'bg-[#ecfdf5] text-[#065f46]' : 'bg-[#f1f5f9] text-[#64748b]'}">
                        ${(tx.expires_at || '') >= todayIso ? 'Aktif' : 'Süresi Doldu'}
                      </span>
                    </div>
                  </div>
                `).join('')}
              </div>`
          }
        </div>
      </div>

      <!-- 3. GÜVENLİK (ŞİFRE) & BİLDİRİMLER -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Güvenlik -->
        <div class="paper-card p-6 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-editorial text-xl text-[#121622]">🔐 Şifre &amp; Giriş Güvenliği</h3>
              <p class="text-xs text-[#5b6476]">Hesap şifreni dilediğin an değiştir. Şifren tek yönlü şifrelenerek saklanır.</p>
            </div>
            ${user ? `
              <button id="st-toggle-sec" type="button" class="px-3.5 py-1.5 rounded-full bg-[#121622] text-white text-xs font-extrabold">
                ${settingsSecOpen ? 'Kapat' : 'Şifre Değiştir'}
              </button>
            ` : ''}
          </div>

          <div class="soft-bubble bubble-tint-atlas p-3.5 flex items-center justify-between gap-3">
            <div>
              <div class="text-xs font-extrabold text-[#121622]">Beni Bu Cihazda Hatırla</div>
              <div class="text-[11px] text-[#5b6476]">Açıkken şifreni yalnızca farklı bir cihazdan girdiğinde sorarız.</div>
            </div>
            <label class="ios-switch" aria-label="Beni bu cihazda hatırla">
              <input id="st-remember-toggle" type="checkbox" ${isRemembered ? 'checked' : ''} ${!authSessionToken ? 'disabled' : ''} />
              <span class="ios-switch-track"></span>
            </label>
          </div>

          ${user && settingsSecOpen ? `
            <div class="space-y-3 pt-2 border-t border-[#e2e8f0]">
              <div id="st-sec-pad-host"></div>
            </div>
          ` : (!user ? '<p class="text-xs text-[#64748b]">Şifre belirlemek için önce ücretsiz hesabınızı oluşturun.</p>' : '')}
        </div>

        <!-- Bildirim Tercihleri -->
        <div class="paper-card p-6 space-y-3.5">
          <div>
            <h3 class="font-editorial text-xl text-[#121622]">🔔 Gmail &amp; Telefon Bildirimleri</h3>
            <p class="text-xs text-[#5b6476]">Hangi gelişmelerden ve tasarruf uyarılarından haberdar olmak istediğini seç.</p>
          </div>

          ${[
            { key: 'email_updates', title: 'Gmail Gelişme & Güncelleme Bülteni', desc: 'Yeni özellikler, tarife rehberi ve çiftlik güncellemeleri' },
            { key: 'sms_alerts', title: 'Telefon / SMS Kademe Aşımı Uyarısı', desc: 'Elektrik veya su 2. kademeye yaklaşırken erken uyarı' },
            { key: 'bill_reminders', title: 'Aylık Fatura & Sayaç Hatırlatıcısı', desc: 'Son ödeme tarihi ve aylık sayaç okuma günü bildirimi' },
            { key: 'farm_harvest', title: 'Güneşli Vadi Hasat & Kamyon Bildirimleri', desc: 'Mahsuller olgunlaştığında ve kamyon döndüğünde haber ver' },
          ].map(item => `
            <div class="soft-bubble bubble-tint-water p-3.5 flex items-center justify-between gap-3">
              <div>
                <div class="text-xs font-extrabold text-[#121622]">${esc(item.title)}</div>
                <div class="text-[11px] text-[#5b6476]">${esc(item.desc)}</div>
              </div>
              <label class="ios-switch">
                <input type="checkbox" data-st-notif="${item.key}" ${notifs[item.key] ? 'checked' : ''} ${!user ? 'disabled' : ''} />
                <span class="ios-switch-track"></span>
              </label>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 4. VERİ YEDEKLEME, DIŞA AKTARMA & TEHLİKELİ BÖLGE -->
      <div class="paper-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 class="font-editorial text-xl text-[#121622]">💾 Veri Yedekleme &amp; Hesap Yönetimi</h3>
          <p class="text-xs text-[#5b6476]">Tüm ev kayıtlarını ve çiftlik yedeğini JSON/CSV olarak indirebilir veya hesabını yönetebilirsin.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <a href="/" class="px-4 py-2 rounded-full bg-gradient-to-r from-[#eef2ff] to-[#e0f2fe] text-[#1d4ed8] text-xs font-extrabold hover:opacity-95 transition">✨ Başlangıç &amp; Oyun Vitrinine Git (/)</a>
          <a href="/api/export/json${qs}" class="px-4 py-2 rounded-full bg-[#f1f5f9] text-xs font-extrabold text-[#121622] hover:bg-[#e2e8f0]">⬇ JSON Tam Yedek</a>
          <a href="/api/export/csv${qs}" class="px-4 py-2 rounded-full bg-[#f1f5f9] text-xs font-extrabold text-[#121622] hover:bg-[#e2e8f0]">📊 CSV Tablo İndir</a>
          ${user ? `<button id="st-delete-acc" type="button" class="px-4 py-2 rounded-full bg-[#fff1f2] border border-[#fecdd3] text-xs font-extrabold text-[#be123c] hover:bg-[#ffe4e6]">Hesabı Sil</button>` : ''}
        </div>
      </div>
    `;

    document.getElementById('st-open-reg')?.addEventListener('click', () => openAuthGateModal({ defaultTab: 'register' }));
    document.getElementById('st-open-login')?.addEventListener('click', () => openAuthGateModal({ defaultTab: 'login' }));
    document.getElementById('st-manage-plans')?.addEventListener('click', () => openWalletModal());

    document.getElementById('st-logout-btn')?.addEventListener('click', async () => {
      if (!window.confirm('Hesabınızdan çıkış yapmak istediğinize emin misiniz? (Tüm çiftlik ve fatura verileriniz hesabınızda güvende kalır.)')) return;
      await fetch('/api/auth/logout', { method: 'POST' });
      setStoredSessionToken('', false);
      showToast('Oturum kapatıldı. İstediğiniz zaman tekrar giriş yapabilirsiniz.');
      await fetchState();
      openAuthGateModal({ defaultTab: 'login' });
    });

    document.getElementById('st-profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/profile/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: document.getElementById('stp-fn').value,
          last_name: document.getElementById('stp-ln').value,
          email: document.getElementById('stp-em').value,
          phone: document.getElementById('stp-ph').value,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.detail || 'Profil güncellenemedi.', true);
        return;
      }
      showToast('Profil ve iletişim bilgileriniz güncellendi.');
      fetchState(selectedMonthKey);
    });

    document.getElementById('st-restore-purchases')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const banner = document.getElementById('st-restore-banner');
      btn.disabled = true;
      btn.textContent = '⟳ Satın Alımlar Taranıyor...';
      try {
        const res = await fetch('/api/purchases/restore', { method: 'POST' });
        const d = await res.json();
        if (banner) {
          banner.classList.remove('hidden');
          banner.className = `p-3.5 rounded-2xl text-xs font-bold ${res.ok ? 'bg-[#ecfdf5] border border-[#a7f3d0] text-[#065f46]' : 'bg-[#fff1f2] border border-[#fecdd3] text-[#9f1239]'}`;
          banner.textContent = res.ok ? `✓ ${d.message}` : `⚠️ ${d.detail || 'Satın alımlar geri yüklenemedi.'}`;
        }
        showToast(res.ok ? d.message : (d.detail || 'Geri yükleme başarısız.'), !res.ok);
        if (res.ok && d.restored_count > 0) {
          await fetchState(selectedMonthKey);
        }
      } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Satın Alımları Geri Yükle';
      }
    });

    document.getElementById('st-remember-toggle')?.addEventListener('change', (e) => {
      if (!authSessionToken) return;
      setStoredSessionToken(authSessionToken, e.target.checked);
      showToast(e.target.checked ? 'Bu cihazda Beni Hatırla aktif edildi.' : 'Oturum yalnızca bu tarayıcı sekmesi açıkken hatırlanacak.');
    });

    document.getElementById('st-toggle-sec')?.addEventListener('click', () => {
      settingsSecOpen = !settingsSecOpen;
      renderSettings();
    });


    const secHost = document.getElementById('st-sec-pad-host');
    if (secHost && user && settingsSecOpen) {
      const saveNewSec = async (newSecret, currentSecret) => {
        const res = await fetch('/api/profile/security', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ auth_type: 'password', new_secret: newSecret, current_secret: currentSecret || '' }),
        });
        const d = await res.json();
        if (!res.ok) {
          showToast(d.detail || 'Şifre güncellenemedi.', true);
          window.AuthPads.fail(secHost);
          return;
        }
        settingsSecOpen = false;
        showToast('Yeni şifren kaydedildi.');
        fetchState(selectedMonthKey);
      };
      settingsCleanupPad = window.AuthPads.mountPassword(secHost, { mode: 'change', submitLabel: 'Yeni Şifreyi Kaydet', onSubmit: saveNewSec });
    }

    el.querySelectorAll('[data-st-notif]').forEach(chk => {
      chk.onchange = async () => {
        if (!user) return;
        const nextNotifs = { ...notifs };
        el.querySelectorAll('[data-st-notif]').forEach(c => {
          nextNotifs[c.dataset.stNotif] = c.checked;
        });
        const res = await fetch('/api/profile/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notifications: nextNotifs }),
        });
        if (res.ok) {
          showToast('Bildirim tercihleriniz güncellendi.');
          const d = await res.json();
          state.current_user = d.user;
        }
      };
    });

    document.getElementById('st-delete-acc')?.addEventListener('click', async () => {
      if (!window.confirm('DİKKAT: Hesabınızı, kayıtlı çiftlik ilerlemenizi ve satın alım geçmişinizi kalıcı olarak silmek istediğinize emin misiniz?')) return;
      const res = await fetch('/api/profile/account', { method: 'DELETE' });
      if (res.ok) {
        setStoredSessionToken('', false);
        showToast('Hesabınız kalıcı olarak silindi.');
        await fetchState();
        openAuthGateModal({ defaultTab: 'register' });
      }
    });
  }

  // ---------- Global Events ----------
  const brandHomeEl = document.getElementById('header-brand-home');
  if (brandHomeEl) {
    brandHomeEl.addEventListener('click', () => switchTab('overview'));
    brandHomeEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchTab('overview');
      }
    });
  }
  document.getElementById('header-account-pill')?.addEventListener('click', () => {
    if (state.current_user) switchTab('settings');
    else openAuthGateModal({ defaultTab: 'login' });
  });
  document.getElementById('btn-guest-register')?.addEventListener('click', () => {
    openAuthGateModal({ defaultTab: 'register' });
  });
  document.getElementById('header-wallet-pill')?.addEventListener('click', () => openWalletModal());
  document.getElementById('story-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'story-modal') closeStoryModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeStoryModal();
  });
  // "Daha Fazla" açılır menüsü
  const moreBtn = document.getElementById('dock-more-btn');
  const moreMenu = document.getElementById('dock-more-menu');
  const setMoreOpen = (open) => {
    if (!moreMenu || !moreBtn) return;
    moreMenu.classList.toggle('hidden', !open);
    moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  moreBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMoreOpen(moreMenu.classList.contains('hidden'));
  });
  document.addEventListener('click', (e) => {
    if (moreMenu && !moreMenu.classList.contains('hidden') && !moreMenu.contains(e.target)) setMoreOpen(false);
    document.querySelectorAll('.header-more[open]').forEach((hm) => {
      if (!hm.contains(e.target)) hm.removeAttribute('open');
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMoreOpen(false);
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setMoreOpen(false);
      switchTab(btn.dataset.tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.getElementById('btn-clear-demo').onclick = async () => {
    await fetch('/api/demo/clear', { method: 'POST' });
    editingRecordId = null;
    editingTariffId = null;
    editingApplianceId = null;
    showToast('Örnek (demo) veriler temizlendi.');
    fetchState();
  };

  document.getElementById('btn-load-demo').onclick = async () => {
    await fetch('/api/demo/reset', { method: 'POST' });
    showToast('Örnek (demo) veriler geri yüklendi.');
    fetchState();
  };

  document.getElementById('input-import-json').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/import/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast(err.detail || 'JSON içe aktarılamadı.', true);
        return;
      }
      showToast('JSON yedeği başarıyla geri yüklendi.');
      fetchState();
    } catch (_err) {
      showToast('Geçersiz JSON dosyası seçildi.', true);
    } finally {
      e.target.value = '';
    }
  };

  fetchState();
})();

