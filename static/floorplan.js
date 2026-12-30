(function () {
  'use strict';

  const STORAGE_KEY = 'enerji_fp_mode_v1';
  const DEFAULT_ROOMS = ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Balkon & Bahçe'];

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNum(v, maxDec = 2) {
    if (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) || !Number.isFinite(Number(v))) {
      return '—';
    }
    return Number(v).toLocaleString('tr-TR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec,
    });
  }

  function formatMoney(v, c) {
    if (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) || !Number.isFinite(Number(v))) {
      return '—';
    }
    return `${Number(v).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${c || 'TRY'}`;
  }

  function normalizeTr(s) {
    return String(s || '')
      .replace(/İ/g, 'i')
      .replace(/I/g, 'ı')
      .toLowerCase()
      .replace(/ı/g, 'i')
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .trim();
  }

  function getViewMode() {
    return '2.5d';
  }

  function setViewMode(_mode) {
    return '2.5d';
  }

  function resolveApplianceIcon(item) {
    const rawName = typeof item === 'string' ? item : (item?.name || item?.label || '');
    const n = normalizeTr(rawName);
    const utility = typeof item === 'object' && item ? item.utility : '';

    if (n.includes('buzdolab')) return '🧊';
    if (n.includes('dondurucu') || n.includes('derin dond')) return '❄️';
    if (n.includes('klima') || n.includes('vantilator')) return '❄️';
    if (n.includes('televizyon') || /\btv\b/.test(n) || n.includes('uydu')) return '📺';
    if (n.includes('bulasik')) return '🍽️';
    if (n.includes('sac kurutma') || n.includes('fon')) return '💨';
    if (n.includes('kurutma')) return '🌀';
    if (n.includes('camasir')) return '🧺';
    if (n.includes('mikrodalga')) return '🍲';
    if (n.includes('firin') || n.includes('ocak') || n.includes('ankastre') || n.includes('tost') || n.includes('airfryer') || n.includes('fritoz')) return '🍳';
    if (n.includes('modem') || n.includes('router') || n.includes('wi-fi') || n.includes('wifi')) return '📶';
    if (n.includes('led') || n.includes('lamba') || n.includes('aydinlatma') || n.includes('ampul') || n.includes('avize')) return '💡';
    if (n.includes('bilgisayar') || /\bpc\b/.test(n) || n.includes('laptop') || n.includes('monitor') || n.includes('dizustu') || n.includes('masaustu')) return '💻';
    if (n.includes('utu')) return '👔';
    if (n.includes('supurge') || n.includes('robot')) return '🤖';
    if (n.includes('kettle') || n.includes('cay') || n.includes('kahve') || n.includes('su isitici')) return '☕';
    if (n.includes('kombi') || n.includes('sofben') || n.includes('isitici') || n.includes('termosifon') || n.includes('radyator')) return '🔥';
    if (n.includes('dus') || n.includes('kuvet') || n.includes('banyo dolum')) return '🚿';
    if (n.includes('musluk') || n.includes('lavabo') || n.includes('durulama')) return '🚰';
    if (n.includes('klozet') || n.includes('rezervuar') || n.includes('tuvalet') || n.includes('sifon')) return '🚽';
    if (n.includes('bahce') || n.includes('sulama') || n.includes('hortum') || n.includes('balkon')) return '🌱';
    if (n.includes('aritma') || n.includes('sebil')) return '💧';

    if (typeof item === 'object' && item && item.icon) return String(item.icon);
    return utility === 'water' ? '💧' : '⚡';
  }

  function resolveRoomTheme(roomName) {
    const n = normalizeTr(roomName);

    if (n.includes('salon') || n.includes('oturma')) {
      return {
        key: 'salon',
        icon: '🛋️',
        tintClass: 'fp-theme-salon',
        accent: '#d97706',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <rect x="34" y="24" width="144" height="74" rx="18" fill="rgba(251,191,36,0.14)" stroke="rgba(217,119,6,0.22)" stroke-width="1.4" stroke-dasharray="4 4"/>
            <path d="M26 22 h104 a10 10 0 0 1 10 10 v16 a8 8 0 0 1 -8 8 h-76 v28 a8 8 0 0 1 -8 8 h-22 a8 8 0 0 1 -8 -8 v-54 a8 8 0 0 1 8 -8 z" fill="rgba(255,251,235,0.88)" stroke="rgba(180,83,9,0.34)" stroke-width="1.6"/>
            <rect x="36" y="27" width="28" height="10" rx="5" fill="rgba(253,230,138,0.8)" stroke="rgba(180,83,9,0.25)" stroke-width="1"/>
            <rect x="70" y="27" width="28" height="10" rx="5" fill="rgba(253,230,138,0.8)" stroke="rgba(180,83,9,0.25)" stroke-width="1"/>
            <rect x="104" y="27" width="26" height="10" rx="5" fill="rgba(253,230,138,0.8)" stroke="rgba(180,83,9,0.25)" stroke-width="1"/>
            <rect x="86" y="64" width="54" height="26" rx="11" fill="rgba(255,255,255,0.85)" stroke="rgba(180,83,9,0.32)" stroke-width="1.4"/>
            <circle cx="186" cy="30" r="11" fill="rgba(134,239,172,0.5)" stroke="rgba(22,163,74,0.35)" stroke-width="1.3"/>
            <rect x="164" y="66" width="38" height="10" rx="5" fill="rgba(226,232,240,0.75)" stroke="rgba(100,116,139,0.3)" stroke-width="1.2"/>
          </svg>
        `,
      };
    }

    if (n.includes('mutfak') || n.includes('kiler')) {
      return {
        key: 'mutfak',
        icon: '🍳',
        tintClass: 'fp-theme-mutfak',
        accent: '#059669',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <rect x="18" y="14" width="184" height="24" rx="8" fill="rgba(255,255,255,0.86)" stroke="rgba(5,150,105,0.34)" stroke-width="1.5"/>
            <rect x="30" y="18" width="32" height="16" rx="4" fill="rgba(209,250,229,0.65)" stroke="rgba(5,150,105,0.34)" stroke-width="1.2"/>
            <circle cx="39" cy="23" r="3" fill="none" stroke="rgba(5,150,105,0.55)" stroke-width="1.2"/>
            <circle cx="53" cy="23" r="3.5" fill="none" stroke="rgba(5,150,105,0.55)" stroke-width="1.2"/>
            <circle cx="39" cy="30" r="2.5" fill="none" stroke="rgba(5,150,105,0.55)" stroke-width="1.2"/>
            <circle cx="53" cy="30" r="3" fill="none" stroke="rgba(5,150,105,0.55)" stroke-width="1.2"/>
            <rect x="128" y="18" width="36" height="16" rx="5" fill="rgba(224,242,254,0.78)" stroke="rgba(14,116,144,0.36)" stroke-width="1.2"/>
            <circle cx="146" cy="26" r="2.2" fill="rgba(14,116,144,0.55)"/>
            <rect x="64" y="60" width="96" height="32" rx="12" fill="rgba(255,255,255,0.84)" stroke="rgba(5,150,105,0.3)" stroke-width="1.5"/>
            <circle cx="84" cy="100" r="7" fill="rgba(167,243,208,0.6)" stroke="rgba(5,150,105,0.34)" stroke-width="1.2"/>
            <circle cx="112" cy="100" r="7" fill="rgba(167,243,208,0.6)" stroke="rgba(5,150,105,0.34)" stroke-width="1.2"/>
            <circle cx="140" cy="100" r="7" fill="rgba(167,243,208,0.6)" stroke="rgba(5,150,105,0.34)" stroke-width="1.2"/>
          </svg>
        `,
      };
    }

    if (n.includes('banyo') || n.includes('wc') || n.includes('tuvalet') || n.includes('dus')) {
      return {
        key: 'banyo',
        icon: '🛁',
        tintClass: 'fp-theme-banyo',
        accent: '#0284c7',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <path d="M24 20 H196 M24 44 H196 M24 68 H196 M24 92 H196 M60 12 V108 M104 12 V108 M148 12 V108" stroke="rgba(56,189,248,0.16)" stroke-width="1"/>
            <rect x="20" y="18" width="94" height="44" rx="18" fill="rgba(255,255,255,0.88)" stroke="rgba(2,132,199,0.36)" stroke-width="1.6"/>
            <rect x="28" y="25" width="78" height="30" rx="13" fill="rgba(224,242,254,0.65)" stroke="rgba(2,132,199,0.24)" stroke-width="1.1"/>
            <circle cx="38" cy="40" r="3" fill="rgba(2,132,199,0.45)"/>
            <rect x="148" y="18" width="50" height="44" rx="12" fill="rgba(255,255,255,0.84)" stroke="rgba(2,132,199,0.32)" stroke-width="1.5"/>
            <circle cx="173" cy="40" r="3.2" fill="rgba(2,132,199,0.45)"/>
            <line x1="156" y1="24" x2="190" y2="56" stroke="rgba(56,189,248,0.28)" stroke-width="1"/>
            <rect x="138" y="78" width="60" height="24" rx="10" fill="rgba(255,255,255,0.86)" stroke="rgba(2,132,199,0.32)" stroke-width="1.4"/>
            <ellipse cx="168" cy="90" rx="14" ry="7" fill="rgba(224,242,254,0.75)" stroke="rgba(2,132,199,0.3)" stroke-width="1.1"/>
          </svg>
        `,
      };
    }

    if (n.includes('yatak') || n.includes('cocuk') || n.includes('misafir') || n.includes('ebeveyn') || n.includes('genc')) {
      return {
        key: 'yatak',
        icon: '🛏️',
        tintClass: 'fp-theme-yatak',
        accent: '#7c3aed',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <rect x="34" y="54" width="152" height="52" rx="16" fill="rgba(233,213,255,0.22)" stroke="rgba(124,58,237,0.18)" stroke-width="1.2" stroke-dasharray="4 4"/>
            <rect x="64" y="16" width="92" height="78" rx="14" fill="rgba(255,255,255,0.9)" stroke="rgba(124,58,237,0.36)" stroke-width="1.6"/>
            <rect x="72" y="22" width="34" height="16" rx="6" fill="rgba(243,232,255,0.85)" stroke="rgba(124,58,237,0.28)" stroke-width="1.2"/>
            <rect x="114" y="22" width="34" height="16" rx="6" fill="rgba(243,232,255,0.85)" stroke="rgba(124,58,237,0.28)" stroke-width="1.2"/>
            <path d="M66 48 H154 V84 A10 10 0 0 1 144 94 H76 A10 10 0 0 1 66 84 Z" fill="rgba(221,214,254,0.45)" stroke="rgba(124,58,237,0.24)" stroke-width="1.1"/>
            <rect x="34" y="18" width="22" height="22" rx="7" fill="rgba(255,255,255,0.86)" stroke="rgba(124,58,237,0.3)" stroke-width="1.3"/>
            <circle cx="45" cy="29" r="5" fill="rgba(253,230,138,0.75)"/>
            <rect x="164" y="18" width="22" height="22" rx="7" fill="rgba(255,255,255,0.86)" stroke="rgba(124,58,237,0.3)" stroke-width="1.3"/>
            <circle cx="175" cy="29" r="5" fill="rgba(253,230,138,0.75)"/>
          </svg>
        `,
      };
    }

    if (n.includes('calisma') || n.includes('ofis')) {
      return {
        key: 'calisma',
        icon: '💻',
        tintClass: 'fp-theme-calisma',
        accent: '#4f46e5',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <rect x="40" y="18" width="140" height="32" rx="10" fill="rgba(255,255,255,0.88)" stroke="rgba(79,70,229,0.34)" stroke-width="1.6"/>
            <rect x="86" y="24" width="48" height="8" rx="4" fill="rgba(199,210,254,0.85)" stroke="rgba(79,70,229,0.35)" stroke-width="1.1"/>
            <rect x="94" y="36" width="32" height="9" rx="3" fill="rgba(224,231,255,0.8)" stroke="rgba(79,70,229,0.28)" stroke-width="1"/>
            <circle cx="110" cy="74" r="18" fill="rgba(255,255,255,0.88)" stroke="rgba(79,70,229,0.36)" stroke-width="1.5"/>
            <path d="M95 86 Q110 96 125 86" fill="none" stroke="rgba(79,70,229,0.42)" stroke-width="3" stroke-linecap="round"/>
            <rect x="20" y="64" width="20" height="40" rx="6" fill="rgba(224,231,255,0.65)" stroke="rgba(79,70,229,0.28)" stroke-width="1.2"/>
          </svg>
        `,
      };
    }

    if (n.includes('balkon') || n.includes('bahce') || n.includes('teras') || n.includes('veranda')) {
      return {
        key: 'balkon',
        icon: '🌿',
        tintClass: 'fp-theme-balkon',
        accent: '#16a34a',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <path d="M16 32 H204 M16 54 H204 M16 76 H204 M16 98 H204" stroke="rgba(180,130,70,0.18)" stroke-width="1.2"/>
            <rect x="20" y="16" width="52" height="18" rx="9" fill="rgba(187,247,208,0.65)" stroke="rgba(22,163,74,0.36)" stroke-width="1.3"/>
            <circle cx="32" cy="25" r="5" fill="rgba(74,222,128,0.6)"/>
            <circle cx="46" cy="25" r="6" fill="rgba(34,197,94,0.5)"/>
            <circle cx="60" cy="25" r="5" fill="rgba(74,222,128,0.6)"/>
            <circle cx="132" cy="64" r="20" fill="rgba(255,255,255,0.86)" stroke="rgba(22,163,74,0.34)" stroke-width="1.5"/>
            <circle cx="100" cy="64" r="8" fill="rgba(220,252,231,0.8)" stroke="rgba(22,163,74,0.32)" stroke-width="1.2"/>
            <circle cx="164" cy="64" r="8" fill="rgba(220,252,231,0.8)" stroke="rgba(22,163,74,0.32)" stroke-width="1.2"/>
            <circle cx="190" cy="92" r="12" fill="rgba(187,247,208,0.68)" stroke="rgba(22,163,74,0.34)" stroke-width="1.3"/>
          </svg>
        `,
      };
    }

    if (n.includes('camasir') || n.includes('antre') || n.includes('hol') || n.includes('koridor')) {
      return {
        key: 'camasir',
        icon: '🧺',
        tintClass: 'fp-theme-camasir',
        accent: '#0e7490',
        furnitureSvg: `
          <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
            <rect x="24" y="18" width="96" height="36" rx="10" fill="rgba(255,255,255,0.86)" stroke="rgba(14,116,144,0.32)" stroke-width="1.5"/>
            <rect x="32" y="23" width="36" height="26" rx="6" fill="rgba(207,250,254,0.6)" stroke="rgba(14,116,144,0.3)" stroke-width="1.2"/>
            <circle cx="50" cy="36" r="8" fill="rgba(255,255,255,0.8)" stroke="rgba(14,116,144,0.38)" stroke-width="1.3"/>
            <rect x="76" y="23" width="36" height="26" rx="6" fill="rgba(207,250,254,0.6)" stroke="rgba(14,116,144,0.3)" stroke-width="1.2"/>
            <circle cx="94" cy="36" r="8" fill="rgba(255,255,255,0.8)" stroke="rgba(14,116,144,0.38)" stroke-width="1.3"/>
            <circle cx="170" cy="64" r="16" fill="rgba(255,255,255,0.84)" stroke="rgba(14,116,144,0.3)" stroke-width="1.4" stroke-dasharray="3 3"/>
            <rect x="32" y="76" width="90" height="20" rx="8" fill="rgba(241,245,249,0.85)" stroke="rgba(100,116,139,0.28)" stroke-width="1.2"/>
          </svg>
        `,
      };
    }

    return {
      key: 'studio',
      icon: '🏡',
      tintClass: 'fp-theme-studio',
      accent: '#ea580c',
      furnitureSvg: `
        <svg viewBox="0 0 220 120" class="fp-room-furniture" aria-hidden="true">
          <ellipse cx="110" cy="62" rx="64" ry="34" fill="rgba(254,215,170,0.24)" stroke="rgba(234,88,12,0.2)" stroke-width="1.3" stroke-dasharray="4 4"/>
          <rect x="46" y="34" width="44" height="36" rx="14" fill="rgba(255,255,255,0.88)" stroke="rgba(234,88,12,0.32)" stroke-width="1.5"/>
          <circle cx="122" cy="60" r="16" fill="rgba(255,255,255,0.86)" stroke="rgba(234,88,12,0.3)" stroke-width="1.4"/>
          <circle cx="176" cy="34" r="11" fill="rgba(187,247,208,0.6)" stroke="rgba(22,163,74,0.32)" stroke-width="1.2"/>
        </svg>
      `,
    };
  }

  function ensureFloorplanStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('enerji-floorplan-styles')) return;

    const style = document.createElement('style');
    style.id = 'enerji-floorplan-styles';
    style.textContent = `
      .fp-modal-rooms-grid {
        grid-template-columns: repeat(auto-fit, minmax(168px, 1fr));
        gap: 0.7rem;
      }

      .fp-room-tile {
        min-height: 136px;
      }

      .fp-modal-blueprint .fp-room-tile {
        min-height: 106px;
      }

      .fp-modal-blueprint .fp-wall-bevel {
        padding: 0.72rem 0.78rem;
        gap: 0.45rem;
      }

      .fp-mode-25d .fp-room-tile.fp-theme-salon {
        background: linear-gradient(155deg, rgba(255, 251, 238, 0.96) 0%, rgba(254, 243, 199, 0.68) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-mutfak {
        background: linear-gradient(155deg, rgba(242, 253, 247, 0.96) 0%, rgba(209, 250, 229, 0.66) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-banyo {
        background: linear-gradient(155deg, rgba(240, 249, 255, 0.96) 0%, rgba(224, 242, 254, 0.74) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-yatak {
        background: linear-gradient(155deg, rgba(250, 245, 255, 0.96) 0%, rgba(243, 232, 255, 0.7) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-calisma {
        background: linear-gradient(155deg, rgba(238, 242, 255, 0.96) 0%, rgba(224, 231, 255, 0.7) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-balkon {
        background: linear-gradient(155deg, rgba(247, 254, 231, 0.96) 0%, rgba(220, 252, 231, 0.7) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-camasir {
        background: linear-gradient(155deg, rgba(241, 248, 252, 0.96) 0%, rgba(226, 238, 248, 0.74) 100%);
      }
      .fp-mode-25d .fp-room-tile.fp-theme-studio {
        background: linear-gradient(155deg, rgba(255, 247, 237, 0.96) 0%, rgba(255, 237, 213, 0.7) 100%);
      }

      .fp-mode-2d .fp-room-tile {
        background: rgba(255, 255, 255, 0.84);
      }

      .fp-blueprint-wrap .fp-room-tile.is-selected {
        background: linear-gradient(145deg, #ffffff 0%, #eff6ff 100%);
      }

      .fp-room-furniture {
        position: absolute;
        inset: 6px;
        width: calc(100% - 12px);
        height: calc(100% - 12px);
        pointer-events: none;
        opacity: 0.62;
        z-index: 0;
        transition: opacity 0.22s ease;
      }

      .fp-mode-2d .fp-room-furniture {
        opacity: 0.78;
      }

      .fp-room-content {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
        gap: 0.55rem;
      }

      .fp-flow-ribbons {
        width: 100%;
        height: 44px;
        display: block;
        overflow: visible;
      }
    `;
    document.head.appendChild(style);
  }

  function normalizeRoomsList(rooms) {
    const raw = Array.isArray(rooms) ? rooms : [];
    const list = raw
      .map(r => (typeof r === 'string' ? r.trim() : String(r?.name || '').trim()))
      .filter(Boolean);
    return list.length ? list : [...DEFAULT_ROOMS];
  }

  function itemLiters(item) {
    if (!item) return 0;
    if (item.monthly_liters !== null && item.monthly_liters !== undefined && !Number.isNaN(Number(item.monthly_liters))) {
      return Number(item.monthly_liters);
    }
    const m3 = Number(item.monthly_consumption);
    return Number.isFinite(m3) ? m3 * 1000 : 0;
  }

  function buildRoomBuckets(rooms, elecItems, waterItems) {
    const buckets = new Map();
    rooms.forEach(name => {
      buckets.set(name, { name, elec: [], water: [], kwh: 0, liters: 0 });
    });

    (Array.isArray(elecItems) ? elecItems : []).forEach(item => {
      const rawRoom = String(item?.room || '').trim();
      const targetRoom = rawRoom || 'Salon';
      const bucket = buckets.get(targetRoom) || (!rawRoom ? buckets.get(rooms[0]) : null);
      if (!bucket) return;
      bucket.elec.push({ ...item, utility: 'electricity' });
      const kwh = Number(item?.monthly_consumption);
      if (Number.isFinite(kwh)) bucket.kwh += kwh;
    });

    (Array.isArray(waterItems) ? waterItems : []).forEach(item => {
      const rawRoom = String(item?.room || '').trim();
      const targetRoom = rawRoom || 'Banyo';
      const bucket = buckets.get(targetRoom) || (!rawRoom ? buckets.get(rooms[0]) : null);
      if (!bucket) return;
      bucket.water.push({ ...item, utility: 'water' });
      bucket.liters += itemLiters(item);
    });

    return Array.from(buckets.values());
  }

  function shortName(name, maxLen = 15) {
    const s = String(name || '').trim();
    if (s.length <= maxLen) return s;
    return `${s.slice(0, maxLen - 1)}…`;
  }

  function formatTooltip(item, isElec) {
    const name = item?.name || 'Cihaz';
    const monthly = isElec
      ? `${formatNum(item?.monthly_consumption, 1)} kWh`
      : `${formatNum(itemLiters(item), 0)} L`;
    const cost = item?.estimated_cost !== null && item?.estimated_cost !== undefined
      ? formatMoney(item.estimated_cost, item.currency)
      : 'Tarife bekleniyor';
    return `${name}: ${monthly}/ay • ≈ ${cost}`;
  }

  function renderRoomTileHTML(bucket, options = {}) {
    const { compact = false, isSelected = false, attrName = 'data-fp-room' } = options;
    const theme = resolveRoomTheme(bucket.name);
    const combined = [
      ...bucket.elec.map(a => ({ ...a, _isElec: true })),
      ...bucket.water.map(a => ({ ...a, _isElec: false })),
    ];
    const maxTokens = compact ? 5 : 6;
    const visible = combined.slice(0, maxTokens);
    const overflowCount = Math.max(0, combined.length - maxTokens);
    const hasElec = bucket.kwh > 0;
    const hasWater = bucket.liters > 0;

    return `
      <div
        role="button"
        tabindex="0"
        ${attrName}="${esc(bucket.name)}"
        ${compact ? `aria-pressed="${isSelected ? 'true' : 'false'}"` : ''}
        class="fp-room-tile ${theme.tintClass} ${isSelected ? 'is-selected' : ''}"
        aria-label="${esc(bucket.name)} odasını aç (${combined.length} cihaz)"
      >
        <div class="fp-wall-bevel">
          ${theme.furnitureSvg}
          <div class="fp-room-content">
            <div class="flex items-start justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-6 h-6 rounded-full bg-white/90 shadow-xs inline-flex items-center justify-center text-sm shrink-0">${theme.icon}</span>
                <span class="text-xs font-extrabold text-[#121622] truncate">${esc(bucket.name)}</span>
              </div>
              <div class="flex flex-wrap items-center justify-end gap-1 shrink-0">
                ${hasElec ? `<span class="px-2 py-0.5 rounded-full bg-[#fff7ed]/95 border border-[#fed7aa] text-[#c2410c] text-[10px] font-extrabold num-tabular">${esc(formatNum(bucket.kwh, 1))} kWh</span>` : ''}
                ${hasWater ? `<span class="px-2 py-0.5 rounded-full bg-[#f0f9ff]/95 border border-[#bae6fd] text-[#0369a1] text-[10px] font-extrabold num-tabular">${esc(formatNum(bucket.liters, 0))} L</span>` : ''}
                ${(!hasElec && !hasWater) ? `<span class="px-2 py-0.5 rounded-full bg-white/80 text-[#64748b] text-[10px] font-bold">${combined.length} cihaz</span>` : ''}
              </div>
            </div>

            <div class="fp-app-tokens">
              ${combined.length === 0
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 border border-dashed border-[#cbd5e1] text-[10px] font-bold text-[#64748b]">+ Eşya Ekle</span>`
                : visible.map(item => {
                    const icon = resolveApplianceIcon(item);
                    const valText = item._isElec
                      ? `${formatNum(item.monthly_consumption, 1)} kWh`
                      : `${formatNum(itemLiters(item), 0)} L`;
                    return `
                      <span
                        class="fp-app-token ${item._isElec ? 'fp-app-token-elec' : 'fp-app-token-water'}"
                        title="${esc(formatTooltip(item, item._isElec))}"
                      >
                        <span class="leading-none">${icon}</span>
                        ${compact ? '' : `<span class="truncate max-w-[82px]">${esc(shortName(item.name, 13))}</span>`}
                        <span class="opacity-80 num-tabular text-[10px]">${esc(valText)}</span>
                      </span>
                    `;
                  }).join('')}
              ${overflowCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-white/90 text-[#334155] text-[10px] font-extrabold shadow-xs">+${overflowCount} daha</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderHomeStageHTML(ctx = {}) {
    ensureFloorplanStyles();

    const cur = ctx.record || {};
    const monthLabel = ctx.monthLabel || '—';
    const rooms = normalizeRoomsList(ctx.rooms);
    const elecItems = Array.isArray(ctx.elecItems) ? ctx.elecItems : [];
    const waterItems = Array.isArray(ctx.waterItems) ? ctx.waterItems : [];
    const mode = (ctx.viewMode === '2d' || ctx.viewMode === '2.5d') ? ctx.viewMode : getViewMode();
    const buckets = buildRoomBuckets(rooms, elecItems, waterItems);

    const physE = cur.physics?.electricity;
    const physW = cur.physics?.water;
    const ee = cur.elec_estimate;
    const we = cur.water_estimate;
    const sameCurrency = ee?.status === 'ok' && we?.status === 'ok' && ee.currency === we.currency;
    const combinedEst = sameCurrency ? (Number(ee.total) + Number(we.total)) : null;

    const avgWatts = physE?.available
      ? formatNum(physE.avg_power_watts, 0)
      : (cur.elec_kwh != null && !Number.isNaN(Number(cur.elec_kwh))
        ? formatNum((Number(cur.elec_kwh) * 1000) / ((Number(cur.period_days) || 30) * 24), 0)
        : '—');

    const waterLiters = physW?.available
      ? formatNum(physW.liters, 0)
      : (cur.water_m3 != null && !Number.isNaN(Number(cur.water_m3))
        ? formatNum(Number(cur.water_m3) * 1000, 0)
        : '—');

    const elecTierLabel = ee?.active_tier
      ? `${ee.active_tier}. Kademe`
      : (ee?.status === 'ok' ? 'Tarife etkin' : 'Tarife eksik');

    const waterTierLabel = we?.active_tier
      ? `${we.active_tier}. Kademe`
      : (we?.status === 'ok' ? 'Tarife etkin' : 'Tarife eksik');

    const totalDevices = elecItems.length + waterItems.length;

    return `
      <div class="fp-stage ${ctx.animateFlow ? 'flow-animate' : ''}">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-3 py-0.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-[10px] font-extrabold tracking-wide uppercase shadow-xs">CANLI EV &amp; ODA MAKETİ</span>
            <span class="text-xs font-semibold text-[#5b6476]">${esc(monthLabel)} verisine göre anlık ölçeklenir</span>
          </div>
          <h2 class="font-editorial text-2xl sm:text-3xl text-[#121622] mt-1 leading-tight">Evindeki odalar, eşyalar ve faturaya dönüşüm akışı</h2>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button id="btn-open-rooms" type="button" data-fp-first-room="${esc(rooms[0] || 'Salon')}" class="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2b86ff] to-[#34c759] text-white text-[11px] font-extrabold shadow-sm hover:opacity-95 transition">
            🏠 Odaları &amp; Eşyaları Yönet (${rooms.length})
          </button>
          <button id="btn-replay-flow" type="button" class="px-3.5 py-1.5 rounded-full bg-white/90 border border-[#d4cdbf] text-[11px] font-bold text-[#356a65] hover:bg-[#e3efeb] transition shadow-xs">
            ↻ Akışı Tekrar Oynat
          </button>
        </div>
      </div>

      <!-- Kuş Bakışı Ev Planı (2.5B Maket / 2B Mimari Plan) -->
      <div class="fp-blueprint-wrap ${mode === '2.5d' ? 'fp-mode-25d' : 'fp-mode-2d'}">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
          <div class="flex items-center gap-2 text-[11px] font-extrabold text-[#334155]">
            <span class="px-2.5 py-0.5 rounded-full bg-white/90 border border-white shadow-xs">${mode === '2.5d' ? '2.5B İzometrik Maket' : '2B Mimari Plan'}</span>
            <span>${buckets.length} Oda • ${totalDevices} Cihaz</span>
          </div>
          <div class="flex items-center gap-3 text-[11px] font-bold">
            <span class="inline-flex items-center gap-1.5 text-[#c2410c]"><span class="w-2.5 h-2.5 rounded-full bg-[#f97316]"></span> Elektrik</span>
            <span class="inline-flex items-center gap-1.5 text-[#0369a1]"><span class="w-2.5 h-2.5 rounded-full bg-[#0ea5e9]"></span> Su</span>
            <span class="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/90 border border-[#cbd5e1] text-[9px] font-extrabold text-[#475569]" title="Kuzey Yönü">K↑</span>
          </div>
        </div>

        <div class="fp-rooms-grid">
          ${buckets.map(b => renderRoomTileHTML(b, { compact: false, attrName: 'data-fp-room' })).join('')}
        </div>
      </div>

      <!-- Enerji & Su Akış Kurdeleleri + 3 Yumuşak Gradient Squircle Baloncuk -->
      <div class="space-y-1">
        <svg viewBox="0 0 760 44" class="fp-flow-ribbons" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="fpElecRibbon" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffb347" />
              <stop offset="100%" stop-color="#ff6b43" />
            </linearGradient>
            <linearGradient id="fpWaterRibbon" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="100%" stop-color="#2dd4bf" />
            </linearGradient>
          </defs>
          <path class="flow-path flow-path-elec" pathLength="400" d="M180 2 C180 24, 125 20, 125 42" fill="none" stroke="url(#fpElecRibbon)" stroke-width="3.4" stroke-linecap="round" />
          <path class="flow-path flow-path-elec" pathLength="400" d="M220 2 C280 20, 560 14, 635 42" fill="none" stroke="url(#fpElecRibbon)" stroke-width="2.6" stroke-linecap="round" stroke-opacity="0.78" />
          <path class="flow-path flow-path-water" pathLength="400" d="M380 2 C380 22, 380 22, 380 42" fill="none" stroke="url(#fpWaterRibbon)" stroke-width="3.4" stroke-linecap="round" />
          <path class="flow-path flow-path-water" pathLength="400" d="M410 2 C460 20, 575 18, 645 42" fill="none" stroke="url(#fpWaterRibbon)" stroke-width="2.6" stroke-linecap="round" stroke-opacity="0.78" />
          <circle cx="125" cy="41" r="3.5" fill="#ff6b43" />
          <circle cx="380" cy="41" r="3.5" fill="#249ef8" />
          <circle cx="640" cy="41" r="3.5" fill="#6b6ff8" />
        </svg>

        <div class="fp-flow-grid">
          <button id="hs-meters-elec" type="button" class="health-bubble bubble-elec flow-reveal-meter p-4 text-left flex flex-col justify-between min-h-[126px]">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="text-xs font-extrabold">⚡ Elektrik Sayacı</span>
              <span class="bubble-glass-pill">${esc(elecTierLabel)}</span>
            </div>
            <div class="my-1">
              <span class="text-2xl sm:text-3xl font-extrabold num-tabular">${esc(formatNum(cur.elec_kwh, 1))}</span>
              <span class="text-xs font-extrabold ml-1">kWh</span>
            </div>
            <div class="text-[11px] font-bold opacity-90">Ort. ${esc(avgWatts)} W • Sayacı düzenle →</div>
          </button>

          <button id="hs-meters-water" type="button" class="health-bubble bubble-water flow-reveal-meter p-4 text-left flex flex-col justify-between min-h-[126px]">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="text-xs font-extrabold">💧 Su Sayacı</span>
              <span class="bubble-glass-pill">${esc(waterTierLabel)}</span>
            </div>
            <div class="my-1">
              <span class="text-2xl sm:text-3xl font-extrabold num-tabular">${esc(formatNum(cur.water_m3, 2))}</span>
              <span class="text-xs font-extrabold ml-1">m³</span>
            </div>
            <div class="text-[11px] font-bold opacity-90">${esc(waterLiters)} L • Sayacı düzenle →</div>
          </button>

          <button id="hs-bill-node" type="button" class="health-bubble bubble-atlas flow-reveal-bill p-4 text-left flex flex-col justify-between min-h-[126px]">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="text-xs font-extrabold">🧾 Tahmini Fatura</span>
              <span class="bubble-glass-pill">Detaylara in ↓</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 my-1">
              <span class="bubble-glass-pill num-tabular">⚡ ${esc(ee?.status === 'ok' ? formatMoney(ee.total, ee.currency) : 'Eksik')}</span>
              <span class="bubble-glass-pill num-tabular">💧 ${esc(we?.status === 'ok' ? formatMoney(we.total, we.currency) : 'Eksik')}</span>
            </div>
            <div class="text-[11px] font-extrabold num-tabular">
              ${sameCurrency ? `Toplam: ${esc(formatMoney(combinedEst, ee.currency))}` : 'Tarife özetini gör ↓'}
            </div>
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5b6476] pt-1 border-t border-[#e2e8f0]">
        <span>İpucu: Evin <strong class="text-[#121622]">odalarına tıklayarak</strong> salon, mutfak, banyo eşyalarını ekleyip düzenleyebilirsin.</span>
        <span class="font-semibold text-[#2563eb]">1 kWh = 3,6 MJ • 1 m³ = 1000 L</span>
      </div>
      </div>
    `;
  }

  function bindHomeStageEvents(rootEl, callbacks = {}) {
    const root = rootEl || document.getElementById('intro-flow-card') || document;
    if (!root) return;

    root.querySelectorAll('[data-fp-room]').forEach(tile => {
      const open = () => {
        const roomName = tile.getAttribute('data-fp-room') || 'Salon';
        if (typeof callbacks.onOpenRoom === 'function') callbacks.onOpenRoom(roomName);
      };
      tile.addEventListener('click', open);
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    const openRoomsBtn = root.querySelector('#btn-open-rooms');
    if (openRoomsBtn) {
      openRoomsBtn.addEventListener('click', () => {
        const firstRoom = openRoomsBtn.getAttribute('data-fp-first-room')
          || root.querySelector('[data-fp-room]')?.getAttribute('data-fp-room')
          || 'Salon';
        if (typeof callbacks.onOpenRoom === 'function') callbacks.onOpenRoom(firstRoom);
      });
    }

    const replayBtn = root.querySelector('#btn-replay-flow');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        const stage = (root.id === 'intro-flow-card' ? root : root.closest?.('#intro-flow-card'))
          || document.getElementById('intro-flow-card')
          || root;
        const innerStage = root.querySelector ? root.querySelector('.fp-stage') : null;
        stage.classList.remove('flow-animate');
        if (innerStage) innerStage.classList.remove('flow-animate');
        void stage.offsetWidth;
        stage.classList.add('flow-animate');
        if (innerStage) innerStage.classList.add('flow-animate');
      });
    }

    root.querySelectorAll('[data-fp-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = setViewMode(btn.getAttribute('data-fp-mode'));
        if (typeof callbacks.onViewModeChange === 'function') {
          callbacks.onViewModeChange(nextMode);
        }
      });
    });

    const meterElecBtn = root.querySelector('#hs-meters-elec');
    if (meterElecBtn) {
      meterElecBtn.addEventListener('click', () => {
        if (typeof callbacks.onOpenMeters === 'function') callbacks.onOpenMeters();
      });
    }

    const meterWaterBtn = root.querySelector('#hs-meters-water');
    if (meterWaterBtn) {
      meterWaterBtn.addEventListener('click', () => {
        if (typeof callbacks.onOpenMeters === 'function') callbacks.onOpenMeters();
      });
    }

    const billBtn = root.querySelector('#hs-bill-node');
    if (billBtn) {
      billBtn.addEventListener('click', () => {
        if (typeof callbacks.onScrollToBills === 'function') callbacks.onScrollToBills();
      });
    }
  }

  function renderModalFloorplanHTML(ctx = {}) {
    ensureFloorplanStyles();

    const rooms = normalizeRoomsList(ctx.rooms);
    const activeRoom = ctx.activeRoom && rooms.includes(ctx.activeRoom) ? ctx.activeRoom : rooms[0];
    const elecItems = Array.isArray(ctx.elecItems) ? ctx.elecItems : [];
    const waterItems = Array.isArray(ctx.waterItems) ? ctx.waterItems : [];
    const mode = (ctx.viewMode === '2d' || ctx.viewMode === '2.5d') ? ctx.viewMode : getViewMode();
    const buckets = buildRoomBuckets(rooms, elecItems, waterItems);

    return `
      <div class="fp-blueprint-wrap fp-modal-blueprint ${mode === '2.5d' ? 'fp-mode-25d' : 'fp-mode-2d'} space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-[#121622] flex items-center gap-2">
            <span>🗺️ 2.5B Kuş Bakışı Oda Seçici</span>
            <span class="px-2 py-0.5 rounded-full bg-white/90 text-[#2563eb] text-[10px] font-extrabold">${esc(activeRoom)} seçili</span>
          </div>
        </div>
        <div class="fp-rooms-grid fp-modal-rooms-grid">
          ${buckets.map(b => renderRoomTileHTML(b, {
            compact: true,
            isSelected: b.name === activeRoom,
            attrName: 'data-fp-modal-room',
          })).join('')}
        </div>
      </div>
    `;
  }

  function bindModalFloorplanEvents(rootEl, callbacks = {}) {
    const root = rootEl || document;
    root.querySelectorAll('[data-fp-modal-room]').forEach(tile => {
      const select = () => {
        const roomName = tile.getAttribute('data-fp-modal-room');
        if (roomName && typeof callbacks.onSelectRoom === 'function') {
          callbacks.onSelectRoom(roomName);
        }
      };
      tile.addEventListener('click', select);
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      });
    });

    root.querySelectorAll('[data-fp-modal-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = setViewMode(btn.getAttribute('data-fp-modal-mode'));
        if (typeof callbacks.onToggleMode === 'function') {
          callbacks.onToggleMode(nextMode);
        }
      });
    });
  }

  window.EnerjiFloorplan = {
    esc,
    formatNum,
    formatMoney,
    getViewMode,
    setViewMode,
    resolveApplianceIcon,
    resolveRoomTheme,
    renderHomeStageHTML,
    bindHomeStageEvents,
    renderModalFloorplanHTML,
    bindModalFloorplanEvents,
  };
})();
