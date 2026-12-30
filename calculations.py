"""
Saf Hesaplama Motoru (Pure Calculation Engine)
----------------------------------------------
Arayüz ve veritabanı kodundan tamamen bağımsızdır.
Elektrik (kWh) ve su (m³) tüketim hesaplamalarını, kademeli/çok zamanlı
tarifeleri, dönemler arası (MoM/YoY) karşılaştırmaları, fiziksel birim
dönüşümlerini, cihaz bazlı teorik tüketim ve maliyet analizlerini,
bekleme yükünü (Always-On), hedef takibini ve senaryo analizlerini yapar.
"""

from __future__ import annotations

import datetime as _dt
import math
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse


MONTH_KEY_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def round1(val: float) -> float:
    return round(float(val), 1)


def round2(val: float) -> float:
    return round(float(val), 2)


def round3(val: float) -> float:
    return round(float(val), 3)


def parse_finite_float(raw: Any) -> Optional[float]:
    """Boş veya geçersiz değerleri None döndürür; NaN/Infinity değerlerini reddeder."""
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, str):
        cleaned = raw.strip().replace(",", ".")
        if cleaned == "":
            return None
        raw = cleaned
    try:
        val = float(raw)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(val):
        return None
    return val


def is_valid_month_key(value: Any) -> bool:
    """YYYY-MM biçiminde geçerli bir ay anahtarı olup olmadığını denetler."""
    if not isinstance(value, str) or not MONTH_KEY_RE.match(value.strip()):
        return False
    year = int(value[:4])
    return 1970 <= year <= 2100


def is_valid_iso_date(value: Any) -> bool:
    """YYYY-MM-DD biçiminde gerçek bir takvim tarihi olup olmadığını denetler."""
    if not isinstance(value, str):
        return False
    cleaned = value.strip()
    if not cleaned:
        return True
    try:
        _dt.datetime.strptime(cleaned, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def is_safe_http_url(value: Any) -> bool:
    """Boş veya yalnızca http/https şemalı güvenli bağlantıları kabul eder."""
    if value is None:
        return True
    if not isinstance(value, str):
        return False
    cleaned = value.strip()
    if cleaned == "":
        return True
    parsed = urlparse(cleaned)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def is_tariff_expired(tariff: Optional[Dict[str, Any]], ref_date: Optional[str] = None) -> bool:
    """Tarifenin geçerlilik bitiş tarihinin referans tarihten önce olup olmadığını döndürür."""
    if not tariff:
        return False
    valid_to = (tariff.get("valid_to") or "").strip()
    if not valid_to or not is_valid_iso_date(valid_to):
        return False
    today_iso = ref_date or _dt.date.today().isoformat()
    return valid_to < today_iso


def get_period_days(record: Dict[str, Any]) -> int:
    """Dönem başlangıç/bitiş tarihleri geçerliyse gün sayısını, değilse 30 döndürür."""
    s = (record.get("start_date") or "").strip()
    e = (record.get("end_date") or "").strip()
    if s and e and is_valid_iso_date(s) and is_valid_iso_date(e):
        d1 = _dt.date.fromisoformat(s)
        d2 = _dt.date.fromisoformat(e)
        diff = (d2 - d1).days + 1
        if diff >= 1:
            return diff
    return 30


def resolve_consumption_value(record: Dict[str, Any], utility: str) -> Dict[str, Any]:
    """
    Sayaç başlangıç/bitiş okumalarından veya doğrudan girişten net tüketimi hesaplar.
    Eksik, negatif, NaN/sonsuz veya tutarsız (bitiş < başlangıç) girişlerde açık hata döndürür.
    """
    if not record:
        return {"value": None, "mode": "none", "error": "Kayıt bulunamadı."}

    if utility == "electricity":
        mode = record.get("elec_input_mode") or "direct"
        if mode == "meter":
            s = parse_finite_float(record.get("elec_start"))
            e = parse_finite_float(record.get("elec_end"))
            if s is None or e is None:
                return {"value": None, "mode": "meter", "error": "Elektrik sayaç başlangıç ve bitiş değerleri geçerli sayı olmalıdır."}
            if s < 0 or e < 0:
                return {"value": None, "mode": "meter", "error": "Elektrik sayaç değerleri negatif olamaz."}
            if e < s:
                return {"value": None, "mode": "meter", "error": "Elektrik sayaç bitiş değeri başlangıç değerinden küçük olamaz."}
            return {"value": round2(e - s), "mode": "meter", "error": None}

        d = parse_finite_float(record.get("elec_direct_kwh"))
        if d is None or d < 0:
            return {"value": None, "mode": "direct", "error": "Doğrudan elektrik tüketimi (kWh) geçerli ve 0 veya büyük olmalıdır."}
        return {"value": round2(d), "mode": "direct", "error": None}

    mode = record.get("water_input_mode") or "direct"
    if mode == "meter":
        s = parse_finite_float(record.get("water_start"))
        e = parse_finite_float(record.get("water_end"))
        if s is None or e is None:
            return {"value": None, "mode": "meter", "error": "Su sayaç başlangıç ve bitiş değerleri geçerli sayı olmalıdır."}
        if s < 0 or e < 0:
            return {"value": None, "mode": "meter", "error": "Su sayaç değerleri negatif olamaz."}
        if e < s:
            return {"value": None, "mode": "meter", "error": "Su sayaç bitiş değeri başlangıç değerinden küçük olamaz."}
        return {"value": round2(e - s), "mode": "meter", "error": None}

    d = parse_finite_float(record.get("water_direct_m3"))
    if d is None or d < 0:
        return {"value": None, "mode": "direct", "error": "Doğrudan su tüketimi (m³) geçerli ve 0 veya büyük olmalıdır."}
    return {"value": round2(d), "mode": "direct", "error": None}


def validate_tariff_payload(tariff: Dict[str, Any]) -> Optional[str]:
    """Tarife formundan gelen verileri sunucu tarafında doğrular; hata varsa metin döndürür."""
    if not (tariff.get("name") or "").strip():
        return "Tarife adı boş bırakılamaz."
    if tariff.get("utility") not in ("electricity", "water"):
        return "Hizmet türü 'electricity' veya 'water' olmalıdır."
    if not (tariff.get("country") or "").strip():
        return "Ülke alanı boş bırakılamaz."
    if not (tariff.get("currency") or "").strip():
        return "Para birimi boş bırakılamaz."

    valid_from = (tariff.get("valid_from") or "").strip()
    valid_to = (tariff.get("valid_to") or "").strip()
    last_updated = (tariff.get("last_updated") or "").strip()
    if valid_from and not is_valid_iso_date(valid_from):
        return "Geçerlilik başlangıç tarihi geçerli bir takvim tarihi olmalıdır (YYYY-AA-GG)."
    if valid_to and not is_valid_iso_date(valid_to):
        return "Geçerlilik bitiş tarihi geçerli bir takvim tarihi olmalıdır (YYYY-AA-GG)."
    if last_updated and not is_valid_iso_date(last_updated):
        return "Son güncellenme tarihi geçerli bir takvim tarihi olmalıdır (YYYY-AA-GG)."
    if valid_from and valid_to and valid_to < valid_from:
        return "Geçerlilik bitiş tarihi başlangıç tarihinden önce olamaz."

    if not is_safe_http_url(tariff.get("source_url")):
        return "Kaynak bağlantısı yalnızca http:// veya https:// ile başlamalıdır."

    for coord_key, lo, hi, label in (("latitude", -90.0, 90.0, "Enlem"), ("longitude", -180.0, 180.0, "Boylam")):
        raw = tariff.get(coord_key)
        if raw not in (None, ""):
            num = parse_finite_float(raw)
            if num is None or num < lo or num > hi:
                return f"{label} değeri {lo} ile {hi} arasında olmalıdır."

    fixed_raw = tariff.get("fixed_fee")
    if fixed_raw not in (None, ""):
        fixed_val = parse_finite_float(fixed_raw)
        if fixed_val is None or fixed_val < 0:
            return "Sabit ücret geçerli ve negatif olmayan bir sayı olmalıdır."

    mode = tariff.get("pricing_mode", "flat")
    if mode == "flat":
        p = parse_finite_float(tariff.get("flat_unit_price"))
        if p is None or p < 0:
            return "Tek zamanlı birim fiyat geçerli ve negatif olmayan bir sayı olmalıdır."
    elif mode == "tiered":
        tiers = tariff.get("tiers") or []
        if not tiers:
            return "Kademeli tarifede en az bir kademe tanımlanmalıdır."
        prev_upper = 0.0
        has_unlimited = False
        for idx, t in enumerate(tiers):
            p = parse_finite_float(t.get("unit_price"))
            if p is None or p < 0:
                return f"{idx + 1}. kademe birim fiyatı geçerli ve negatif olmayan bir sayı olmalıdır."
            up_raw = t.get("up_to")
            if up_raw in (None, ""):
                if has_unlimited:
                    return "Yalnızca son kademe sınırsız (boş üst sınır) olabilir."
                has_unlimited = True
            else:
                if has_unlimited:
                    return "Sınırsız kademeden sonra yeni bir kademe tanımlanamaz."
                up_val = parse_finite_float(up_raw)
                if up_val is None or up_val <= prev_upper:
                    return f"{idx + 1}. kademe üst sınırı önceki sınırdan ({prev_upper}) büyük olmalıdır."
                prev_upper = up_val
    elif mode == "tou":
        slots = tariff.get("time_slots") or []
        if not slots:
            return "Çok zamanlı tarifede en az bir zaman dilimi tanımlanmalıdır."
        total_share = 0.0
        for idx, s in enumerate(slots):
            p = parse_finite_float(s.get("unit_price"))
            sh = parse_finite_float(s.get("share_percent"))
            if p is None or p < 0:
                return f"{idx + 1}. zaman diliminin birim fiyatı geçersiz."
            if sh is None or sh < 0 or sh > 100:
                return f"{idx + 1}. zaman diliminin kullanım yüzdesi 0–100 arasında olmalıdır."
            total_share += sh
        if abs(total_share - 100.0) > 0.5:
            return f"Çok zamanlı tarife yüzdelerinin toplamı %100 olmalıdır (şu an %{round2(total_share)})."
    else:
        return "Geçersiz fiyatlandırma modu."

    for idx, ex in enumerate(tariff.get("extra_fees") or []):
        v = parse_finite_float(ex.get("value"))
        if v is None or v < 0:
            return f"{idx + 1}. ek ücret/vergi kalemi için geçerli ve negatif olmayan bir değer girin."
        if ex.get("type") not in ("fixed", "percent_energy", "percent_subtotal"):
            return f"{idx + 1}. ek ücret türü geçersiz."

    return None


def calculate_tiered_energy_cost(consumption: float, tiers: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Kademeli tarifede her tüketim dilimini kendi dilim birim fiyatıyla ayrı ayrı hesaplar."""
    if not tiers:
        return {"energy_cost": 0.0, "tier_details": [], "error": "Tarifede hiç tüketim kademesi veya birim fiyat tanımlı değil."}

    # Sınır doğrulaması için önce parse et
    parsed_tiers: List[Tuple[float, Dict[str, Any]]] = []
    for idx, t in enumerate(tiers):
        up_raw = t.get("up_to")
        if up_raw in (None, ""):
            parsed_tiers.append((float("inf"), t))
        else:
            up_val = parse_finite_float(up_raw)
            if up_val is None or up_val <= 0:
                return {"energy_cost": 0.0, "tier_details": [], "error": f"{idx + 1}. kademe üst sınırı geçersiz."}
            parsed_tiers.append((up_val, t))

    parsed_tiers.sort(key=lambda item: item[0])

    remaining = max(0.0, float(consumption))
    prev_limit = 0.0
    energy_cost = 0.0
    tier_details: List[Dict[str, Any]] = []
    active_tier_index = 0

    for idx, (upper, t) in enumerate(parsed_tiers):
        price = parse_finite_float(t.get("unit_price"))
        if price is None or price < 0:
            return {"energy_cost": 0.0, "tier_details": [], "error": f"{idx + 1}. kademe birim fiyatı eksik veya geçersiz."}

        has_limit = upper != float("inf")
        if has_limit and upper <= prev_limit:
            return {"energy_cost": 0.0, "tier_details": [], "error": f"{idx + 1}. kademe üst sınırı önceki kademeden büyük olmalıdır."}

        capacity = remaining if not has_limit else max(0.0, upper - prev_limit)
        used_in_tier = min(remaining, capacity)
        cost_in_tier = used_in_tier * price

        if used_in_tier > 0 or (idx == 0 and consumption == 0):
            active_tier_index = idx + 1

        tier_details.append({
            "label": t.get("label") or (f"{int(prev_limit)}+" if not has_limit else f"{int(prev_limit)}–{int(upper)}"),
            "used": round2(used_in_tier),
            "up_to": upper if has_limit else None,
            "unit_price": price,
            "cost": round2(cost_in_tier),
        })

        energy_cost += cost_in_tier
        remaining -= used_in_tier
        prev_limit = upper
        if remaining <= 0:
            break

    if remaining > 0.0001:
        return {
            "energy_cost": 0.0,
            "tier_details": tier_details,
            "active_tier": active_tier_index,
            "error": f"Tüketimin {round2(remaining)} birimlik kısmı için üst kademe (sınırsız) tanımlanmamış.",
        }

    return {
        "energy_cost": round2(energy_cost),
        "tier_details": tier_details,
        "active_tier": active_tier_index,
        "error": None,
    }


def calculate_time_of_use_cost(consumption: float, time_slots: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Çok zamanlı (Gündüz/Puant/Gece vb.) tarifede tüketimi yüzdelik paylara bölerek hesaplar."""
    if not time_slots:
        return {"energy_cost": 0.0, "slot_details": [], "error": "Çok zamanlı tarife dilimleri tanımlı değil."}

    total_share = 0.0
    energy_cost = 0.0
    slot_details: List[Dict[str, Any]] = []

    for slot in time_slots:
        price = parse_finite_float(slot.get("unit_price"))
        share = parse_finite_float(slot.get("share_percent"))
        name = slot.get("name") or "Zaman dilimi"
        if price is None or price < 0:
            return {"energy_cost": 0.0, "slot_details": [], "error": f'"{name}" için birim fiyat eksik veya geçersiz.'}
        if share is None or share < 0:
            return {"energy_cost": 0.0, "slot_details": [], "error": f'"{name}" için kullanım yüzdesi (%) eksik veya geçersiz.'}

        total_share += share
        used = consumption * (share / 100.0)
        cost = used * price
        energy_cost += cost
        slot_details.append({
            "label": f"{name} (%{round1(share)})",
            "used": round2(used),
            "unit_price": price,
            "cost": round2(cost),
        })

    if abs(total_share - 100.0) > 0.5:
        return {
            "energy_cost": 0.0,
            "slot_details": slot_details,
            "error": f"Çok zamanlı tarife kullanım yüzdelerinin toplamı %100 olmalıdır (şu an %{round2(total_share)}).",
        }

    return {"energy_cost": round2(energy_cost), "slot_details": slot_details, "error": None}


def calculate_bill_estimate(
    consumption: Optional[float],
    tariff: Optional[Dict[str, Any]],
    ref_date: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Verilen tüketim ve tarife bilgileriyle açıklanabilir fatura tahmini üretir.
    Sabit ücret tüketimle çarpılmaz; ek ücret/vergiler kullanıcı tanımlamadıkça varsayılmaz.
    """
    cons = parse_finite_float(consumption)
    if cons is None or cons < 0:
        return {
            "status": "missing_consumption",
            "error": "Geçerli tüketim miktarı girilmediği için fatura tahmini hesaplanamıyor.",
            "total": None,
            "effective_unit_price": None,
            "currency": tariff.get("currency") if tariff else None,
            "is_expired": is_tariff_expired(tariff, ref_date) if tariff else False,
            "included_items": [],
            "missing_fields": [],
            "uncertainty_notes": [],
            "breakdown": None,
        }
    if not tariff:
        return {
            "status": "missing_tariff",
            "error": "Bu hizmet için aktif tarife seçilmemiş. Fiyat & Tarifeler sekmesinden bir tarife ekleyip etkinleştirin.",
            "total": None,
            "effective_unit_price": None,
            "currency": None,
            "is_expired": False,
            "included_items": [],
            "missing_fields": ["Aktif tarife"],
            "uncertainty_notes": [],
            "breakdown": None,
        }

    missing_fields: List[str] = []
    if not (tariff.get("currency") or "").strip():
        missing_fields.append("Para birimi")
    if not (tariff.get("source_url") or "").strip():
        missing_fields.append("Kaynak bağlantısı")
    if not (tariff.get("valid_from") or "").strip() or not (tariff.get("valid_to") or "").strip():
        missing_fields.append("Geçerlilik tarih aralığı")

    mode = tariff.get("pricing_mode", "flat")
    active_tier = None
    if mode == "tou":
        energy_res = calculate_time_of_use_cost(cons, tariff.get("time_slots") or [])
        details_key = "slot_details"
        mode_label = "Çok zamanlı birim fiyat"
    elif mode == "tiered":
        energy_res = calculate_tiered_energy_cost(cons, tariff.get("tiers") or [])
        details_key = "tier_details"
        active_tier = energy_res.get("active_tier")
        mode_label = "Kademeli birim fiyat"
    else:
        unit_price = parse_finite_float(tariff.get("flat_unit_price"))
        if unit_price is None or unit_price < 0:
            energy_res = {"energy_cost": 0.0, "tier_details": [], "error": "Tek zamanlı birim fiyat girilmemiş veya geçersiz."}
        else:
            energy_res = {
                "energy_cost": round2(cons * unit_price),
                "tier_details": [
                    {
                        "label": "Tek Zamanlı Birim Fiyat",
                        "used": round2(cons),
                        "unit_price": unit_price,
                        "cost": round2(cons * unit_price),
                    }
                ],
                "error": None,
            }
        details_key = "tier_details"
        mode_label = "Tek zamanlı birim fiyat"

    if energy_res.get("error"):
        return {
            "status": "incomplete_tariff",
            "error": energy_res["error"],
            "missing_fields": missing_fields,
            "currency": tariff.get("currency") or "TRY",
            "is_expired": is_tariff_expired(tariff, ref_date),
            "included_items": [],
            "uncertainty_notes": [],
            "total": None,
            "effective_unit_price": None,
            "breakdown": None,
        }

    fixed_raw = tariff.get("fixed_fee")
    if fixed_raw in (None, ""):
        fixed_fee = 0.0
    else:
        fixed_parsed = parse_finite_float(fixed_raw)
        if fixed_parsed is None or fixed_parsed < 0:
            return {
                "status": "incomplete_tariff",
                "error": "Sabit ücret alanı geçersiz.",
                "missing_fields": missing_fields,
                "currency": tariff.get("currency") or "TRY",
                "is_expired": is_tariff_expired(tariff, ref_date),
                "included_items": [],
                "uncertainty_notes": [],
                "total": None,
                "effective_unit_price": None,
                "breakdown": None,
            }
        fixed_fee = fixed_parsed

    energy_cost = energy_res["energy_cost"]
    subtotal_before_extras = round2(energy_cost + fixed_fee)

    extra_items: List[Dict[str, Any]] = []
    extra_total = 0.0
    for ex in tariff.get("extra_fees") or []:
        val = parse_finite_float(ex.get("value"))
        if val is None or val < 0:
            continue
        ex_type = ex.get("type", "fixed")
        if ex_type == "percent_energy":
            amount = energy_cost * (val / 100.0)
            basis_text = f"Tüketim bedelinin %{round2(val)}'i"
        elif ex_type == "percent_subtotal":
            amount = subtotal_before_extras * (val / 100.0)
            basis_text = f"(Tüketim + Sabit Ücret) toplamının %{round2(val)}'i"
        else:
            amount = val
            basis_text = "Sabit ek tutar"
        amount = round2(amount)
        extra_total += amount
        extra_items.append({"name": ex.get("name") or "Ek Kalem", "type": ex_type, "value": val, "basis_text": basis_text, "amount": amount})

    extra_total = round2(extra_total)
    total = round2(subtotal_before_extras + extra_total)
    effective_unit = round3(total / cons) if cons > 0 else None
    energy_effective_unit = round3(energy_cost / cons) if cons > 0 else None

    included_items = [mode_label]
    if fixed_fee > 0:
        included_items.append("Sabit ücret")
    if extra_items:
        included_items.append(f"{len(extra_items)} ek ücret/vergi")
    else:
        included_items.append("Ek vergi/ücret tanımlı değil")

    expired = is_tariff_expired(tariff, ref_date)
    uncertainty_notes: List[str] = []
    if tariff.get("is_demo"):
        uncertainty_notes.append("Bu tutar örnek (demo) tarife değerleriyle hesaplanmıştır; gerçek resmî tarife değildir.")
    if expired:
        uncertainty_notes.append(f"Seçili tarifenin geçerlilik süresi ({tariff.get('valid_to')}) dolmuş görünüyor; güncel fiyatla kontrol edin.")
    if not extra_items:
        uncertainty_notes.append("Vergi veya ek ücret kalemi tanımlanmamış; tahmin yalnızca birim fiyat ve varsa sabit ücreti kapsar.")
    if not (tariff.get("source_url") or "").strip():
        uncertainty_notes.append("Tarife için resmî kaynak bağlantısı henüz eklenmemiş.")
    if not (tariff.get("valid_from") or "").strip() or not (tariff.get("valid_to") or "").strip():
        uncertainty_notes.append("Tarife geçerlilik tarih aralığı eksik.")

    return {
        "status": "ok",
        "error": None,
        "missing_fields": missing_fields,
        "currency": (tariff.get("currency") or "TRY").upper(),
        "total": total,
        "effective_unit_price": effective_unit,
        "energy_effective_unit_price": energy_effective_unit,
        "active_tier": active_tier,
        "is_expired": expired,
        "included_items": included_items,
        "tariff_name": tariff.get("name"),
        "breakdown": {
            "consumption": round2(cons),
            "pricing_mode": mode,
            "details": energy_res[details_key],
            "energy_cost": energy_cost,
            "fixed_fee": round2(fixed_fee),
            "subtotal_before_extras": subtotal_before_extras,
            "extra_items": extra_items,
            "extra_total": extra_total,
        },
        "uncertainty_notes": uncertainty_notes,
    }


def _build_delta(curr: Optional[float], prev: Optional[float]) -> Dict[str, Any]:
    if curr is None or prev is None:
        return {"available": False, "diff": None, "percent": None}
    diff = round2(curr - prev)
    pct = round1((diff / prev) * 100.0) if prev > 0 else None
    return {"available": True, "diff": diff, "percent": pct}


def calculate_period_comparisons(enriched_records: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """
    Her ay için önceki kayıtlı dönem (MoM) ve geçen yılın aynı ayı (YoY) farklarını hesaplar.
    Gerçekleşen fatura farkı ile seçili aktif tarifeye dayalı tahmini fatura farkını açıkça ayırır.
    """
    by_month = {r["month_key"]: r for r in enriched_records}
    sorted_asc = sorted(enriched_records, key=lambda r: r["month_key"])
    comparisons: Dict[str, Dict[str, Any]] = {}

    for idx, rec in enumerate(sorted_asc):
        mk = rec["month_key"]
        year, month = int(mk[:4]), int(mk[5:7])
        prev_rec = sorted_asc[idx - 1] if idx > 0 else None

        expected_prev_year = year - 1 if month == 1 else year
        expected_prev_month = 12 if month == 1 else month - 1
        expected_prev_mk = f"{expected_prev_year:04d}-{expected_prev_month:02d}"
        is_exact_prev_month = bool(prev_rec and prev_rec["month_key"] == expected_prev_mk)

        yoy_mk = f"{year - 1:04d}-{month:02d}"
        yoy_rec = by_month.get(yoy_mk)

        def compare_pair(target: Optional[Dict[str, Any]], label_key: str) -> Dict[str, Any]:
            if not target:
                return {"available": False, "reference_month": None}
            e_actual_curr = parse_finite_float(rec.get("actual_elec_bill"))
            e_actual_prev = parse_finite_float(target.get("actual_elec_bill"))
            w_actual_curr = parse_finite_float(rec.get("actual_water_bill"))
            w_actual_prev = parse_finite_float(target.get("actual_water_bill"))

            e_est_curr = rec["elec_estimate"]["total"] if rec["elec_estimate"]["status"] == "ok" else None
            e_est_prev = target["elec_estimate"]["total"] if target["elec_estimate"]["status"] == "ok" else None
            w_est_curr = rec["water_estimate"]["total"] if rec["water_estimate"]["status"] == "ok" else None
            w_est_prev = target["water_estimate"]["total"] if target["water_estimate"]["status"] == "ok" else None

            return {
                "available": True,
                "reference_month": target["month_key"],
                "is_exact_consecutive": is_exact_prev_month if label_key == "mom" else True,
                "elec_consumption": _build_delta(rec.get("elec_kwh"), target.get("elec_kwh")),
                "water_consumption": _build_delta(rec.get("water_m3"), target.get("water_m3")),
                "elec_actual_bill": _build_delta(e_actual_curr, e_actual_prev),
                "water_actual_bill": _build_delta(w_actual_curr, w_actual_prev),
                "elec_estimated_bill": _build_delta(e_est_curr, e_est_prev),
                "water_estimated_bill": _build_delta(w_est_curr, w_est_prev),
            }

        comparisons[mk] = {
            "mom": compare_pair(prev_rec, "mom"),
            "yoy": compare_pair(yoy_rec, "yoy"),
        }
    return comparisons


def build_physics_insights(elec_kwh: Optional[float], water_m3: Optional[float], period_days: int = 30) -> Dict[str, Any]:
    """
    Fiziksel birim dönüşümleri ve herkesin kolayca kavrayabileceği günlük hayat karşılıkları üretir.
    - 1 kWh = 3.6 MJ (3.6 × 10⁶ Joule)
    - P_ortalama (W) = (kWh × 1000) / (gün × 24 saat)
    - 1 m³ su = 1000 Litre ≈ 1000 kg (yaklaşık 1 ton)
    """
    days = max(1, int(period_days or 30))
    elec_info: Dict[str, Any] = {"available": False}
    if elec_kwh is not None and elec_kwh >= 0:
        megajoules = round2(elec_kwh * 3.6)
        avg_watts = round1((elec_kwh * 1000.0) / (days * 24.0))
        daily_kwh = round2(elec_kwh / days)
        led_10w_hours = int(round((elec_kwh * 1000.0) / 10.0))
        elec_info = {
            "available": True,
            "megajoules": megajoules,
            "avg_power_watts": avg_watts,
            "daily_kwh": daily_kwh,
            "led_10w_hours": led_10w_hours,
            "period_days": days,
        }

    water_info: Dict[str, Any] = {"available": False}
    if water_m3 is not None and water_m3 >= 0:
        liters = round1(water_m3 * 1000.0)
        daily_liters = round1(liters / days)
        carboys_19l = round1(liters / 19.0)
        showers_50l = round1(liters / 50.0)
        water_info = {
            "available": True,
            "liters": liters,
            "mass_kg": liters,
            "daily_liters": daily_liters,
            "carboys_19l": carboys_19l,
            "showers_50l": showers_50l,
            "period_days": days,
        }
    return {"electricity": elec_info, "water": water_info}


def calculate_appliance_electricity(power_watts: float, hours_per_day: float, days_per_month: float) -> float:
    """Elektrik cihaz tahmini: (Güç [W] / 1000) × saat/gün × gün/ay = kWh/ay."""
    p = parse_finite_float(power_watts)
    h = parse_finite_float(hours_per_day)
    d = parse_finite_float(days_per_month)
    if p is None or h is None or d is None or p < 0 or h < 0 or d < 0:
        return 0.0
    return round2((p / 1000.0) * h * d)


def calculate_appliance_water(liters_per_use: float, uses_count: float, frequency: str) -> Dict[str, float]:
    """Su cihaz tahmini: Litre × aylık kullanım sayısı → m³ (1 m³ = 1000 L)."""
    lpu = parse_finite_float(liters_per_use)
    cnt = parse_finite_float(uses_count)
    if lpu is None or cnt is None or lpu < 0 or cnt < 0:
        return {"liters": 0.0, "m3": 0.0}
    monthly_uses = cnt * 30.0 if frequency == "daily" else cnt
    liters = round2(lpu * monthly_uses)
    return {"liters": liters, "m3": round3(liters / 1000.0)}


def compare_appliances_with_meter(meter_value: Optional[float], appliance_sum: float) -> Dict[str, Any]:
    """Sayaç tüketimi ile teorik cihaz toplamı arasındaki farkı zorla eşitlemeden raporlar."""
    if meter_value is None:
        return {"has_meter": False, "diff": None, "diff_percent": None, "status": "no_meter"}
    diff = round2(meter_value - appliance_sum)
    diff_pct = round1((diff / meter_value) * 100.0) if meter_value > 0 else None
    if abs(diff) < 0.05:
        status = "matched"
    elif diff > 0:
        status = "untracked"
    else:
        status = "overestimated"
    return {"has_meter": True, "diff": diff, "diff_percent": diff_pct, "status": status}


def _estimate_unit_rate_for_appliances(tariff: Optional[Dict[str, Any]], ref_consumption: Optional[float]) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    """
    Cihaz başına maliyet tahmini için sabit ücret hariç ortalama birim enerji/su fiyatını belirler.
    Sabit ücreti her cihaza tekrar eklememek için yalnızca tüketim bedeli + tüketim yüzdeli ek ücretleri kullanır.
    """
    if not tariff:
        return None, None, "Aktif tarife seçili olmadığı için cihaz maliyeti hesaplanamıyor."
    probe_amount = ref_consumption if (ref_consumption is not None and ref_consumption > 0) else 100.0
    est = calculate_bill_estimate(probe_amount, tariff)
    if est["status"] != "ok" or not est["breakdown"]:
        return None, tariff.get("currency"), est.get("error") or "Tarife eksik olduğu için maliyet hesaplanamıyor."

    # Sabit ücret hariç değişken birim maliyet: tüketim bedeli + yüzde tabanlı ekler / tüketim
    energy_cost = est["breakdown"]["energy_cost"]
    variable_extras = 0.0
    for ex in tariff.get("extra_fees") or []:
        val = parse_finite_float(ex.get("value"))
        if val is None or val < 0:
            continue
        if ex.get("type") in ("percent_energy", "percent_subtotal"):
            variable_extras += energy_cost * (val / 100.0)
    unit_rate = (energy_cost + variable_extras) / probe_amount
    return round3(unit_rate), est["currency"], None


def analyze_appliances(
    appliances: List[Dict[str, Any]],
    utility: str,
    meter_value: Optional[float],
    tariff: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    """Tek bir hizmet türü (elektrik veya su) için tüm cihazların teorik tüketim, maliyet ve sayaç fark analizini yapar."""
    unit_rate, currency, rate_error = _estimate_unit_rate_for_appliances(tariff, meter_value)
    items: List[Dict[str, Any]] = []
    total_consumption = 0.0
    total_liters = 0.0
    always_on_total = 0.0
    active_total = 0.0

    for a in appliances:
        if a.get("utility") != utility:
            continue
        if utility == "electricity":
            kwh = calculate_appliance_electricity(a.get("power_watts", 0), a.get("hours_per_day", 0), a.get("days_per_month", 0))
            consumption = kwh
            liters = None
            formula = f"({a.get('power_watts', 0)} W ÷ 1000) × {a.get('hours_per_day', 0)} sa × {a.get('days_per_month', 0)} gün"
        else:
            w = calculate_appliance_water(a.get("liters_per_use", 0), a.get("uses_count", 0), a.get("frequency", "monthly"))
            consumption = w["m3"]
            liters = w["liters"]
            total_liters += w["liters"]
            freq_txt = "günlük (×30)" if a.get("frequency") == "daily" else "aylık"
            formula = f"{a.get('liters_per_use', 0)} L × {a.get('uses_count', 0)} ({freq_txt}) ÷ 1000"

        is_always = bool(a.get("is_always_on"))
        if is_always:
            always_on_total += consumption
        else:
            active_total += consumption
        total_consumption += consumption

        est_cost = round2(consumption * unit_rate) if unit_rate is not None else None
        items.append({
            **a,
            "monthly_consumption": round3(consumption) if utility == "water" else round2(consumption),
            "monthly_liters": liters,
            "estimated_cost": est_cost,
            "currency": currency,
            "formula_text": formula,
        })

    items.sort(key=lambda x: x["monthly_consumption"], reverse=True)
    total_consumption = round3(total_consumption) if utility == "water" else round2(total_consumption)
    total_cost = round2(total_consumption * unit_rate) if unit_rate is not None else None
    meter_comparison = compare_appliances_with_meter(meter_value, total_consumption)

    return {
        "utility": utility,
        "items": items,
        "total_consumption": total_consumption,
        "total_liters": round1(total_liters) if utility == "water" else None,
        "always_on_total": round2(always_on_total),
        "active_total": round2(active_total),
        "unit_rate_used": unit_rate,
        "currency": currency,
        "rate_error": rate_error,
        "total_estimated_cost": total_cost,
        "meter_value": meter_value,
        "meter_comparison": meter_comparison,
    }


def evaluate_goal(actual_value: Optional[float], target_value: Optional[float]) -> Dict[str, Any]:
    """Aylık tüketim hedefi (Goal) değerlendirmesi."""
    act = parse_finite_float(actual_value)
    tgt = parse_finite_float(target_value)
    if act is None or tgt is None or tgt <= 0:
        return {"has_goal": False, "percent": None, "exceeded": False, "remaining": None, "target": None}
    pct = round1((act / tgt) * 100.0)
    remaining = round2(tgt - act)
    return {
        "has_goal": True,
        "target": round2(tgt),
        "percent": pct,
        "exceeded": act > tgt,
        "remaining": remaining,
    }


def build_sankey_breakdown(meter_total: Optional[float], appliances: List[Dict[str, Any]], utility: str) -> Dict[str, Any]:
    """
    Kaynak -> sürekli açık (Always-On) + aktif cihazlar + ölçülemeyen/diğer pay dağılımını hesaplar.
    Cihaz toplamı sayacı aşarsa zorla eşitlemez; aşım miktarını ayrı bildirir.
    """
    nodes = []
    always_on_sum = 0.0
    active_sum = 0.0
    for a in appliances:
        if a.get("utility") != utility:
            continue
        if utility == "electricity":
            val = calculate_appliance_electricity(a.get("power_watts", 0), a.get("hours_per_day", 0), a.get("days_per_month", 0))
        else:
            val = calculate_appliance_water(a.get("liters_per_use", 0), a.get("uses_count", 0), a.get("frequency", "monthly"))["m3"]
        is_always = bool(a.get("is_always_on"))
        if is_always:
            always_on_sum += val
        else:
            active_sum += val
        nodes.append({"name": a.get("name", "Cihaz"), "value": val, "is_always_on": is_always})

    appliance_total = round3(always_on_sum + active_sum) if utility == "water" else round2(always_on_sum + active_sum)
    untracked = round2(max(0.0, (meter_total or 0.0) - appliance_total)) if meter_total is not None else 0.0
    overestimated = round2(max(0.0, appliance_total - (meter_total or 0.0))) if meter_total is not None else 0.0
    denom = max(meter_total or 0.0, appliance_total, 0.0001)

    return {
        "meter_total": meter_total,
        "appliance_total": appliance_total,
        "always_on_total": round2(always_on_sum),
        "active_total": round2(active_sum),
        "untracked_other": untracked,
        "overestimated_diff": overestimated,
        "always_on_pct": round1((always_on_sum / denom) * 100.0) if denom > 0 else 0.0,
        "active_pct": round1((active_sum / denom) * 100.0) if denom > 0 else 0.0,
        "untracked_pct": round1((untracked / denom) * 100.0) if denom > 0 else 0.0,
        "nodes": sorted(nodes, key=lambda x: x["value"], reverse=True),
    }


def run_scenario_analysis(base_consumption: Optional[float], percent_change: float, tariff: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Yüzde değişime göre yeni tüketimi, yeni tahmini faturayı, aylık/yıllık farkı
    ve kademeli tarifede kademe geçişini (varsa) hesaplar.
    """
    base = parse_finite_float(base_consumption)
    pct = parse_finite_float(percent_change)
    if base is None:
        return {
            "status": "missing_consumption",
            "error": "Baz tüketim verisi eksik olduğu için senaryo hesaplanamıyor.",
            "base_consumption": None,
            "new_consumption": None,
            "base_estimate": None,
            "new_estimate": None,
            "monthly_savings": None,
            "annual_savings": None,
            "tier_change_note": None,
        }
    if pct is None:
        pct = 0.0
    new_consumption = round2(max(0.0, base * (1.0 + pct / 100.0)))
    base_est = calculate_bill_estimate(base, tariff)
    new_est = calculate_bill_estimate(new_consumption, tariff)

    ok = base_est["status"] == "ok" and new_est["status"] == "ok"
    monthly_savings = round2(base_est["total"] - new_est["total"]) if ok else None
    annual_savings = round2(monthly_savings * 12.0) if monthly_savings is not None else None

    tier_note = None
    if ok and tariff and tariff.get("pricing_mode") == "tiered":
        t_old = base_est.get("active_tier")
        t_new = new_est.get("active_tier")
        if t_old and t_new and t_new < t_old:
            tier_note = f"Harika! Bu tasarrufla {t_old}. kademeden daha ucuz olan {t_new}. kademeye düşüyorsun."
        elif t_old and t_new and t_new > t_old:
            tier_note = f"Dikkat: Bu artışla {t_old}. kademeden daha pahalı olan {t_new}. kademeye geçiyorsun."

    return {
        "status": "ok" if ok else "incomplete",
        "error": None if ok else (new_est.get("error") or base_est.get("error") or "Tarife bilgisi eksik olduğu için senaryo tutarı hesaplanamadı."),
        "percent_change": round1(pct),
        "base_consumption": round2(base),
        "new_consumption": new_consumption,
        "consumption_diff": round2(new_consumption - base),
        "base_estimate": base_est,
        "new_estimate": new_est,
        "monthly_savings": monthly_savings,
        "annual_savings": annual_savings,
        "tier_change_note": tier_note,
    }
