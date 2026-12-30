"""
SQLite Veritabanı Katmanı
-------------------------
Tek hane verilerini yerel SQLite veritabanında (enerji_su.db) saklar.
İlk açılışta açıkça "is_demo = True" işaretli örnek verileri yükler.
ENERJI_SU_DB ortam değişkeni ile kalıcı disk konumu özelleştirilebilir.
"""

from __future__ import annotations

from contextlib import contextmanager
import contextvars
import json
import os
import re
import sqlite3
from typing import Any, Dict, Iterator, List, Optional

DB_PATH = os.environ.get("ENERJI_SU_DB", os.path.join(os.path.dirname(__file__), "enerji_su.db"))

_CURRENT_GUEST_ID: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("enerji_guest_id", default=None)
_CURRENT_USER_ID: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("enerji_user_id", default=None)
ANON_ID = "__anon__"


def is_public() -> bool:
    """İnternette yayın modu (ENERJI_SU_PUBLIC=1): her hesabın verisi kendi dosyasında tutulur,
    giriş yapmamış ziyaretçiler ortak veriyi göremez/değiştiremez.
    Kapalıyken (kendi bilgisayarında) eski tek kullanıcılı davranış aynen sürer."""
    return os.environ.get("ENERJI_SU_PUBLIC", "").strip() == "1"


def _main_db_path() -> str:
    return os.environ.get("ENERJI_SU_DB", DB_PATH)


def user_db_path(uid: str) -> str:
    if not re.fullmatch(r"usr-[0-9a-f]{6,32}", uid or ""):
        raise ValueError("Geçersiz hesap kimliği.")
    folder = os.path.join(os.path.dirname(os.path.abspath(_main_db_path())), "user_data")
    os.makedirs(folder, exist_ok=True)
    return os.path.join(folder, f"{uid}.db")


def user_db_exists(uid: str) -> bool:
    return os.path.exists(user_db_path(uid))


def delete_user_db(uid: str) -> None:
    try:
        os.remove(user_db_path(uid))
    except (OSError, ValueError):
        pass


@contextmanager
def use_user_session(user_id: Optional[str]) -> Iterator[None]:
    """Yayın modunda bu istek boyunca verileri ilgili kullanıcının kendi dosyasına yönlendirir."""
    tok = _CURRENT_USER_ID.set(user_id if (user_id and is_public()) else None)
    try:
        yield
    finally:
        _CURRENT_USER_ID.reset(tok)


def current_user_scope() -> Optional[str]:
    return _CURRENT_USER_ID.get()


def is_anon_context() -> bool:
    return _CURRENT_GUEST_ID.get() == ANON_ID
_GUEST_MEM_DBS: Dict[str, sqlite3.Connection] = {}
_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
);
CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    month_key TEXT UNIQUE NOT NULL,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tariffs (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS appliances (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT,
    phone TEXT,
    first_name TEXT,
    last_name TEXT,
    auth_type TEXT NOT NULL,
    salt TEXT NOT NULL,
    secret_hash TEXT NOT NULL,
    notifications_json TEXT NOT NULL,
    purchases_backup_json TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    remember_me INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);
"""


@contextmanager
def use_guest_session(guest_id: Optional[str]) -> Iterator[None]:
    cleaned = (guest_id or "").strip()[:64] or None
    tok = _CURRENT_GUEST_ID.set(cleaned)
    try:
        yield
    finally:
        _CURRENT_GUEST_ID.reset(tok)


def is_guest_context() -> bool:
    """Misafir (veya yayın modunda giriş yapmamış ziyaretçi) bağlamı: kalıcı hesap yok."""
    return bool(_CURRENT_GUEST_ID.get())


def _get_or_create_guest_conn(guest_id: str) -> sqlite3.Connection:
    if guest_id not in _GUEST_MEM_DBS:
        if len(_GUEST_MEM_DBS) >= 25:
            oldest = next(iter(_GUEST_MEM_DBS))
            try:
                _GUEST_MEM_DBS.pop(oldest).close()
            except Exception:
                pass
        conn = sqlite3.connect(":memory:", check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.executescript(_SCHEMA_SQL)
        seed_demo_data(conn)
        _GUEST_MEM_DBS[guest_id] = conn
    return _GUEST_MEM_DBS[guest_id]


def pop_guest_snapshot(guest_id: Optional[str]) -> Optional[Dict[str, Any]]:
    gid = (guest_id or "").strip()
    if not gid or gid not in _GUEST_MEM_DBS:
        return None
    with use_guest_session(gid):
        snap = load_full_state()
    try:
        _GUEST_MEM_DBS.pop(gid).close()
    except Exception:
        pass
    return snap


@contextmanager
def get_disk_conn() -> Iterator[sqlite3.Connection]:
    db_path = os.environ.get("ENERJI_SU_DB", DB_PATH)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        conn.executescript(_SCHEMA_SQL)
        yield conn
    finally:
        conn.close()


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    gid = _CURRENT_GUEST_ID.get()
    if gid:
        yield _get_or_create_guest_conn(gid)
        return
    uid = _CURRENT_USER_ID.get()
    db_path = user_db_path(uid) if uid else _main_db_path()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db() -> None:
    if _CURRENT_GUEST_ID.get():
        _get_or_create_guest_conn(_CURRENT_GUEST_ID.get() or "guest")
        return
    with get_conn() as conn:
        conn.executescript(_SCHEMA_SQL)
        cur = conn.execute("SELECT value FROM settings WHERE key = 'initialized'")
        if cur.fetchone() is None:
            seed_demo_data(conn)


def seed_demo_data(conn: sqlite3.Connection) -> None:
    conn.execute("DELETE FROM records")
    conn.execute("DELETE FROM tariffs")
    conn.execute("DELETE FROM appliances")

    demo_records = [
        {
            "id": "rec-2025-11",
            "month_key": "2025-11",
            "start_date": "2025-11-01",
            "end_date": "2025-11-30",
            "elec_input_mode": "direct",
            "elec_start": "",
            "elec_end": "",
            "elec_direct_kwh": 235,
            "actual_elec_bill": 620,
            "elec_due_date": "2025-12-15",
            "water_input_mode": "direct",
            "water_start": "",
            "water_end": "",
            "water_direct_m3": 11.5,
            "actual_water_bill": 310,
            "water_due_date": "2025-12-18",
            "is_demo": True,
        },
        {
            "id": "rec-2026-08",
            "month_key": "2026-08",
            "start_date": "2026-08-01",
            "end_date": "2026-08-31",
            "elec_input_mode": "meter",
            "elec_start": 11810,
            "elec_end": 12100,
            "elec_direct_kwh": "",
            "actual_elec_bill": 825,
            "elec_due_date": "2026-09-15",
            "water_input_mode": "meter",
            "water_start": 396,
            "water_end": 410,
            "water_direct_m3": "",
            "actual_water_bill": 415,
            "water_due_date": "2026-09-18",
            "is_demo": True,
        },
        {
            "id": "rec-2026-09",
            "month_key": "2026-09",
            "start_date": "2026-09-01",
            "end_date": "2026-09-30",
            "elec_input_mode": "meter",
            "elec_start": 12100,
            "elec_end": 12345,
            "elec_direct_kwh": "",
            "actual_elec_bill": 675,
            "elec_due_date": "2026-10-15",
            "water_input_mode": "meter",
            "water_start": 410,
            "water_end": 422,
            "water_direct_m3": "",
            "actual_water_bill": 345,
            "water_due_date": "2026-10-18",
            "is_demo": True,
        },
        {
            "id": "rec-2026-10",
            "month_key": "2026-10",
            "start_date": "2026-10-01",
            "end_date": "2026-10-31",
            "elec_input_mode": "meter",
            "elec_start": 12345,
            "elec_end": 12610,
            "elec_direct_kwh": "",
            "actual_elec_bill": 745,
            "elec_due_date": "2026-11-15",
            "water_input_mode": "meter",
            "water_start": 422,
            "water_end": 433,
            "water_direct_m3": "",
            "actual_water_bill": 325,
            "water_due_date": "2026-11-18",
            "is_demo": True,
        },
        {
            "id": "rec-2026-11",
            "month_key": "2026-11",
            "start_date": "2026-11-01",
            "end_date": "2026-11-30",
            "elec_input_mode": "meter",
            "elec_start": 12610,
            "elec_end": 12895,
            "elec_direct_kwh": "",
            "actual_elec_bill": 798,
            "elec_due_date": "2026-12-15",
            "water_input_mode": "meter",
            "water_start": 433,
            "water_end": 446,
            "water_direct_m3": "",
            "actual_water_bill": "",
            "water_due_date": "2026-12-18",
            "is_demo": True,
        },
    ]

    demo_tariffs = [
        {
            "id": "tariff-elec-demo-1",
            "name": "Örnek Mesken Kademeli Elektrik (Demo)",
            "country": "Türkiye",
            "country_code": "TR",
            "region": "Marmara",
            "city": "İstanbul (Demo)",
            "latitude": 41.0082,
            "longitude": 28.9784,
            "utility": "electricity",
            "subscriber_type": "Mesken",
            "currency": "TRY",
            "pricing_mode": "tiered",
            "flat_unit_price": "",
            "tiers": [
                {"label": "1. Kademe (0–240 kWh)", "up_to": 240, "unit_price": 2.10},
                {"label": "2. Kademe (240+ kWh)", "up_to": None, "unit_price": 3.15},
            ],
            "time_slots": [],
            "fixed_fee": 25,
            "extra_fees": [
                {"name": "Örnek KDV (%10)", "type": "percent_subtotal", "value": 10},
                {"name": "Örnek BTV (%5)", "type": "percent_energy", "value": 5},
            ],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek-tarife-kaynagi.example",
            "last_updated": "2026-11-01",
            "is_demo": True,
        },
        {
            "id": "tariff-elec-demo-tou",
            "name": "Örnek Çok Zamanlı Elektrik (Demo)",
            "country": "Türkiye",
            "country_code": "TR",
            "region": "İç Anadolu",
            "city": "Ankara (Demo)",
            "latitude": 39.9334,
            "longitude": 32.8597,
            "utility": "electricity",
            "subscriber_type": "Mesken",
            "currency": "TRY",
            "pricing_mode": "tou",
            "flat_unit_price": "",
            "tiers": [],
            "time_slots": [
                {"name": "Gündüz (06-17)", "share_percent": 45, "unit_price": 2.35},
                {"name": "Puant (17-22)", "share_percent": 30, "unit_price": 3.65},
                {"name": "Gece (22-06)", "share_percent": 25, "unit_price": 1.45},
            ],
            "fixed_fee": 25,
            "extra_fees": [
                {"name": "Örnek KDV (%10)", "type": "percent_subtotal", "value": 10},
            ],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek-cok-zamanli.example",
            "last_updated": "2026-11-01",
            "is_demo": True,
        },
        {
            "id": "tariff-elec-demo-eur",
            "name": "Örnek Berlin Mesken (Demo - EUR)",
            "country": "Almanya",
            "country_code": "DE",
            "region": "Berlin",
            "city": "Berlin (Demo)",
            "latitude": 52.52,
            "longitude": 13.405,
            "utility": "electricity",
            "subscriber_type": "Mesken",
            "currency": "EUR",
            "pricing_mode": "flat",
            "flat_unit_price": 0.34,
            "tiers": [],
            "time_slots": [],
            "fixed_fee": 11.5,
            "extra_fees": [],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "",
            "last_updated": "2026-10-01",
            "is_demo": True,
        },
        {
            "id": "tariff-elec-demo-fr",
            "name": "Örnek Paris Mesken (Demo - EUR)",
            "country": "Fransa",
            "country_code": "FR",
            "region": "Île-de-France",
            "city": "Paris (Demo)",
            "latitude": 48.8566,
            "longitude": 2.3522,
            "utility": "electricity",
            "subscriber_type": "Mesken",
            "currency": "EUR",
            "pricing_mode": "flat",
            "flat_unit_price": 0.25,
            "tiers": [],
            "time_slots": [],
            "fixed_fee": 13.0,
            "extra_fees": [],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek-fransa-tarife.example",
            "last_updated": "2026-10-15",
            "is_demo": True,
        },
        {
            "id": "tariff-water-demo-1",
            "name": "Örnek Mesken Kademeli Su (Demo)",
            "country": "Türkiye",
            "country_code": "TR",
            "region": "Marmara",
            "city": "İstanbul (Demo)",
            "latitude": 41.0082,
            "longitude": 28.9784,
            "utility": "water",
            "subscriber_type": "Mesken",
            "currency": "TRY",
            "pricing_mode": "tiered",
            "flat_unit_price": "",
            "tiers": [
                {"label": "1. Kademe (0–10 m³)", "up_to": 10, "unit_price": 22.0},
                {"label": "2. Kademe (10+ m³)", "up_to": None, "unit_price": 34.0},
            ],
            "time_slots": [],
            "fixed_fee": 18,
            "extra_fees": [
                {"name": "Örnek ÇTV / Atık Su (%8)", "type": "percent_energy", "value": 8},
            ],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek-su-tarifesi.example",
            "last_updated": "2026-11-01",
            "is_demo": True,
        },
        {
            "id": "tariff-water-demo-izmir",
            "name": "Örnek Ege Kademeli Su (Demo)",
            "country": "Türkiye",
            "country_code": "TR",
            "region": "Ege",
            "city": "İzmir (Demo)",
            "latitude": 38.4237,
            "longitude": 27.1428,
            "utility": "water",
            "subscriber_type": "Mesken",
            "currency": "TRY",
            "pricing_mode": "tiered",
            "flat_unit_price": "",
            "tiers": [
                {"label": "1. Kademe (0–10 m³)", "up_to": 10, "unit_price": 26.5},
                {"label": "2. Kademe (10+ m³)", "up_to": None, "unit_price": 39.0},
            ],
            "time_slots": [],
            "fixed_fee": 15,
            "extra_fees": [
                {"name": "Örnek Atık Su Payı (%10)", "type": "percent_energy", "value": 10},
            ],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek-ege-su.example",
            "last_updated": "2026-11-01",
            "is_demo": True,
        },
        {
            "id": "tariff-water-demo-de",
            "name": "Örnek Berlin Su (Demo - EUR)",
            "country": "Almanya",
            "country_code": "DE",
            "region": "Berlin",
            "city": "Berlin (Demo)",
            "latitude": 52.52,
            "longitude": 13.405,
            "utility": "water",
            "subscriber_type": "Mesken",
            "currency": "EUR",
            "pricing_mode": "flat",
            "flat_unit_price": 4.2,
            "tiers": [],
            "time_slots": [],
            "fixed_fee": 7.5,
            "extra_fees": [],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "",
            "last_updated": "2026-10-01",
            "is_demo": True,
        },
    ]

    demo_appliances = [
        {"id": "app-e1", "utility": "electricity", "room": "Mutfak", "name": "Buzdolabı (Ortalama)", "power_watts": 150, "hours_per_day": 8, "days_per_month": 30, "is_always_on": True, "is_demo": True},
        {"id": "app-e2", "utility": "electricity", "room": "Salon", "name": "İnternet Modemi & Bekleme", "power_watts": 22, "hours_per_day": 24, "days_per_month": 30, "is_always_on": True, "is_demo": True},
        {"id": "app-e3", "utility": "electricity", "room": "Banyo", "name": "Çamaşır Makinesi", "power_watts": 1800, "hours_per_day": 1.5, "days_per_month": 12, "is_always_on": False, "is_demo": True},
        {"id": "app-e4", "utility": "electricity", "room": "Salon", "name": "Klima / Elektrikli Isıtıcı", "power_watts": 1200, "hours_per_day": 3, "days_per_month": 20, "is_always_on": False, "is_demo": True},
        {"id": "app-e5", "utility": "electricity", "room": "Yatak Odası", "name": "Televizyon & Bilgisayar", "power_watts": 180, "hours_per_day": 5, "days_per_month": 30, "is_always_on": False, "is_demo": True},
        {"id": "app-w1", "utility": "water", "room": "Banyo", "name": "Duş", "liters_per_use": 55, "uses_count": 2, "frequency": "daily", "is_always_on": False, "is_demo": True},
        {"id": "app-w2", "utility": "water", "room": "Banyo", "name": "Çamaşır Makinesi (Su)", "liters_per_use": 50, "uses_count": 12, "frequency": "monthly", "is_always_on": False, "is_demo": True},
        {"id": "app-w3", "utility": "water", "room": "Mutfak", "name": "Bulaşık Makinesi", "liters_per_use": 12, "uses_count": 20, "frequency": "monthly", "is_always_on": False, "is_demo": True},
        {"id": "app-w4", "utility": "water", "room": "Mutfak", "name": "Lavabo & Mutfak Musluğu", "liters_per_use": 8, "uses_count": 12, "frequency": "daily", "is_always_on": False, "is_demo": True},
    ]

    default_rooms = [
        {"id": "room-salon", "name": "Salon", "icon": "sofa", "tone": "amber"},
        {"id": "room-mutfak", "name": "Mutfak", "icon": "utensils", "tone": "coral"},
        {"id": "room-banyo", "name": "Banyo", "icon": "bath", "tone": "sky"},
        {"id": "room-yatak", "name": "Yatak Odası", "icon": "bed-double", "tone": "violet"},
        {"id": "room-balkon", "name": "Balkon & Bahçe", "icon": "sprout", "tone": "mint"},
    ]

    for r in demo_records:
        conn.execute("INSERT INTO records (id, month_key, payload) VALUES (?, ?, ?)", (r["id"], r["month_key"], json.dumps(r, ensure_ascii=False)))
    for t in demo_tariffs:
        conn.execute("INSERT INTO tariffs (id, payload) VALUES (?, ?)", (t["id"], json.dumps(t, ensure_ascii=False)))
    for a in demo_appliances:
        conn.execute("INSERT INTO appliances (id, payload) VALUES (?, ?)", (a["id"], json.dumps(a, ensure_ascii=False)))

    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('initialized', '1')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_demo_mode', '1')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_elec_tariff_id', 'tariff-elec-demo-1')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_water_tariff_id', 'tariff-water-demo-1')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('elec_goal_kwh', '240')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('water_goal_m3', '10')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_points', '140')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_credits_json', '[]')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_purchases_json', '[]')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_highscores_json', '{}')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('rooms_json', ?)", (json.dumps(default_rooms, ensure_ascii=False),))
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('farm_state_json', '')")
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('bill_payments_json', '[]')")
    conn.commit()


def load_full_state() -> Dict[str, Any]:
    with get_conn() as conn:
        records = [json.loads(row["payload"]) for row in conn.execute("SELECT payload FROM records ORDER BY month_key DESC")]
        tariffs = [json.loads(row["payload"]) for row in conn.execute("SELECT payload FROM tariffs")]
        appliances = [json.loads(row["payload"]) for row in conn.execute("SELECT payload FROM appliances")]
        settings = {row["key"]: row["value"] for row in conn.execute("SELECT key, value FROM settings")}

        def _safe_float(val: Any):
            if val in (None, ""):
                return None
            try:
                return float(val)
            except (TypeError, ValueError):
                return None

        def _safe_int(val: Any, default: int = 0) -> int:
            try:
                return int(val)
            except (TypeError, ValueError):
                return default

        def _safe_json(val: Any, default: Any) -> Any:
            if not val:
                return default
            try:
                return json.loads(val)
            except Exception:
                return default

        default_rooms = [
            {"id": "room-salon", "name": "Salon", "icon": "sofa", "tone": "amber"},
            {"id": "room-mutfak", "name": "Mutfak", "icon": "utensils", "tone": "coral"},
            {"id": "room-banyo", "name": "Banyo", "icon": "bath", "tone": "sky"},
            {"id": "room-yatak", "name": "Yatak Odası", "icon": "bed-double", "tone": "violet"},
            {"id": "room-balkon", "name": "Balkon & Bahçe", "icon": "sprout", "tone": "mint"},
        ]

        return {
            "is_demo_mode": settings.get("is_demo_mode") == "1",
            "onboarding_completed": settings.get("onboarding_completed") == "1",
            "active_elec_tariff_id": settings.get("active_elec_tariff_id", ""),
            "active_water_tariff_id": settings.get("active_water_tariff_id", ""),
            "elec_goal_kwh": _safe_float(settings.get("elec_goal_kwh")),
            "water_goal_m3": _safe_float(settings.get("water_goal_m3")),
            "rooms": _safe_json(settings.get("rooms_json"), default_rooms),
            "farm_state": _safe_json(settings.get("farm_state_json"), None),
            "wallet": {
                "points": _safe_int(settings.get("wallet_points"), 0),
                "credits": _safe_json(settings.get("wallet_credits_json"), []),
                "purchase_history": _safe_json(settings.get("wallet_purchases_json"), []),
                "high_scores": _safe_json(settings.get("wallet_highscores_json"), {}),
                # Ağaç bahçesi için: harcansa bile azalmayan toplam kazanılan EP
                "lifetime_earned": _safe_int(
                    settings.get("wallet_lifetime_earned"),
                    _safe_int(settings.get("wallet_points"), 0),
                ),
            },
            "bill_payments": _safe_json(settings.get("bill_payments_json"), []),
            "active_user_id": settings.get("active_user_id", ""),
            "records": records,
            "tariffs": tariffs,
            "appliances": appliances,
        }


def import_full_state(payload: Dict[str, Any], preserve_extended: bool = True) -> None:
    """Dışa aktarılmış JSON yedeğini veya kullanıcı profil anlık görüntüsünü SQLite'a geri yükler."""
    records: List[Dict[str, Any]] = payload.get("records") or []
    tariffs: List[Dict[str, Any]] = payload.get("tariffs") or []
    appliances: List[Dict[str, Any]] = payload.get("appliances") or []

    with get_conn() as conn:
        conn.execute("DELETE FROM records")
        conn.execute("DELETE FROM tariffs")
        conn.execute("DELETE FROM appliances")

        for r in records:
            if not isinstance(r, dict) or not r.get("month_key"):
                continue
            rid = r.get("id") or f"rec-{r['month_key']}"
            r["id"] = rid
            conn.execute("INSERT OR REPLACE INTO records (id, month_key, payload) VALUES (?, ?, ?)", (rid, r["month_key"], json.dumps(r, ensure_ascii=False)))

        for t in tariffs:
            if not isinstance(t, dict) or not t.get("id"):
                continue
            conn.execute("INSERT OR REPLACE INTO tariffs (id, payload) VALUES (?, ?)", (t["id"], json.dumps(t, ensure_ascii=False)))

        for a in appliances:
            if not isinstance(a, dict) or not a.get("id"):
                continue
            conn.execute("INSERT OR REPLACE INTO appliances (id, payload) VALUES (?, ?)", (a["id"], json.dumps(a, ensure_ascii=False)))

        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('initialized', '1')")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_demo_mode', ?)", ("1" if payload.get("is_demo_mode") else "0",))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_elec_tariff_id', ?)", (str(payload.get("active_elec_tariff_id") or ""),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_water_tariff_id', ?)", (str(payload.get("active_water_tariff_id") or ""),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('elec_goal_kwh', ?)", ("" if payload.get("elec_goal_kwh") in (None, "") else str(payload.get("elec_goal_kwh")),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('water_goal_m3', ?)", ("" if payload.get("water_goal_m3") in (None, "") else str(payload.get("water_goal_m3")),))

        if preserve_extended:
            if "onboarding_completed" in payload:
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('onboarding_completed', ?)", ("1" if payload.get("onboarding_completed") else "0",))
            if isinstance(payload.get("rooms"), list) and payload["rooms"]:
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('rooms_json', ?)", (json.dumps(payload["rooms"], ensure_ascii=False),))
            if "farm_state" in payload:
                fs = payload.get("farm_state")
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('farm_state_json', ?)", (json.dumps(fs, ensure_ascii=False) if isinstance(fs, dict) else "",))
            if isinstance(payload.get("wallet"), dict):
                w = payload["wallet"]
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_points', ?)", (str(int(w.get("points") or 0)),))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_credits_json', ?)", (json.dumps(w.get("credits") or [], ensure_ascii=False),))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_purchases_json', ?)", (json.dumps(w.get("purchase_history") or [], ensure_ascii=False),))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_highscores_json', ?)", (json.dumps(w.get("high_scores") or {}, ensure_ascii=False),))
                lifetime = w.get("lifetime_earned")
                if lifetime is None:
                    lifetime = w.get("points") or 0
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_lifetime_earned', ?)", (str(int(lifetime or 0)),))
            if isinstance(payload.get("bill_payments"), list):
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('bill_payments_json', ?)", (json.dumps(payload["bill_payments"][:120], ensure_ascii=False),))
        conn.commit()


def sync_active_user_snapshot() -> None:
    """Aktif oturum açmış kayıtlı kullanıcının tüm uygulama + çiftlik + satın alım verilerini hesabına yedekler."""
    if is_guest_context():
        return
    state = load_full_state()
    if is_public():
        uid = (_CURRENT_USER_ID.get() or "").strip()
    else:
        uid = (state.get("active_user_id") or "").strip()
    if not uid:
        return
    with get_disk_conn() as conn:
        row = conn.execute("SELECT purchases_backup_json FROM users WHERE id = ?", (uid,)).fetchone()
        if not row:
            return
        try:
            existing_backup = json.loads(row["purchases_backup_json"] or "[]")
        except Exception:
            existing_backup = []
        known_ids = {c.get("id") for c in existing_backup if isinstance(c, dict)}
        for cr in (state.get("wallet", {}).get("credits") or []):
            if isinstance(cr, dict) and cr.get("id") and cr["id"] not in known_ids:
                existing_backup.insert(0, cr)
                known_ids.add(cr["id"])
        snap_copy = dict(state)
        snap_copy.pop("active_user_id", None)
        conn.execute(
            "UPDATE users SET snapshot_json = ?, purchases_backup_json = ? WHERE id = ?",
            (json.dumps(snap_copy, ensure_ascii=False), json.dumps(existing_backup[:50], ensure_ascii=False), uid),
        )
        conn.commit()
