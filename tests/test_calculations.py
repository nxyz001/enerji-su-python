import os
import tempfile
import unittest

import calculations as calc


class TestCalculations(unittest.TestCase):
    def test_meter_consumption(self):
        rec = {"elec_input_mode": "meter", "elec_start": 1000, "elec_end": 1250}
        res = calc.resolve_consumption_value(rec, "electricity")
        self.assertEqual(res["value"], 250.0)
        self.assertIsNone(res["error"])

    def test_invalid_meter_regression_and_nan(self):
        rec = {"elec_input_mode": "meter", "elec_start": 1250, "elec_end": 1000}
        res = calc.resolve_consumption_value(rec, "electricity")
        self.assertIsNone(res["value"])
        self.assertIsNotNone(res["error"])

        nan_rec = {"elec_input_mode": "direct", "elec_direct_kwh": float("nan")}
        nan_res = calc.resolve_consumption_value(nan_rec, "electricity")
        self.assertIsNone(nan_res["value"])
        self.assertIsNotNone(nan_res["error"])

    def test_tiered_billing_and_fixed_fee_not_multiplied(self):
        tariff = {
            "currency": "TRY",
            "pricing_mode": "tiered",
            "tiers": [
                {"label": "1. Kademe", "up_to": 240, "unit_price": 2.0},
                {"label": "2. Kademe", "up_to": None, "unit_price": 3.0},
            ],
            "fixed_fee": 25.0,
            "extra_fees": [{"name": "KDV", "type": "percent_subtotal", "value": 10}],
            "valid_from": "2026-01-01",
            "valid_to": "2026-12-31",
            "source_url": "https://ornek.example",
        }
        res = calc.calculate_bill_estimate(285, tariff, ref_date="2026-06-01")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["breakdown"]["energy_cost"], 615.0)
        self.assertEqual(res["breakdown"]["fixed_fee"], 25.0)
        self.assertEqual(res["total"], 704.0)
        self.assertEqual(res["active_tier"], 2)
        self.assertFalse(res["is_expired"])

    def test_expired_tariff_warning_and_url_safety(self):
        self.assertTrue(calc.is_safe_http_url("https://epdk.gov.tr"))
        self.assertFalse(calc.is_safe_http_url("javascript:alert(1)"))
        self.assertTrue(calc.is_valid_iso_date("2026-02-28"))
        self.assertFalse(calc.is_valid_iso_date("2026-02-30"))

        tariff = {
            "currency": "TRY",
            "pricing_mode": "flat",
            "flat_unit_price": 2.5,
            "valid_from": "2025-01-01",
            "valid_to": "2025-12-31",
        }
        res = calc.calculate_bill_estimate(100, tariff, ref_date="2026-06-01")
        self.assertTrue(res["is_expired"])
        self.assertTrue(any("dolmuş" in n for n in res["uncertainty_notes"]))

    def test_time_of_use_billing(self):
        tariff = {
            "currency": "TRY",
            "pricing_mode": "tou",
            "time_slots": [
                {"name": "Gündüz", "share_percent": 50, "unit_price": 2.0},
                {"name": "Gece", "share_percent": 50, "unit_price": 1.0},
            ],
            "fixed_fee": 10.0,
            "extra_fees": [],
        }
        res = calc.calculate_bill_estimate(200, tariff)
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["breakdown"]["energy_cost"], 300.0)
        self.assertEqual(res["total"], 310.0)

    def test_appliance_electricity_water_and_meter_diff(self):
        kwh = calc.calculate_appliance_electricity(1500, 2, 10)
        self.assertEqual(kwh, 30.0)
        water = calc.calculate_appliance_water(50, 2, "daily")
        self.assertEqual(water["liters"], 3000.0)
        self.assertEqual(water["m3"], 3.0)

        diff = calc.compare_appliances_with_meter(250, 180)
        self.assertEqual(diff["diff"], 70.0)
        self.assertEqual(diff["status"], "untracked")

    def test_physics_insights_and_scenario_tier_drop(self):
        phys = calc.build_physics_insights(240, 12, period_days=30)
        self.assertEqual(phys["electricity"]["megajoules"], 864.0)
        self.assertEqual(phys["water"]["liters"], 12000.0)

        tariff = {
            "currency": "TRY",
            "pricing_mode": "tiered",
            "tiers": [
                {"label": "1. Kademe", "up_to": 240, "unit_price": 2.0},
                {"label": "2. Kademe", "up_to": None, "unit_price": 3.5},
            ],
            "fixed_fee": 20.0,
            "extra_fees": [],
        }
        scen = calc.run_scenario_analysis(280, -20, tariff)
        self.assertEqual(scen["status"], "ok")
        self.assertEqual(scen["new_consumption"], 224.0)
        self.assertGreater(scen["monthly_savings"], 0)
        self.assertIn("1. kademeye düşüyorsun", scen["tier_change_note"])

    def test_mom_and_yoy_comparisons(self):
        dummy_est = {"status": "ok", "total": 500.0, "currency": "TRY"}
        records = [
            {"month_key": "2025-11", "elec_kwh": 200.0, "water_m3": 10.0, "actual_elec_bill": 500, "actual_water_bill": 250, "elec_estimate": dummy_est, "water_estimate": dummy_est},
            {"month_key": "2026-10", "elec_kwh": 250.0, "water_m3": 11.0, "actual_elec_bill": 650, "actual_water_bill": 300, "elec_estimate": dummy_est, "water_estimate": dummy_est},
            {"month_key": "2026-11", "elec_kwh": 300.0, "water_m3": 12.0, "actual_elec_bill": 750, "actual_water_bill": "", "elec_estimate": dummy_est, "water_estimate": dummy_est},
        ]
        cmps = calc.calculate_period_comparisons(records)
        nov = cmps["2026-11"]
        self.assertEqual(nov["mom"]["elec_consumption"]["diff"], 50.0)
        self.assertEqual(nov["yoy"]["elec_consumption"]["diff"], 100.0)
        self.assertEqual(nov["mom"]["elec_actual_bill"]["diff"], 100.0)
        self.assertFalse(nov["mom"]["water_actual_bill"]["available"])


class TestWebAPIEndpoints(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        os.environ["ENERJI_SU_DB"] = os.path.join(self.tmpdir.name, "test.db")
        import database as db
        import server_stdlib as core
        db.init_db()
        self.core = core

    def tearDown(self):
        self.tmpdir.cleanup()

    def _call(self, method: str, path: str, query: str = "", body=None, headers=None):
        import io
        import json
        raw = json.dumps(body).encode("utf-8") if body is not None else b""
        env = {
            "REQUEST_METHOD": method,
            "PATH_INFO": path,
            "QUERY_STRING": query,
            "CONTENT_LENGTH": str(len(raw)),
            "wsgi.input": io.BytesIO(raw),
        }
        if headers:
            for hk, hv in headers.items():
                wsgi_key = "HTTP_" + hk.upper().replace("-", "_")
                env[wsgi_key] = str(hv)
        status_holder = {}
        def sr(st, _hdrs):
            status_holder["code"] = int(st.split()[0])
        chunks = self.core.wsgi_app(env, sr)
        raw_out = b"".join(chunks)
        return status_holder["code"], raw_out

    def test_state_and_crud_flow(self):
        import json
        code, raw = self._call("GET", "/api/state")
        self.assertEqual(code, 200)
        data = json.loads(raw.decode("utf-8"))
        self.assertGreaterEqual(len(data["enriched_records"]), 4)
        self.assertIn("comparisons", data["enriched_records"][0])
        self.assertIn("physics", data["enriched_records"][0])
        self.assertIn("appliances_elec", data)

        # Geçersiz sayaç reddi
        code, _ = self._call("POST", "/api/records", body={
            "month_key": "2026-12",
            "elec_input_mode": "meter", "elec_start": 500, "elec_end": 400,
            "water_input_mode": "direct", "water_direct_m3": 10,
        })
        self.assertEqual(code, 400)

        # Geçerli kayıt ekleme
        code, _ = self._call("POST", "/api/records", body={
            "month_key": "2026-12", "start_date": "2026-12-01", "end_date": "2026-12-31",
            "elec_input_mode": "meter", "elec_start": 12895, "elec_end": 13155,
            "actual_elec_bill": 710,
            "water_input_mode": "meter", "water_start": 446, "water_end": 457,
        })
        self.assertEqual(code, 200)

        # Güvensiz URL tarife reddi
        code, _ = self._call("POST", "/api/tariffs", body={
            "name": "XSS Test", "utility": "electricity", "country": "Türkiye",
            "currency": "TRY", "pricing_mode": "flat", "flat_unit_price": 2.5,
            "source_url": "javascript:alert(1)",
        })
        self.assertEqual(code, 400)

        # Bölge kıyaslama para birimi ayrımı
        code, raw = self._call("POST", "/api/compare", body={"utility": "electricity", "amount": 250})
        self.assertEqual(code, 200)
        self.assertTrue(json.loads(raw.decode("utf-8"))["has_mixed_currencies"])

        # Senaryo uç noktası
        code, raw = self._call("POST", "/api/scenarios", body={"month_key": "2026-11", "elec_pct": -20, "water_pct": -15})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(raw.decode("utf-8"))["electricity"]["status"], "ok")

        # CSV ve JSON export
        code, csv_raw = self._call("GET", "/api/export/csv")
        self.assertEqual(code, 200)
        self.assertIn("Elektrik_kWh", csv_raw.decode("utf-8"))

        code, json_raw = self._call("GET", "/api/export/json")
        self.assertEqual(code, 200)
        exported = json.loads(json_raw.decode("utf-8"))
        code, _ = self._call("POST", "/api/import/json", body=exported)
        self.assertEqual(code, 200)

        # Yeni oyun puan kazanma (eco_farm & brick_breaker) ve haftalık kredi dönüştürme
        code, earn_raw = self._call("POST", "/api/wallet/earn", body={"game": "eco_farm", "points": 60, "score": 120})
        self.assertEqual(code, 200)
        self.assertGreaterEqual(json.loads(earn_raw.decode("utf-8"))["wallet"]["points"], 60)

        code, earn_brick = self._call("POST", "/api/wallet/earn", body={"game": "brick_breaker", "points": 45, "score": 320})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(earn_brick.decode("utf-8"))["wallet"]["high_scores"]["brick_breaker"], 320)

        code, red_raw = self._call("POST", "/api/wallet/redeem", body={"plan": "weekly"})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(red_raw.decode("utf-8"))["credit"]["plan"], "weekly")

        # Oda yönetimi ve odalı cihaz kaydı
        code, rooms_raw = self._call("POST", "/api/rooms", body={"rooms": ["Salon", "Mutfak", "Banyo", "Çalışma Odası"]})
        self.assertEqual(code, 200)
        room_names = [r["name"] for r in json.loads(rooms_raw.decode("utf-8"))["rooms"]]
        self.assertIn("Çalışma Odası", room_names)

        code, _ = self._call("POST", "/api/appliances", body={
            "utility": "electricity", "name": "Masaüstü PC", "room": "Çalışma Odası",
            "power_watts": 280, "hours_per_day": 4, "days_per_month": 25,
        })
        self.assertEqual(code, 200)

        # Çiftlik kaydı
        code, farm_raw = self._call("POST", "/api/farm/save", body={"farm_state": {"level": 2, "xp": 110, "coins": 240}})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(farm_raw.decode("utf-8"))["farm_state"]["level"], 2)

        # Başlangıç onboarding (custom ve demo)
        code, ob_custom = self._call("POST", "/api/onboarding", body={"mode": "custom", "elec_kwh": 215, "water_m3": 9.5})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(ob_custom.decode("utf-8"))["mode"], "custom")

        code, st_after = self._call("GET", "/api/state")
        st_parsed = json.loads(st_after.decode("utf-8"))
        self.assertTrue(st_parsed["onboarding_completed"])
        self.assertEqual(st_parsed["enriched_records"][0]["elec_kwh"], 215.0)

        code, ob_demo = self._call("POST", "/api/onboarding", body={"mode": "demo"})
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(ob_demo.decode("utf-8"))["mode"], "demo")

    def test_auth_pin_pattern_guest_isolation_and_restore_purchases(self):
        import json
        import database as db

        # 1. İsteğe bağlı isim/soyisim + Gmail & Telefon + 4 haneli PIN ile kayıt
        code, reg1_raw = self._call("POST", "/api/auth/register", body={
            "first_name": "",
            "last_name": "",
            "email": "deniz.enerji@gmail.com",
            "phone": "0555 123 45 67",
            "auth_type": "pin",
            "secret": "4821",
            "remember_me": True,
            "onboarding_mode": "custom",
            "elec_kwh": 195,
            "water_m3": 8.5,
        })
        self.assertEqual(code, 200)
        reg1 = json.loads(reg1_raw.decode("utf-8"))
        tok1 = reg1["token"]
        self.assertEqual(reg1["user"]["auth_type"], "pin")
        hdr1 = {"X-Session-Token": tok1}

        # User 1 çiftliğini büyütür (v3 izometrik çiftlik) ve EP kazanıp Haftalık Plus satın alır
        code, _ = self._call("POST", "/api/farm/save", headers=hdr1, body={
            "farm_state": {"version": 3, "level": 4, "xp": 55, "coins": 980, "plots": [{"c": 7, "r": 11, "crop": "lavender"}], "buildings": [{"type": "hydro_dam", "c": 9, "r": 1}]}
        })
        self.assertEqual(code, 200)
        code, _ = self._call("POST", "/api/wallet/earn", headers=hdr1, body={"game": "eco_farm", "points": 120, "score": 450})
        self.assertEqual(code, 200)
        code, red_raw = self._call("POST", "/api/wallet/redeem", headers=hdr1, body={"plan": "weekly"})
        self.assertEqual(code, 200)
        tx_id = json.loads(red_raw.decode("utf-8"))["credit"]["tx_id"]
        self.assertTrue(tx_id.startswith("TX-"))

        # 2. User 1 çıkış yapar; User 2 eğlenceli ŞEKİL (pattern) kilidi ile kayıt olur
        code, _ = self._call("POST", "/api/auth/logout", headers=hdr1)
        self.assertEqual(code, 200)

        code, reg2_raw = self._call("POST", "/api/auth/register", body={
            "first_name": "Ece",
            "last_name": "Kaya",
            "email": "ece.vadi@gmail.com",
            "phone": "05329876543",
            "auth_type": "pattern",
            "secret": "0-4-7-8-5",
            "remember_me": True,
        })
        self.assertEqual(code, 200)
        tok2 = json.loads(reg2_raw.decode("utf-8"))["token"]
        self._call("POST", "/api/farm/save", headers={"X-Session-Token": tok2}, body={"farm_state": {"version": 3, "level": 1, "coins": 111, "plots": [], "buildings": []}})

        # Lookup kontrolü
        code, lk_raw = self._call("GET", "/api/auth/lookup", query="identifier=ece.vadi@gmail.com")
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(lk_raw.decode("utf-8"))["auth_type"], "pattern")

        # 3. Misafir Modu izolasyonu (X-Guest-Id kalıcı veritabanını asla değiştirmez!)
        guest_hdr = {"X-Guest-Id": "guest-ephemeral-99"}
        code, _ = self._call("POST", "/api/farm/save", headers=guest_hdr, body={"farm_state": {"version": 3, "level": 9, "coins": 9999, "plots": [], "buildings": []}})
        self.assertEqual(code, 200)
        # Misafir satın alım geri yükleyemez
        code, _ = self._call("POST", "/api/purchases/restore", headers=guest_hdr)
        self.assertEqual(code, 400)

        # 4. User 1 telefon numarası ve 4 haneli PIN ile tekrar giriş yapar -> tüm çiftliği ve aboneliği eksiksiz geri gelir!
        code, bad_login = self._call("POST", "/api/auth/login", body={"identifier": "05551234567", "secret": "0000"})
        self.assertEqual(code, 400)

        code, lg1_raw = self._call("POST", "/api/auth/login", body={"identifier": "0555 123 45 67", "secret": "4821"})
        self.assertEqual(code, 200)
        new_tok1 = json.loads(lg1_raw.decode("utf-8"))["token"]
        hdr1_new = {"X-Session-Token": new_tok1}

        code, st1_raw = self._call("GET", "/api/state", headers=hdr1_new)
        st1 = json.loads(st1_raw.decode("utf-8"))
        self.assertEqual(st1["farm_state"]["level"], 4)
        self.assertEqual(st1["farm_state"]["coins"], 980)
        self.assertEqual(st1["enriched_records"][0]["elec_kwh"], 195.0)
        self.assertEqual(len(st1["wallet"]["credits"]), 1)

        # 5. Satın Alımları Geri Yükle (aktif kredi silinse bile hesap yedeğinden geri yükler!)
        with db.get_disk_conn() as conn:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('wallet_credits_json', '[]')")
            conn.commit()
        code, rest_raw = self._call("POST", "/api/purchases/restore", headers=hdr1_new)
        self.assertEqual(code, 200)
        rest = json.loads(rest_raw.decode("utf-8"))
        self.assertEqual(rest["restored_count"], 1)
        self.assertEqual(len(rest["wallet"]["credits"]), 1)

        # 6. Profil bildirim güncelleme ve PIN -> Şekil kilidi değiştirme
        code, up_raw = self._call("POST", "/api/profile/update", headers=hdr1_new, body={
            "first_name": "Deniz",
            "notifications": {"email_updates": True, "sms_alerts": False},
        })
        self.assertEqual(code, 200)
        self.assertFalse(json.loads(up_raw.decode("utf-8"))["user"]["notifications"]["sms_alerts"])

        code, sec_raw = self._call("POST", "/api/profile/security", headers=hdr1_new, body={
            "auth_type": "pattern",
            "new_secret": "1-4-6-7",
        })
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(sec_raw.decode("utf-8"))["user"]["auth_type"], "pattern")

    def test_hub_panel_routes_and_flexible_registration(self):
        import json

        code, hub_raw = self._call("GET", "/")
        self.assertEqual(code, 200)
        hub_html = hub_raw.decode("utf-8")
        self.assertIn("Giriş Yap", hub_html)
        self.assertIn("Kayıt Ol", hub_html)
        self.assertIn("Misafir Olarak Devam Et", hub_html)
        self.assertIn('href="/panel"', hub_html)
        self.assertNotIn("<iframe", hub_html)

        code, panel_raw = self._call("GET", "/panel")
        self.assertEqual(code, 200)
        panel_html = panel_raw.decode("utf-8")
        self.assertNotIn("← Ana Ekran", panel_html)
        self.assertIn("/static/floorplan.js", panel_html)
        self.assertIn('id="header-brand-home"', panel_html)

        # Email-only registration
        code, r_email = self._call("POST", "/api/auth/register", body={
            "email": "sadece.eposta@gmail.com",
            "auth_type": "pin",
            "secret": "1357",
        })
        self.assertEqual(code, 200)
        u_email = json.loads(r_email.decode("utf-8"))["user"]
        self.assertEqual(u_email["email"], "sadece.eposta@gmail.com")
        self.assertEqual(u_email["phone"], "")

        # Phone-only registration
        code, r_phone = self._call("POST", "/api/auth/register", body={
            "phone": "0542 111 22 33",
            "auth_type": "pin",
            "secret": "2468",
        })
        self.assertEqual(code, 200)
        u_phone = json.loads(r_phone.decode("utf-8"))["user"]
        self.assertEqual(u_phone["email"], "")
        self.assertEqual(u_phone["phone"], "05421112233")

        # Single 'contact' field auto-detecting email vs phone
        code, r_c_email = self._call("POST", "/api/auth/register", body={
            "contact": "tek.alan@gmail.com",
            "auth_type": "pin",
            "secret": "1122",
        })
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(r_c_email.decode("utf-8"))["user"]["email"], "tek.alan@gmail.com")

        code, r_c_phone = self._call("POST", "/api/auth/register", body={
            "contact": "0533 444 55 66",
            "auth_type": "pin",
            "secret": "3344",
        })
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(r_c_phone.decode("utf-8"))["user"]["phone"], "05334445566")

        # Reject invalid/empty contact
        code, _ = self._call("POST", "/api/auth/register", body={
            "contact": "123",
            "auth_type": "pin",
            "secret": "3344",
        })
        self.assertEqual(code, 400)


if __name__ == "__main__":
    unittest.main()
