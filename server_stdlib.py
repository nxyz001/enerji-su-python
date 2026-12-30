"""
Yerleşik Python (Stdlib WSGI) Sunucu Katmanı
--------------------------------------------
FastAPI/Uvicorn kurulu olmayan bilgisayarlarda (ör. okul veya sınav bilgisayarı)
hiçbir harici paket gerektirmeden aynı REST API ve arayüzü çalıştırır.
Tüm iş mantığı doğrudan `calculations.py` ve `database.py` üzerinden yürütülür.
"""

from __future__ import annotations

import csv
import datetime as _dt
import hashlib
import hmac
import io
import json
import mimetypes
import os
import re
import secrets
import time
import sqlite3
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, unquote
from wsgiref.simple_server import make_server

import calculations as calc
import database as db

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

DEFAULT_NOTIFICATIONS = {
    "email_updates": True,
    "sms_alerts": True,
    "bill_reminders": True,
    "farm_harvest": True,
}


def _normalize_email(raw: Any) -> str:
    return str(raw or "").strip().lower()


def _normalize_phone(raw: Any) -> str:
    return re.sub(r"[^\d+]", "", str(raw or "").strip())


def _hash_secret(secret: str, salt: str) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), salt.encode("utf-8"), 60_000)
    return dk.hex()


PASSWORD_MIN_LEN = 8


def _validate_secret(auth_type: str, secret: str) -> str:
    s = str(secret or "").strip()
    if auth_type == "password":
        if len(s) < PASSWORD_MIN_LEN:
            raise ValueError(f"Şifre en az {PASSWORD_MIN_LEN} karakter olmalıdır.")
        if len(s) > 128:
            raise ValueError("Şifre en fazla 128 karakter olabilir.")
        if not re.search(r"[A-Za-zÇĞİÖŞÜçğıöşü]", s) or not re.search(r"\d", s):
            raise ValueError("Şifre en az bir harf ve bir rakam içermelidir.")
        return s
    if auth_type == "pin":
        if not re.fullmatch(r"\d{4}", s):
            raise ValueError("PIN şifresi tam 4 rakamdan oluşmalıdır (örn. 2580).")
        return s
    if auth_type == "pattern":
        parts = [p for p in s.split("-") if p != ""]
        if len(parts) < 4 or len(parts) > 9:
            raise ValueError("Desen kilidi için en az 4 yuvarlak noktayı birleştirmelisiniz.")
        nums = []
        for p in parts:
            if not p.isdigit() or not (0 <= int(p) <= 8):
                raise ValueError("Geçersiz desen noktası seçildi.")
            nums.append(int(p))
        if len(set(nums)) != len(nums):
            raise ValueError("Desen kilidinde her nokta bir kez birleştirilmelidir.")
        return "-".join(str(n) for n in nums)
    raise ValueError("Geçersiz şifre türü.")


# Basit kaba-kuvvet koruması: aynı hesaba 5 hatalı denemeden sonra 5 dakika bekleme
_LOGIN_FAILS: Dict[str, list] = {}
LOGIN_MAX_FAILS = 5
LOGIN_LOCK_SEC = 300


def _login_locked_for(key: str) -> int:
    now_ts = time.time()
    fails = [t for t in _LOGIN_FAILS.get(key, []) if now_ts - t < LOGIN_LOCK_SEC]
    _LOGIN_FAILS[key] = fails
    if len(fails) >= LOGIN_MAX_FAILS:
        return int(LOGIN_LOCK_SEC - (now_ts - fails[0])) + 1
    return 0


def _user_row_to_public(row: Any) -> Dict[str, Any]:
    fn = (row["first_name"] or "").strip()
    ln = (row["last_name"] or "").strip()
    email = row["email"] or ""
    phone = row["phone"] or ""
    disp = f"{fn} {ln}".strip() or (email.split("@")[0] if "@" in email else phone) or "Ev Kullanıcısı"
    try:
        notifs = json.loads(row["notifications_json"] or "{}")
    except Exception:
        notifs = {}
    merged_notifs = {**DEFAULT_NOTIFICATIONS, **{k: bool(v) for k, v in notifs.items() if k in DEFAULT_NOTIFICATIONS}}
    return {
        "id": row["id"],
        "first_name": fn,
        "last_name": ln,
        "display_name": disp,
        "email": email,
        "phone": phone,
        "auth_type": row["auth_type"],
        "notifications": merged_notifs,
        "created_at": row["created_at"],
    }


def resolve_session_user(session_token: Optional[str] = None) -> Optional[Dict[str, Any]]:
    if db.is_guest_context():
        return None
    tok = (session_token or "").strip()
    with db.get_disk_conn() as conn:
        uid = ""
        if tok:
            srow = conn.execute("SELECT user_id FROM user_sessions WHERE token = ?", (tok,)).fetchone()
            if srow:
                uid = srow["user_id"]
        if not uid and not db.is_public():
            arow = conn.execute("SELECT value FROM settings WHERE key = 'active_user_id'").fetchone()
            if arow and arow["value"]:
                uid = arow["value"]
        if not uid:
            return None
        urow = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not urow:
            return None
        return _user_row_to_public(urow)


def build_state_payload(month_key: Optional[str] = None, session_token: Optional[str] = None) -> Dict[str, Any]:
    state = db.load_full_state()
    elec_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_elec_tariff_id"]), None)
    water_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_water_tariff_id"]), None)

    enriched_records = []
    for rec in state["records"]:
        e_res = calc.resolve_consumption_value(rec, "electricity")
        w_res = calc.resolve_consumption_value(rec, "water")
        period_days = calc.get_period_days(rec)
        enriched_records.append({
            **rec,
            "period_days": period_days,
            "elec_kwh": e_res["value"],
            "elec_mode_resolved": e_res["mode"],
            "elec_error": e_res["error"],
            "elec_estimate": calc.calculate_bill_estimate(e_res["value"], elec_tariff),
            "elec_goal": calc.evaluate_goal(e_res["value"], state.get("elec_goal_kwh")),
            "water_m3": w_res["value"],
            "water_mode_resolved": w_res["mode"],
            "water_error": w_res["error"],
            "water_estimate": calc.calculate_bill_estimate(w_res["value"], water_tariff),
            "water_goal": calc.evaluate_goal(w_res["value"], state.get("water_goal_m3")),
            "physics": calc.build_physics_insights(e_res["value"], w_res["value"], period_days),
        })

    comparisons = calc.calculate_period_comparisons(enriched_records)
    for rec in enriched_records:
        rec["comparisons"] = comparisons.get(rec["month_key"], {"mom": {"available": False}, "yoy": {"available": False}})

    selected_rec = next((r for r in enriched_records if r["month_key"] == month_key), None) if month_key else None
    if selected_rec is None and enriched_records:
        selected_rec = enriched_records[0]

    sel_e = selected_rec["elec_kwh"] if selected_rec else None
    sel_w = selected_rec["water_m3"] if selected_rec else None

    has_demo_items = any(
        item.get("is_demo")
        for group in (state["records"], state["tariffs"], state["appliances"])
        for item in group
    )

    state["has_demo_items"] = has_demo_items
    state["selected_month_key"] = selected_rec["month_key"] if selected_rec else None
    state["active_elec_tariff"] = elec_tariff
    state["active_water_tariff"] = water_tariff
    state["enriched_records"] = enriched_records
    state["sankey_elec"] = calc.build_sankey_breakdown(sel_e, state["appliances"], "electricity")
    state["sankey_water"] = calc.build_sankey_breakdown(sel_w, state["appliances"], "water")
    state["appliances_elec"] = calc.analyze_appliances(state["appliances"], "electricity", sel_e, elec_tariff)
    state["appliances_water"] = calc.analyze_appliances(state["appliances"], "water", sel_w, water_tariff)
    state["is_guest_session"] = db.is_guest_context() and not db.is_anon_context()
    state["public_mode"] = db.is_public()
    state["current_user"] = resolve_session_user(session_token)
    return state


def save_goals_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    updates = {}
    for key, label in (("elec_goal_kwh", "Elektrik hedefi"), ("water_goal_m3", "Su hedefi")):
        if key in body:
            raw = body[key]
            if raw in (None, ""):
                updates[key] = ""
            else:
                val = calc.parse_finite_float(raw)
                if val is None or val <= 0:
                    raise ValueError(f"{label} sıfırdan büyük geçerli bir sayı olmalıdır.")
                updates[key] = str(calc.round2(val))
    with db.get_conn() as conn:
        for k, v in updates.items():
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (k, v))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok"}


def save_record_logic(rec: Dict[str, Any]) -> Dict[str, Any]:
    month_key = (rec.get("month_key") or "").strip()
    if not calc.is_valid_month_key(month_key):
        raise ValueError("Ay bilgisi geçerli YYYY-AA biçiminde olmalıdır (örn. 2026-11).")

    for date_field, label in (
        ("start_date", "Dönem başlangıç tarihi"),
        ("end_date", "Dönem bitiş tarihi"),
        ("elec_due_date", "Elektrik son ödeme tarihi"),
        ("water_due_date", "Su son ödeme tarihi"),
    ):
        val = (rec.get(date_field) or "").strip()
        if val and not calc.is_valid_iso_date(val):
            raise ValueError(f"{label} geçerli bir takvim tarihi olmalıdır.")
        rec[date_field] = val

    if rec.get("start_date") and rec.get("end_date") and rec["end_date"] < rec["start_date"]:
        raise ValueError("Dönem bitiş tarihi başlangıç tarihinden önce olamaz.")

    e_check = calc.resolve_consumption_value(rec, "electricity")
    w_check = calc.resolve_consumption_value(rec, "water")
    if e_check["error"] or w_check["error"]:
        raise ValueError(" • ".join([x for x in (e_check["error"], w_check["error"]) if x]))

    for bill_key, label in (("actual_elec_bill", "Gerçekleşen elektrik faturası"), ("actual_water_bill", "Gerçekleşen su faturası")):
        raw = rec.get(bill_key)
        if raw in (None, ""):
            rec[bill_key] = ""
        else:
            val = calc.parse_finite_float(raw)
            if val is None or val < 0:
                raise ValueError(f"{label} negatif olmayan geçerli bir tutar olmalıdır.")
            rec[bill_key] = calc.round2(val)

    rec["month_key"] = month_key
    existing_id = (rec.get("id") or "").strip()
    rec_id = existing_id or f"rec-{month_key}"
    rec["id"] = rec_id
    rec["is_demo"] = False

    with db.get_conn() as conn:
        row = conn.execute("SELECT id FROM records WHERE month_key = ?", (month_key,)).fetchone()
        if row and row["id"] != rec_id:
            if existing_id:
                raise ValueError(f"{month_key} dönemi için zaten başka bir kayıt mevcut.")
            rec_id = row["id"]
            rec["id"] = rec_id
        try:
            conn.execute(
                "INSERT OR REPLACE INTO records (id, month_key, payload) VALUES (?, ?, ?)",
                (rec_id, month_key, json.dumps(rec, ensure_ascii=False)),
            )
            conn.commit()
        except sqlite3.IntegrityError as exc:
            raise ValueError(f"Bu dönem kaydedilemedi: {exc}") from exc
    db.sync_active_user_snapshot()
    return {"status": "ok", "id": rec_id}


def save_tariff_logic(t: Dict[str, Any]) -> Dict[str, Any]:
    err = calc.validate_tariff_payload(t)
    if err:
        raise ValueError(err)

    tid = (t.get("id") or "").strip() or f"tariff-{t['utility'][:4]}-{uuid.uuid4().hex[:10]}"
    t["id"] = tid
    t["name"] = t["name"].strip()
    t["country"] = t["country"].strip()
    t["city"] = (t.get("city") or "").strip()
    t["region"] = (t.get("region") or t["city"] or "").strip()
    t["subscriber_type"] = (t.get("subscriber_type") or "Mesken").strip()
    t["currency"] = t["currency"].strip().upper()
    t["source_url"] = (t.get("source_url") or "").strip()
    t["last_updated"] = (t.get("last_updated") or "").strip() or _dt.date.today().isoformat()
    t["latitude"] = calc.parse_finite_float(t.get("latitude"))
    t["longitude"] = calc.parse_finite_float(t.get("longitude"))
    t["fixed_fee"] = calc.parse_finite_float(t.get("fixed_fee")) or 0.0
    t["is_demo"] = False

    if t.get("pricing_mode") == "flat":
        t["flat_unit_price"] = calc.parse_finite_float(t.get("flat_unit_price"))
        t["tiers"] = []
        t["time_slots"] = []
    elif t.get("pricing_mode") == "tiered":
        t["flat_unit_price"] = ""
        t["time_slots"] = []
        t["tiers"] = [
            {
                "label": (tier.get("label") or f"{idx + 1}. Kademe").strip(),
                "up_to": calc.parse_finite_float(tier.get("up_to")),
                "unit_price": calc.parse_finite_float(tier.get("unit_price")),
            }
            for idx, tier in enumerate(t.get("tiers") or [])
        ]
    else:
        t["flat_unit_price"] = ""
        t["tiers"] = []
        t["time_slots"] = [
            {
                "name": (sl.get("name") or f"Dilim {idx + 1}").strip(),
                "share_percent": calc.parse_finite_float(sl.get("share_percent")),
                "unit_price": calc.parse_finite_float(sl.get("unit_price")),
            }
            for idx, sl in enumerate(t.get("time_slots") or [])
        ]

    t["extra_fees"] = [
        {"name": (ex.get("name") or "Ek Ücret").strip(), "type": ex.get("type", "fixed"), "value": val}
        for ex in (t.get("extra_fees") or [])
        if (val := calc.parse_finite_float(ex.get("value"))) is not None and val >= 0
    ]

    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO tariffs (id, payload) VALUES (?, ?)", (tid, json.dumps(t, ensure_ascii=False)))
        setting_key = "active_elec_tariff_id" if t["utility"] == "electricity" else "active_water_tariff_id"
        cur_active = conn.execute("SELECT value FROM settings WHERE key = ?", (setting_key,)).fetchone()
        if not cur_active or not cur_active["value"]:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (setting_key, tid))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok", "id": tid}


def save_appliance_logic(a: Dict[str, Any]) -> Dict[str, Any]:
    name = (a.get("name") or "").strip()
    utility = a.get("utility")
    if not name:
        raise ValueError("Cihaz adı boş bırakılamaz.")
    if utility not in ("electricity", "water"):
        raise ValueError("Hizmet türü 'electricity' veya 'water' olmalıdır.")

    aid = (a.get("id") or "").strip() or f"app-{utility[:1]}-{uuid.uuid4().hex[:10]}"
    cleaned: Dict[str, Any] = {
        "id": aid,
        "utility": utility,
        "room": (a.get("room") or "Genel").strip() or "Genel",
        "name": name,
        "is_always_on": bool(a.get("is_always_on")),
        "is_demo": False,
    }
    if utility == "electricity":
        pw = calc.parse_finite_float(a.get("power_watts"))
        hr = calc.parse_finite_float(a.get("hours_per_day"))
        dy = calc.parse_finite_float(a.get("days_per_month"))
        if pw is None or pw < 0:
            raise ValueError("Cihaz gücü (W) 0 veya büyük olmalıdır.")
        if hr is None or hr < 0 or hr > 24:
            raise ValueError("Günlük kullanım süresi 0 ile 24 saat arasında olmalıdır.")
        if dy is None or dy < 0 or dy > 31:
            raise ValueError("Aylık kullanım günü 0 ile 31 arasında olmalıdır.")
        cleaned.update(power_watts=pw, hours_per_day=hr, days_per_month=dy)
    else:
        lpu = calc.parse_finite_float(a.get("liters_per_use"))
        cnt = calc.parse_finite_float(a.get("uses_count"))
        freq = a.get("frequency", "monthly")
        if lpu is None or lpu < 0:
            raise ValueError("Kullanım başına litre 0 veya büyük olmalıdır.")
        if cnt is None or cnt < 0:
            raise ValueError("Kullanım sayısı 0 veya büyük olmalıdır.")
        if freq not in ("daily", "monthly"):
            raise ValueError("Kullanım sıklığı 'daily' veya 'monthly' olmalıdır.")
        cleaned.update(liters_per_use=lpu, uses_count=cnt, frequency=freq)

    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO appliances (id, payload) VALUES (?, ?)", (aid, json.dumps(cleaned, ensure_ascii=False)))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok", "id": aid}


def compare_regions_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    utility = body.get("utility", "electricity")
    amount = calc.parse_finite_float(body.get("amount"))
    if utility not in ("electricity", "water"):
        raise ValueError("Geçersiz hizmet türü.")
    if amount is None or amount < 0:
        raise ValueError("Karşılaştırma miktarı 0 veya büyük geçerli bir sayı olmalıdır.")

    state = db.load_full_state()
    results = []
    currencies = set()
    for t in state["tariffs"]:
        if t.get("utility") != utility:
            continue
        est = calc.calculate_bill_estimate(amount, t)
        if est.get("currency"):
            currencies.add(est["currency"])
        results.append({"tariff": t, "estimate": est})

    results.sort(key=lambda r: (r["estimate"].get("currency") or "ZZZ", r["estimate"]["total"] if r["estimate"]["total"] is not None else float("inf")))
    return {
        "utility": utility,
        "amount": amount,
        "currencies": sorted(currencies),
        "has_mixed_currencies": len(currencies) > 1,
        "results": results,
    }


def scenario_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    month_key = body.get("month_key")
    elec_pct = calc.parse_finite_float(body.get("elec_pct"))
    water_pct = calc.parse_finite_float(body.get("water_pct"))
    if elec_pct is None or water_pct is None:
        raise ValueError("Senaryo yüzdeleri geçerli sayı olmalıdır.")
    elec_pct = max(-100.0, min(500.0, elec_pct))
    water_pct = max(-100.0, min(500.0, water_pct))

    state = db.load_full_state()
    rec = next((r for r in state["records"] if r["month_key"] == month_key), state["records"][0] if state["records"] else None)
    elec_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_elec_tariff_id"]), None)
    water_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_water_tariff_id"]), None)

    e_val = calc.resolve_consumption_value(rec, "electricity")["value"] if rec else None
    w_val = calc.resolve_consumption_value(rec, "water")["value"] if rec else None
    return {
        "month_key": rec["month_key"] if rec else None,
        "electricity": calc.run_scenario_analysis(e_val, elec_pct, elec_tariff),
        "water": calc.run_scenario_analysis(w_val, water_pct, water_tariff),
    }


def earn_wallet_points_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    game = (body.get("game") or "").strip()
    if game not in ("watt_hunt", "hydro_quiz", "story_bonus", "eco_farm", "brick_breaker",
                    "leak_hunt", "grid_link", "lights_out"):
        raise ValueError("Geçersiz oyun türü.")
    pts_raw = calc.parse_finite_float(body.get("points"))
    score_raw = calc.parse_finite_float(body.get("score"))
    if pts_raw is None or pts_raw <= 0 or pts_raw > 500:
        raise ValueError("Kazanılan puan 1 ile 500 arasında olmalıdır.")
    pts = int(round(pts_raw))
    score = int(round(score_raw)) if score_raw is not None and score_raw >= 0 else pts

    st = db.load_full_state()
    wallet = st.get("wallet") or {"points": 0, "credits": [], "high_scores": {}}
    new_points = int(wallet.get("points", 0)) + pts
    new_lifetime = int(wallet.get("lifetime_earned", wallet.get("points", 0)) or 0) + pts
    high_scores = dict(wallet.get("high_scores") or {})
    if score > int(high_scores.get(game, 0)):
        high_scores[game] = score

    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_points', ?)", (str(new_points),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_lifetime_earned', ?)", (str(new_lifetime),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_highscores_json', ?)", (json.dumps(high_scores, ensure_ascii=False),))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok", "earned": pts, "wallet": {"points": new_points, "lifetime_earned": new_lifetime, "credits": wallet.get("credits", []), "purchase_history": wallet.get("purchase_history", []), "high_scores": high_scores}}


# ---------------------------------------------------------------- FATURA ÖDEME (DEMO)
BILL_EP_PER_TL = 10          # 10 EP = 1 TL indirim
BILL_EP_MAX_SHARE = 0.20     # EP indirimi faturanın en fazla %20'si olabilir


def _luhn_ok(num: str) -> bool:
    total, alt = 0, False
    for ch in reversed(num):
        d = ord(ch) - 48
        if alt:
            d *= 2
            if d > 9:
                d -= 9
        total += d
        alt = not alt
    return total % 10 == 0


def _card_brand(num: str) -> str:
    if num.startswith("4"):
        return "Visa"
    if num[:2] in ("51", "52", "53", "54", "55") or (2221 <= int(num[:4]) <= 2720):
        return "Mastercard"
    if num.startswith("9792") or num.startswith("65"):
        return "Troy"
    if num[:2] in ("34", "37"):
        return "Amex"
    return "Kart"


def bill_amount_for(month_key: str) -> Dict[str, Any]:
    """Ödenecek tutarı sunucuda hesaplar: gerçek fatura girildiyse o, yoksa tahmin."""
    st = build_state_payload(month_key)
    rec = next((r for r in st["enriched_records"] if r["month_key"] == month_key), None)
    if rec is None:
        raise ValueError("Bu döneme ait sayaç kaydı bulunamadı.")

    def part(actual_key: str, est: Dict[str, Any]):
        act = calc.parse_finite_float(rec.get(actual_key))
        if act is not None and act > 0:
            return calc.round2(act), "Gerçek fatura", (est or {}).get("currency") or "TRY"
        if est and est.get("status") == "ok":
            return calc.round2(float(est["total"])), "Tahmini fatura", est.get("currency") or "TRY"
        return 0.0, "Tarife eksik", (est or {}).get("currency") or "TRY"

    e_amt, e_src, e_cur = part("actual_elec_bill", rec.get("elec_estimate"))
    w_amt, w_src, w_cur = part("actual_water_bill", rec.get("water_estimate"))
    if e_cur != w_cur:
        raise ValueError("Elektrik ve su farklı para birimlerinde; önce tarifeleri kontrol edin.")
    return {"elec": e_amt, "elec_source": e_src, "water": w_amt, "water_source": w_src,
            "total": calc.round2(e_amt + w_amt), "currency": e_cur, "ep_balance": int((st.get("wallet") or {}).get("points", 0))}


def pay_bill_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    month_key = str(body.get("month_key") or "").strip()
    if not re.fullmatch(r"\d{4}-\d{2}", month_key):
        raise ValueError("Geçersiz fatura dönemi.")
    st = db.load_full_state()
    payments = list(st.get("bill_payments") or [])
    if any(p.get("month_key") == month_key and p.get("status") == "Ödendi" for p in payments):
        raise ValueError("Bu dönemin faturası zaten ödendi.")

    amt = bill_amount_for(month_key)
    total = amt["total"]
    if total <= 0:
        raise ValueError("Ödenecek tutar hesaplanamadı (tarife eksik olabilir).")

    # EP indirimi
    ep_req = calc.parse_finite_float(body.get("use_ep")) or 0
    ep_req = max(0, int(ep_req))
    wallet = st.get("wallet") or {}
    cur_pts = int(wallet.get("points", 0))
    max_ep = int(total * BILL_EP_MAX_SHARE * BILL_EP_PER_TL)
    if ep_req > cur_pts:
        raise ValueError(f"Yetersiz EP: {ep_req} EP istendi, bakiyen {cur_pts} EP.")
    ep_used = min(ep_req, max_ep)
    discount = calc.round2(ep_used / BILL_EP_PER_TL)
    to_pay = calc.round2(total - discount)

    # Kart bilgileri (numara, CVC, son kullanma, ad) yalnızca tarayıcıda kontrol edilir.
    # Sunucuya sadece kart türü ve son 4 hane gelir; tam numara gelirse istek reddedilir.
    card = body.get("card") or {}
    if any(k in card for k in ("number", "cvc", "cvv", "exp", "name")):
        raise ValueError("Güvenlik: kart numarası/CVC sunucuya gönderilemez. Sayfayı yenileyip tekrar deneyin.")
    last4 = str(card.get("last4") or "")
    brand = str(card.get("brand") or "Kart")
    if not re.fullmatch(r"\d{4}", last4):
        raise ValueError("Kartın son 4 hanesi okunamadı.")
    if brand not in ("Visa", "Mastercard", "Troy", "Amex", "Kart"):
        brand = "Kart"
    today = _dt.date.today()

    receipt = {
        "id": f"FTR-{today.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}",
        "month_key": month_key,
        "elec": amt["elec"], "elec_source": amt["elec_source"],
        "water": amt["water"], "water_source": amt["water_source"],
        "total": total, "ep_used": ep_used, "discount": discount, "paid": to_pay,
        "currency": amt["currency"],
        "method": f"{brand} •••• {last4}",
        "paid_at": _dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
        "status": "Ödendi",
        "demo": True,
    }
    payments.insert(0, receipt)
    new_pts = cur_pts - ep_used
    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('bill_payments_json', ?)", (json.dumps(payments[:120], ensure_ascii=False),))
        if ep_used:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_points', ?)", (str(new_pts),))
        conn.commit()
    db.sync_active_user_snapshot()
    w_out = dict(wallet)
    w_out["points"] = new_pts
    return {"status": "ok", "receipt": receipt, "bill_payments": payments[:120], "wallet": w_out}



def redeem_wallet_credit_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    plan = (body.get("plan") or "").strip()
    catalog = {
        "weekly": {"cost": 100, "days": 7, "label": "Haftalık Plus Kredisi (7 Gün)", "demo_price": "₺ 49,90"},
        "monthly": {"cost": 350, "days": 30, "label": "Aylık Pro Kredisi (30 Gün)", "demo_price": "₺ 149,90"},
    }
    if plan not in catalog:
        raise ValueError("Geçersiz kredi paketi ('weekly' veya 'monthly' seçin).")
    item = catalog[plan]
    st = db.load_full_state()
    wallet = st.get("wallet") or {"points": 0, "credits": [], "purchase_history": [], "high_scores": {}}
    cur_pts = int(wallet.get("points", 0))
    if cur_pts < item["cost"]:
        raise ValueError(f"Yetersiz Enerji Puanı: Bu kredi için {item['cost']} EP gerekli (mevcut: {cur_pts} EP).")

    new_pts = cur_pts - item["cost"]
    today = _dt.date.today()
    expires = today + _dt.timedelta(days=item["days"])
    credits = list(wallet.get("credits") or [])
    purchases = list(wallet.get("purchase_history") or [])
    tx_id = f"TX-{today.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    new_credit = {
        "id": f"cr-{uuid.uuid4().hex[:8]}",
        "tx_id": tx_id,
        "plan": plan,
        "label": item["label"],
        "cost_points": item["cost"],
        "payment_method": f"{item['cost']} EP Kredi",
        "redeemed_at": today.isoformat(),
        "expires_at": expires.isoformat(),
        "status": "Aktif",
    }
    credits.insert(0, new_credit)
    purchases.insert(0, dict(new_credit))

    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_points', ?)", (str(new_pts),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_credits_json', ?)", (json.dumps(credits[:25], ensure_ascii=False),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_purchases_json', ?)", (json.dumps(purchases[:50], ensure_ascii=False),))
        conn.commit()
    db.sync_active_user_snapshot()
    return {
        "status": "ok",
        "credit": new_credit,
        "wallet": {"points": new_pts, "lifetime_earned": wallet.get("lifetime_earned", cur_pts), "credits": credits[:25], "purchase_history": purchases[:50], "high_scores": wallet.get("high_scores", {})},
    }


def save_rooms_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    rooms = body.get("rooms")
    if not isinstance(rooms, list) or len(rooms) == 0 or len(rooms) > 20:
        raise ValueError("En az 1, en fazla 20 oda tanımlanabilir.")
    cleaned = []
    seen = set()
    for idx, r in enumerate(rooms):
        if isinstance(r, str):
            name = r.strip()[:40]
            rid = f"room-{idx + 1}-{uuid.uuid4().hex[:4]}"
            icon, tone = "home", "amber"
        elif isinstance(r, dict) and (r.get("name") or "").strip():
            name = r["name"].strip()[:40]
            rid = (r.get("id") or f"room-{uuid.uuid4().hex[:6]}").strip()
            icon = (r.get("icon") or "home").strip()[:24]
            tone = (r.get("tone") or "amber").strip()[:16]
        else:
            raise ValueError("Her odanın bir adı olmalıdır.")
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        cleaned.append({"id": rid, "name": name, "icon": icon, "tone": tone})
    if not cleaned:
        raise ValueError("En az 1 geçerli oda adı girilmelidir.")
    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('rooms_json', ?)", (json.dumps(cleaned, ensure_ascii=False),))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok", "rooms": cleaned}


def save_farm_state_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    farm = body.get("farm_state")
    if not isinstance(farm, dict):
        raise ValueError("Geçersiz çiftlik verisi.")
    raw = json.dumps(farm, ensure_ascii=False)
    if len(raw) > 350_000:
        raise ValueError("Çiftlik kaydı çok büyük.")
    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('farm_state_json', ?)", (raw,))
        conn.commit()
    db.sync_active_user_snapshot()
    return {"status": "ok", "farm_state": farm}


def complete_onboarding_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    mode = (body.get("mode") or "demo").strip()
    if mode == "demo":
        with db.get_conn() as conn:
            db.seed_demo_data(conn)
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('onboarding_completed', '1')")
            conn.commit()
        db.sync_active_user_snapshot()
        return {"status": "ok", "mode": "demo"}

    if mode == "custom":
        elec = calc.parse_finite_float(body.get("elec_kwh"))
        water = calc.parse_finite_float(body.get("water_m3"))
        if elec is None or elec < 0:
            raise ValueError("Geçerli bir aylık elektrik tüketimi (kWh) girin.")
        if water is None or water < 0:
            raise ValueError("Geçerli bir aylık su tüketimi (m³) girin.")
        month_key = (body.get("month_key") or _dt.date.today().strftime("%Y-%m")).strip()
        if not calc.is_valid_month_key(month_key):
            month_key = _dt.date.today().strftime("%Y-%m")
        with db.get_conn() as conn:
            conn.execute("DELETE FROM records")
            rec = {
                "id": f"rec-{month_key}",
                "month_key": month_key,
                "start_date": "",
                "end_date": "",
                "elec_input_mode": "direct",
                "elec_start": "",
                "elec_end": "",
                "elec_direct_kwh": calc.round2(elec),
                "actual_elec_bill": "",
                "elec_due_date": "",
                "water_input_mode": "direct",
                "water_start": "",
                "water_end": "",
                "water_direct_m3": calc.round2(water),
                "actual_water_bill": "",
                "water_due_date": "",
                "is_demo": False,
            }
            conn.execute("INSERT OR REPLACE INTO records (id, month_key, payload) VALUES (?, ?, ?)", (rec["id"], month_key, json.dumps(rec, ensure_ascii=False)))
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_demo_mode', '0')")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('onboarding_completed', '1')")
            conn.commit()
        db.sync_active_user_snapshot()
        return {"status": "ok", "mode": "custom", "month_key": month_key}

    raise ValueError("Geçersiz başlangıç modu.")


# ---------- KULLANICI HESABI, PIN / DESEN GİRİŞİ, AYARLAR & SATIN ALIM GERİ YÜKLEME ----------
def lookup_auth_identifier_logic(identifier: str) -> Dict[str, Any]:
    ident = str(identifier or "").strip()
    if not ident:
        return {"exists": False}
    em = _normalize_email(ident)
    ph = _normalize_phone(ident)
    with db.get_disk_conn() as conn:
        row = None
        if "@" in em:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (em,)).fetchone()
        if not row and ph:
            row = conn.execute("SELECT * FROM users WHERE phone = ?", (ph,)).fetchone()
        if not row:
            return {"exists": False}
        pub = _user_row_to_public(row)
        return {"exists": True, "auth_type": pub["auth_type"], "display_name": pub["display_name"]}


def register_user_logic(body: Dict[str, Any], promote_guest_id: Optional[str] = None) -> Dict[str, Any]:
    first_name = str(body.get("first_name") or "").strip()[:40]
    last_name = str(body.get("last_name") or "").strip()[:40]
    raw_email = body.get("email")
    raw_phone = body.get("phone")
    raw_contact = body.get("contact")
    if not _normalize_email(raw_email) and not _normalize_phone(raw_phone) and raw_contact:
        c_str = str(raw_contact).strip()
        if "@" in c_str:
            raw_email = c_str
        else:
            raw_phone = c_str

    email = _normalize_email(raw_email)
    phone = _normalize_phone(raw_phone)
    auth_type = str(body.get("auth_type") or "password").strip()
    secret = _validate_secret(auth_type, str(body.get("secret") or ""))
    remember_me = bool(body.get("remember_me", True))

    if not email and not phone:
        raise ValueError("Kayıt için geçerli bir Gmail / e-posta adresi veya telefon numarası (en az 10 rakam) girin.")
    if email and ("@" not in email or "." not in email.split("@")[-1]):
        raise ValueError("Bildirimler ve hesap kurtarma için geçerli bir Gmail / e-posta adresi girin.")
    if phone:
        digits_only = re.sub(r"\D", "", phone)
        if len(digits_only) < 10:
            raise ValueError("Gelişmelerden haberdar olmak için geçerli bir telefon numarası girin (en az 10 rakam).")

    raw_notifs = body.get("notifications") if isinstance(body.get("notifications"), dict) else {}
    notifs = {**DEFAULT_NOTIFICATIONS, **{k: bool(v) for k, v in raw_notifs.items() if k in DEFAULT_NOTIFICATIONS}}

    guest_snap = db.pop_guest_snapshot(promote_guest_id) if promote_guest_id else None

    with db.get_disk_conn() as conn:
        if email:
            dup_e = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if dup_e:
                raise ValueError("Bu e-posta adresiyle zaten bir hesap kayıtlı. Giriş Yap sekmesini kullanabilirsiniz.")
        if phone:
            dup_p = conn.execute("SELECT id FROM users WHERE phone = ?", (phone,)).fetchone()
            if dup_p:
                raise ValueError("Bu telefon numarasıyla zaten bir hesap kayıtlı. Giriş Yap sekmesini kullanabilirsiniz.")

    uid = f"usr-{uuid.uuid4().hex[:10]}"
    with db.use_guest_session(None), db.use_user_session(uid):
        db.init_db()
        onboarding_mode = str(body.get("onboarding_mode") or ("keep_current" if guest_snap else "demo")).strip()
        if guest_snap and onboarding_mode == "keep_current":
            guest_snap["onboarding_completed"] = True
            db.import_full_state(guest_snap, preserve_extended=True)
        elif onboarding_mode == "custom":
            with db.get_conn() as dconn:
                db.seed_demo_data(dconn)
            complete_onboarding_logic({
                "mode": "custom",
                "elec_kwh": body.get("elec_kwh", 240),
                "water_m3": body.get("water_m3", 11),
            })
        else:
            with db.get_conn() as dconn:
                db.seed_demo_data(dconn)
                dconn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('onboarding_completed', '1')")
                dconn.commit()

        salt = secrets.token_hex(16)
        sec_hash = _hash_secret(secret, salt)
        now_iso = _dt.datetime.now().strftime("%Y-%m-%d %H:%M")

        with db.get_conn() as dconn:
            dconn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_user_id', ?)", (uid,))
            dconn.commit()

        initial_snap = db.load_full_state()
        initial_snap.pop("active_user_id", None)
        initial_purchases = list(initial_snap.get("wallet", {}).get("credits") or [])
        token = f"tok-{secrets.token_urlsafe(24)}"

        with db.get_disk_conn() as dconn:
            dconn.execute(
                """
                INSERT INTO users (id, email, phone, first_name, last_name, auth_type, salt, secret_hash, notifications_json, purchases_backup_json, snapshot_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    uid, email, phone, first_name, last_name, auth_type, salt, sec_hash,
                    json.dumps(notifs, ensure_ascii=False),
                    json.dumps(initial_purchases, ensure_ascii=False),
                    json.dumps(initial_snap, ensure_ascii=False),
                    now_iso,
                ),
            )
            dconn.execute(
                "INSERT INTO user_sessions (token, user_id, remember_me, created_at) VALUES (?, ?, ?, ?)",
                (token, uid, 1 if remember_me else 0, now_iso),
            )
            dconn.commit()
            urow = dconn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            pub = _user_row_to_public(urow)

    return {"status": "ok", "token": token, "remember_me": remember_me, "user": pub}


def login_user_logic(body: Dict[str, Any]) -> Dict[str, Any]:
    ident = str(body.get("identifier") or "").strip()
    secret = str(body.get("secret") or "").strip()
    remember_me = bool(body.get("remember_me", True))
    if not ident or not secret:
        raise ValueError("Gmail / telefon numarası ve şifrenizi girin.")

    em = _normalize_email(ident)
    ph = _normalize_phone(ident)
    with db.get_disk_conn() as conn:
        row = None
        if "@" in em:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (em,)).fetchone()
        if not row and ph:
            row = conn.execute("SELECT * FROM users WHERE phone = ?", (ph,)).fetchone()
        if not row:
            raise ValueError("Bu Gmail veya telefon numarasıyla kayıtlı hesap bulunamadı.")

        lock_key = row["id"]
        wait = _login_locked_for(lock_key)
        if wait:
            raise ValueError(f"Çok fazla hatalı deneme. Lütfen {max(1, wait // 60)} dakika sonra tekrar deneyin.")
        candidate_hash = _hash_secret(secret, row["salt"])
        if not hmac.compare_digest(candidate_hash, row["secret_hash"]):
            _LOGIN_FAILS.setdefault(lock_key, []).append(time.time())
            left = LOGIN_MAX_FAILS - len(_LOGIN_FAILS[lock_key])
            extra = f" ({left} deneme hakkınız kaldı)" if 0 < left <= 2 else ""
            raise ValueError(f"E-posta/telefon veya şifre hatalı.{extra}")
        _LOGIN_FAILS.pop(lock_key, None)

        uid = row["id"]
        try:
            snap = json.loads(row["snapshot_json"] or "{}")
        except Exception:
            snap = {}
        pub = _user_row_to_public(row)

    with db.use_guest_session(None), db.use_user_session(uid):
        # Yayın modunda hesabın kendi dosyası esastır; yedek yalnızca dosya ilk kez oluşurken yüklenir.
        first_open = db.is_public() and not db.user_db_exists(uid)
        db.init_db()
        if snap and (first_open or not db.is_public()) and any(k in snap for k in ("records", "tariffs", "appliances", "farm_state")):
            db.import_full_state(snap, preserve_extended=True)
        token = f"tok-{secrets.token_urlsafe(24)}"
        now_iso = _dt.datetime.now().strftime("%Y-%m-%d %H:%M")
        with db.get_conn() as conn:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_user_id', ?)", (uid,))
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('onboarding_completed', '1')")
            conn.commit()
        with db.get_disk_conn() as conn:
            conn.execute(
                "INSERT INTO user_sessions (token, user_id, remember_me, created_at) VALUES (?, ?, ?, ?)",
                (token, uid, 1 if remember_me else 0, now_iso),
            )
            conn.commit()

    return {"status": "ok", "token": token, "remember_me": remember_me, "user": pub}


def logout_user_logic(session_token: Optional[str] = None) -> Dict[str, Any]:
    if db.is_public():
        tok = (session_token or "").strip()
        if db.current_user_scope():
            db.sync_active_user_snapshot()
        with db.get_disk_conn() as conn:
            if tok:
                conn.execute("DELETE FROM user_sessions WHERE token = ?", (tok,))
            conn.commit()
        return {"status": "ok"}
    with db.use_guest_session(None):
        db.sync_active_user_snapshot()
        tok = (session_token or "").strip()
        with db.get_disk_conn() as conn:
            if tok:
                conn.execute("DELETE FROM user_sessions WHERE token = ?", (tok,))
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_user_id', '')")
            conn.commit()
    return {"status": "ok"}


def update_profile_logic(body: Dict[str, Any], session_token: Optional[str] = None) -> Dict[str, Any]:
    user = resolve_session_user(session_token)
    if not user:
        raise ValueError("Profil ayarlarını kaydetmek için önce bir hesapla giriş yapmalısınız.")
    uid = user["id"]
    first_name = str(body.get("first_name") if "first_name" in body else user["first_name"]).strip()[:40]
    last_name = str(body.get("last_name") if "last_name" in body else user["last_name"]).strip()[:40]
    email = _normalize_email(body.get("email") if "email" in body else user["email"])
    phone = _normalize_phone(body.get("phone") if "phone" in body else user["phone"])
    if not email and not phone:
        raise ValueError("En az bir geçerli Gmail / e-posta adresi veya telefon numarası kayıtlı olmalıdır.")
    if email and ("@" not in email or "." not in email.split("@")[-1]):
        raise ValueError("Geçerli bir Gmail / e-posta adresi girin.")
    if phone and len(re.sub(r"\D", "", phone)) < 10:
        raise ValueError("Geçerli bir telefon numarası girin (en az 10 rakam).")

    raw_notifs = body.get("notifications") if isinstance(body.get("notifications"), dict) else user["notifications"]
    notifs = {**DEFAULT_NOTIFICATIONS, **{k: bool(v) for k, v in raw_notifs.items() if k in DEFAULT_NOTIFICATIONS}}

    with db.get_disk_conn() as conn:
        if email:
            dup_e = conn.execute("SELECT id FROM users WHERE email = ? AND id != ?", (email, uid)).fetchone()
            if dup_e:
                raise ValueError("Bu e-posta başka bir hesaba kayıtlı.")
        if phone:
            dup_p = conn.execute("SELECT id FROM users WHERE phone = ? AND id != ?", (phone, uid)).fetchone()
            if dup_p:
                raise ValueError("Bu telefon numarası başka bir hesaba kayıtlı.")
        conn.execute(
            "UPDATE users SET first_name = ?, last_name = ?, email = ?, phone = ?, notifications_json = ? WHERE id = ?",
            (first_name, last_name, email, phone, json.dumps(notifs, ensure_ascii=False), uid),
        )
        conn.commit()
        urow = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    return {"status": "ok", "user": _user_row_to_public(urow)}


def update_security_logic(body: Dict[str, Any], session_token: Optional[str] = None) -> Dict[str, Any]:
    user = resolve_session_user(session_token)
    if not user:
        raise ValueError("Şifre yöntemini değiştirmek için kayıtlı bir hesapla giriş yapmalısınız.")
    auth_type = str(body.get("auth_type") or "password").strip()
    new_secret = _validate_secret(auth_type, str(body.get("new_secret") or ""))
    if "current_secret" in body:
        with db.get_disk_conn() as conn:
            cur_row = conn.execute("SELECT salt, secret_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
        cur_hash = _hash_secret(str(body.get("current_secret") or "").strip(), cur_row["salt"])
        if not hmac.compare_digest(cur_hash, cur_row["secret_hash"]):
            raise ValueError("Mevcut şifreniz hatalı.")
    salt = secrets.token_hex(16)
    sec_hash = _hash_secret(new_secret, salt)
    with db.get_disk_conn() as conn:
        conn.execute(
            "UPDATE users SET auth_type = ?, salt = ?, secret_hash = ? WHERE id = ?",
            (auth_type, salt, sec_hash, user["id"]),
        )
        conn.commit()
        urow = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return {"status": "ok", "user": _user_row_to_public(urow)}


def restore_purchases_logic(session_token: Optional[str] = None) -> Dict[str, Any]:
    if db.is_guest_context():
        raise ValueError("Misafir modunda kayıtlı hesap bulunmadığı için satın alımlar geri yüklenemez. Lütfen hesabınıza giriş yapın.")
    user = resolve_session_user(session_token)
    if not user:
        raise ValueError("Satın alımları geri yüklemek için Gmail veya telefon hesabınızla giriş yapın.")

    with db.get_disk_conn() as conn:
        row = conn.execute("SELECT purchases_backup_json FROM users WHERE id = ?", (user["id"],)).fetchone()
        try:
            backed_up = json.loads((row["purchases_backup_json"] if row else "[]") or "[]")
        except Exception:
            backed_up = []

    st = db.load_full_state()
    wallet = st.get("wallet") or {"points": 0, "credits": [], "purchase_history": [], "high_scores": {}}
    credits = list(wallet.get("credits") or [])
    history = list(wallet.get("purchase_history") or [])
    existing_ids = {c.get("id") for c in credits if isinstance(c, dict)}
    hist_ids = {h.get("id") for h in history if isinstance(h, dict)}
    today_iso = _dt.date.today().isoformat()

    restored_count = 0
    for item in backed_up:
        if not isinstance(item, dict) or not item.get("id"):
            continue
        if item["id"] not in hist_ids:
            history.insert(0, item)
            hist_ids.add(item["id"])
        if item.get("expires_at", "") >= today_iso and item["id"] not in existing_ids:
            credits.insert(0, item)
            existing_ids.add(item["id"])
            restored_count += 1

    with db.get_conn() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_credits_json', ?)", (json.dumps(credits[:25], ensure_ascii=False),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_purchases_json', ?)", (json.dumps(history[:50], ensure_ascii=False),))
        conn.commit()
    db.sync_active_user_snapshot()

    active_valid = [c for c in credits if isinstance(c, dict) and c.get("expires_at", "") >= today_iso]
    if restored_count > 0:
        msg = f"Hesabınıza bağlı {restored_count} adet üyelik kredisi başarıyla geri yüklendi!"
    elif active_valid:
        msg = f"Hesabınızdaki {len(active_valid)} aktif üyelik paketi zaten güncel ve tanımlı durumda."
    else:
        ident_label = user["email"] or user["phone"] or user["display_name"]
        msg = f"{ident_label} hesabına bağlı aktif bir üyelik veya satın alım bulunamadı. Farklı bir hesap kullandıysanız o hesapla giriş yapın."

    return {
        "status": "ok",
        "restored_count": restored_count,
        "active_count": len(active_valid),
        "message": msg,
        "wallet": {
            "points": wallet.get("points", 0),
            "lifetime_earned": wallet.get("lifetime_earned", wallet.get("points", 0)),
            "credits": credits[:25],
            "purchase_history": history[:50],
            "high_scores": wallet.get("high_scores", {}),
        },
    }


def delete_account_logic(session_token: Optional[str] = None) -> Dict[str, Any]:
    user = resolve_session_user(session_token)
    if not user:
        raise ValueError("Silinecek aktif bir kayıtlı hesap bulunamadı.")
    uid = user["id"]
    if db.is_public():
        with db.get_disk_conn() as conn:
            conn.execute("DELETE FROM user_sessions WHERE user_id = ?", (uid,))
            conn.execute("DELETE FROM users WHERE id = ?", (uid,))
            conn.commit()
        db.delete_user_db(uid)
        return {"status": "ok"}
    with db.use_guest_session(None):
        with db.get_disk_conn() as conn:
            conn.execute("DELETE FROM user_sessions WHERE user_id = ?", (uid,))
            conn.execute("DELETE FROM users WHERE id = ?", (uid,))
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_user_id', '')")
            db.seed_demo_data(conn)
            conn.commit()
    return {"status": "ok"}


def build_csv_export() -> str:
    state = db.load_full_state()
    elec_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_elec_tariff_id"]), None)
    water_tariff = next((t for t in state["tariffs"] if t["id"] == state["active_water_tariff_id"]), None)
    output = io.StringIO()
    output.write("\ufeff")
    writer = csv.writer(output)
    writer.writerow([
        "Ay", "Baslangic_Tarihi", "Bitis_Tarihi",
        "Elektrik_kWh", "Elektrik_Tahmin", "Elektrik_Para_Birimi", "Elektrik_Gerceklesen_Fatura",
        "Su_m3", "Su_Tahmin", "Su_Para_Birimi", "Su_Gerceklesen_Fatura", "Demo",
    ])
    for r in state["records"]:
        ev = calc.resolve_consumption_value(r, "electricity")["value"]
        wv = calc.resolve_consumption_value(r, "water")["value"]
        ee = calc.calculate_bill_estimate(ev, elec_tariff)
        we = calc.calculate_bill_estimate(wv, water_tariff)
        writer.writerow([
            r.get("month_key", ""), r.get("start_date", ""), r.get("end_date", ""),
            ev if ev is not None else "", ee["total"] if ee["status"] == "ok" else "",
            ee.get("currency", "") if ee["status"] == "ok" else "", r.get("actual_elec_bill", ""),
            wv if wv is not None else "", we["total"] if we["status"] == "ok" else "",
            we.get("currency", "") if we["status"] == "ok" else "", r.get("actual_water_bill", ""),
            "Evet" if r.get("is_demo") else "Hayir",
        ])
    return output.getvalue()


def _send(start_response, status: str, body: bytes, content_type: str, extra_headers: Optional[Tuple[Tuple[str, str], ...]] = None):
    headers = [
        ("Content-Type", content_type),
        ("Content-Length", str(len(body))),
        ("Cache-Control", "no-store"),
        ("X-Content-Type-Options", "nosniff"),
    ]
    if extra_headers:
        headers.extend(extra_headers)
    start_response(status, headers)
    return [body]


def _json_resp(start_response, status: str, data: Any):
    return _send(start_response, status, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")


def _read_json(environ) -> Dict[str, Any]:
    length = int(environ.get("CONTENT_LENGTH") or 0)
    if length > 2 * 1024 * 1024:
        raise ValueError("İstek boyutu çok büyük.")
    raw = environ["wsgi.input"].read(length) if length > 0 else b"{}"
    parsed = json.loads(raw.decode("utf-8") or "{}")
    if not isinstance(parsed, dict):
        raise ValueError("JSON nesnesi bekleniyor.")
    return parsed


ANON_ALLOWED_POSTS = {
    "/api/auth/login", "/api/auth/register", "/api/auth/logout",
    "/api/estimate", "/api/compare", "/api/scenarios",
}


def wsgi_app(environ, start_response):
    qs = parse_qs(environ.get("QUERY_STRING", ""))
    guest_id = (environ.get("HTTP_X_GUEST_ID") or qs.get("guest_id", [""])[0] or "").strip() or None
    session_tok = (environ.get("HTTP_X_SESSION_TOKEN") or "").strip() or None
    if guest_id == db.ANON_ID:
        guest_id = None

    # Yayın modu: oturum anahtarı geçerliyse istek o hesabın kendi veri dosyasında çalışır;
    # ne hesap ne misafir varsa salt okunur ortak demo verisi gösterilir.
    scope_uid = None
    if db.is_public() and not guest_id:
        if session_tok:
            with db.get_disk_conn() as conn:
                srow = conn.execute("SELECT user_id FROM user_sessions WHERE token = ?", (session_tok,)).fetchone()
            scope_uid = srow["user_id"] if srow else None
        if not scope_uid:
            guest_id = db.ANON_ID
            session_tok = None

    with db.use_guest_session(guest_id), db.use_user_session(scope_uid):
        db.init_db()
        method = environ.get("REQUEST_METHOD", "GET").upper()
        path = environ.get("PATH_INFO", "/")
        try:
            if db.is_anon_context() and method not in ("GET", "HEAD") and path not in ANON_ALLOWED_POSTS:
                return _json_resp(start_response, "401 Unauthorized", {
                    "detail": "Değişiklik kaydetmek için giriş yap ya da misafir olarak devam et."})
            if db.is_anon_context() and path.startswith("/api/export/"):
                return _json_resp(start_response, "401 Unauthorized", {"detail": "Dışa aktarmak için giriş yapmalısın."})
            if path == "/" and method == "GET":
                html = (TEMPLATES_DIR / "hub.html").read_bytes()
                return _send(start_response, "200 OK", html, "text/html; charset=utf-8")

            if path in ("/panel", "/panel/") and method == "GET":
                html = (TEMPLATES_DIR / "index.html").read_bytes()
                return _send(start_response, "200 OK", html, "text/html; charset=utf-8")

            if path.startswith("/static/") and method == "GET":
                rel = path[len("/static/"):]
                target = (STATIC_DIR / rel).resolve()
                if STATIC_DIR.resolve() not in target.parents or not target.is_file():
                    return _send(start_response, "404 Not Found", b"Not Found", "text/plain; charset=utf-8")
                ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
                if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
                    ctype += "; charset=utf-8"
                return _send(start_response, "200 OK", target.read_bytes(), ctype)

            if path == "/api/state" and method == "GET":
                mk = qs.get("month_key", [None])[0]
                return _json_resp(start_response, "200 OK", build_state_payload(mk, session_tok))

            if path == "/api/auth/lookup" and method == "GET":
                ident = qs.get("identifier", [""])[0]
                return _json_resp(start_response, "200 OK", lookup_auth_identifier_logic(ident))

            if path == "/api/auth/register" and method == "POST":
                promote = None if db.is_anon_context() else guest_id
                return _json_resp(start_response, "200 OK", register_user_logic(_read_json(environ), promote_guest_id=promote))

            if path == "/api/auth/login" and method == "POST":
                return _json_resp(start_response, "200 OK", login_user_logic(_read_json(environ)))

            if path == "/api/auth/logout" and method == "POST":
                return _json_resp(start_response, "200 OK", logout_user_logic(session_tok))

            if path == "/api/profile/update" and method == "POST":
                return _json_resp(start_response, "200 OK", update_profile_logic(_read_json(environ), session_tok))

            if path == "/api/profile/security" and method == "POST":
                return _json_resp(start_response, "200 OK", update_security_logic(_read_json(environ), session_tok))

            if path == "/api/profile/account" and method == "DELETE":
                return _json_resp(start_response, "200 OK", delete_account_logic(session_tok))

            if path == "/api/purchases/restore" and method == "POST":
                return _json_resp(start_response, "200 OK", restore_purchases_logic(session_tok))

            if path == "/api/settings/goals" and method == "POST":
                return _json_resp(start_response, "200 OK", save_goals_logic(_read_json(environ)))

            if path == "/api/records" and method == "POST":
                return _json_resp(start_response, "200 OK", save_record_logic(_read_json(environ)))

            if path.startswith("/api/records/") and method == "DELETE":
                rec_id = unquote(path[len("/api/records/"):])
                with db.get_conn() as conn:
                    conn.execute("DELETE FROM records WHERE id = ?", (rec_id,))
                    conn.commit()
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/tariffs" and method == "POST":
                return _json_resp(start_response, "200 OK", save_tariff_logic(_read_json(environ)))

            if path.startswith("/api/tariffs/") and method == "DELETE":
                tid = unquote(path[len("/api/tariffs/"):])
                with db.get_conn() as conn:
                    conn.execute("DELETE FROM tariffs WHERE id = ?", (tid,))
                    for setting_key in ("active_elec_tariff_id", "active_water_tariff_id"):
                        row = conn.execute("SELECT value FROM settings WHERE key = ?", (setting_key,)).fetchone()
                        if row and row["value"] == tid:
                            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, '')", (setting_key,))
                    conn.commit()
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/settings/active-tariff" and method == "POST":
                body = _read_json(environ)
                utility = body.get("utility")
                if utility not in ("electricity", "water"):
                    raise ValueError("Geçersiz hizmet türü.")
                key = "active_elec_tariff_id" if utility == "electricity" else "active_water_tariff_id"
                with db.get_conn() as conn:
                    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, (body.get("tariff_id") or "").strip()))
                    conn.commit()
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/appliances" and method == "POST":
                return _json_resp(start_response, "200 OK", save_appliance_logic(_read_json(environ)))

            if path.startswith("/api/appliances/") and method == "DELETE":
                aid = unquote(path[len("/api/appliances/"):])
                with db.get_conn() as conn:
                    conn.execute("DELETE FROM appliances WHERE id = ?", (aid,))
                    conn.commit()
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/estimate" and method == "POST":
                body = _read_json(environ)
                amount = calc.parse_finite_float(body.get("amount"))
                if amount is None or amount < 0:
                    raise ValueError("Tüketim miktarı geçerli ve 0 veya büyük olmalıdır.")
                st = db.load_full_state()
                tariff = next((t for t in st["tariffs"] if t["id"] == body.get("tariff_id")), None)
                return _json_resp(start_response, "200 OK", {"estimate": calc.calculate_bill_estimate(amount, tariff), "tariff": tariff})

            if path == "/api/compare" and method == "POST":
                return _json_resp(start_response, "200 OK", compare_regions_logic(_read_json(environ)))

            if path == "/api/scenarios" and method == "POST":
                return _json_resp(start_response, "200 OK", scenario_logic(_read_json(environ)))

            if path == "/api/wallet/earn" and method == "POST":
                return _json_resp(start_response, "200 OK", earn_wallet_points_logic(_read_json(environ)))

            if path == "/api/bills/quote" and method == "GET":
                mk = (parse_qs(environ.get("QUERY_STRING", "")).get("month_key") or [""])[0]
                if not re.fullmatch(r"\d{4}-\d{2}", mk):
                    raise ValueError("Geçersiz fatura dönemi.")
                return _json_resp(start_response, "200 OK", {"status": "ok", "quote": bill_amount_for(mk),
                                                             "ep_per_tl": BILL_EP_PER_TL, "ep_max_share": BILL_EP_MAX_SHARE})

            if path == "/api/bills/pay" and method == "POST":
                return _json_resp(start_response, "200 OK", pay_bill_logic(_read_json(environ)))

            if path == "/api/wallet/redeem" and method == "POST":
                return _json_resp(start_response, "200 OK", redeem_wallet_credit_logic(_read_json(environ)))

            if path == "/api/rooms" and method == "POST":
                return _json_resp(start_response, "200 OK", save_rooms_logic(_read_json(environ)))

            if path == "/api/farm/save" and method == "POST":
                return _json_resp(start_response, "200 OK", save_farm_state_logic(_read_json(environ)))

            if path == "/api/onboarding" and method == "POST":
                return _json_resp(start_response, "200 OK", complete_onboarding_logic(_read_json(environ)))

            if path == "/api/demo/clear" and method == "POST":
                with db.get_conn() as conn:
                    conn.execute("DELETE FROM records")
                    conn.execute("DELETE FROM tariffs")
                    conn.execute("DELETE FROM appliances")
                    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_demo_mode', '0')")
                    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_elec_tariff_id', '')")
                    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_water_tariff_id', '')")
                    conn.commit()
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/demo/reset" and method == "POST":
                with db.get_conn() as conn:
                    db.seed_demo_data(conn)
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/export/json" and method == "GET":
                data = json.dumps(db.load_full_state(), ensure_ascii=False, indent=2).encode("utf-8")
                return _send(
                    start_response, "200 OK", data, "application/json; charset=utf-8",
                    extra_headers=(("Content-Disposition", "attachment; filename=enerji-su-verileri.json"),),
                )

            if path == "/api/import/json" and method == "POST":
                payload = _read_json(environ)
                if not any(k in payload for k in ("records", "tariffs", "appliances")):
                    raise ValueError("JSON yedeği records, tariffs veya appliances alanlarını içermelidir.")
                db.import_full_state(payload)
                db.sync_active_user_snapshot()
                return _json_resp(start_response, "200 OK", {"status": "ok"})

            if path == "/api/export/csv" and method == "GET":
                csv_bytes = build_csv_export().encode("utf-8")
                return _send(
                    start_response, "200 OK", csv_bytes, "text/csv; charset=utf-8",
                    extra_headers=(("Content-Disposition", "attachment; filename=enerji-su-kayitlar.csv"),),
                )

            return _json_resp(start_response, "404 Not Found", {"detail": "Bulunamadı"})
        except (ValueError, json.JSONDecodeError) as exc:
            return _json_resp(start_response, "400 Bad Request", {"detail": str(exc)})
        except Exception:
            return _json_resp(start_response, "500 Internal Server Error", {"detail": "Sunucu hatası oluştu."})


def run_stdlib_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    db.init_db()
    print(f"Ev Enerji & Su Rehberi hazır (Yerleşik Python Sunucu): http://{host}:{port}")
    with make_server(host, port, wsgi_app) as server:
        server.serve_forever()


if __name__ == "__main__":
    run_stdlib_server(os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "8000")))
