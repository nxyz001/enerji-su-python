"""Yayın modu (ENERJI_SU_PUBLIC=1): hesapların verileri birbirinden ayrı olmalı."""
import io
import json
import os
import tempfile
import unittest


REC = {
    "month_key": "2030-01", "start_date": "2030-01-01", "end_date": "2030-01-31",
    "elec_input_mode": "direct", "elec_direct_kwh": 321,
    "water_input_mode": "direct", "water_direct_m3": 9,
}


class PublicIsolationTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        os.environ["ENERJI_SU_DB"] = os.path.join(self.tmpdir.name, "main.db")
        os.environ["ENERJI_SU_PUBLIC"] = "1"
        import database as db
        import server_stdlib as core
        for conn in db._GUEST_MEM_DBS.values():
            conn.close()
        db._GUEST_MEM_DBS.clear()
        core._LOGIN_FAILS.clear()
        db.init_db()
        self.db, self.core = db, core

    def tearDown(self):
        os.environ.pop("ENERJI_SU_PUBLIC", None)
        for conn in self.db._GUEST_MEM_DBS.values():
            conn.close()
        self.db._GUEST_MEM_DBS.clear()
        self.tmpdir.cleanup()

    def call(self, method, path, body=None, token=None, guest=None, query=""):
        raw = json.dumps(body).encode("utf-8") if body is not None else b""
        env = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": query,
               "CONTENT_LENGTH": str(len(raw)), "wsgi.input": io.BytesIO(raw)}
        if token:
            env["HTTP_X_SESSION_TOKEN"] = token
        if guest:
            env["HTTP_X_GUEST_ID"] = guest
        out = {}
        data = b"".join(self.core.wsgi_app(env, lambda st, _h: out.setdefault("code", int(st.split()[0]))))
        try:
            return out["code"], json.loads(data.decode("utf-8"))
        except ValueError:
            return out["code"], data

    def register(self, email, guest=None):
        code, res = self.call("POST", "/api/auth/register", guest=guest, body={
            "contact": email, "email": email, "auth_type": "password", "secret": "Gunes2026x"})
        self.assertEqual(code, 200, res)
        return res["token"]

    def months(self, **kw):
        code, st = self.call("GET", "/api/state", **kw)
        self.assertEqual(code, 200)
        return {r["month_key"] for r in st["enriched_records"]}, st

    def test_two_users_do_not_see_each_other(self):
        ta = self.register("a@gmail.com")
        tb = self.register("b@gmail.com")
        code, _ = self.call("POST", "/api/records", body=REC, token=ta)
        self.assertEqual(code, 200)

        a_months, a_state = self.months(token=ta)
        b_months, b_state = self.months(token=tb)
        self.assertIn("2030-01", a_months)
        self.assertNotIn("2030-01", b_months)
        self.assertEqual(a_state["current_user"]["email"], "a@gmail.com")
        self.assertEqual(b_state["current_user"]["email"], "b@gmail.com")

        anon_months, anon_state = self.months()
        self.assertNotIn("2030-01", anon_months)
        self.assertIsNone(anon_state["current_user"])
        self.assertTrue(anon_state["public_mode"])

    def test_anonymous_cannot_write_and_bad_token_is_anonymous(self):
        code, res = self.call("POST", "/api/records", body=REC)
        self.assertEqual(code, 401)
        code, _ = self.call("POST", "/api/records", body=REC, token="tok-sahte")
        self.assertEqual(code, 401)
        code, _ = self.call("GET", "/api/export/json")
        self.assertEqual(code, 401)
        self.assertNotIn("2030-01", self.months()[0])

    def test_data_survives_logout_login(self):
        ta = self.register("a@gmail.com")
        self.call("POST", "/api/records", body=REC, token=ta)
        self.call("POST", "/api/auth/logout", token=ta)
        self.assertNotIn("2030-01", self.months(token=ta)[0])  # eski anahtar artık geçersiz
        code, res = self.call("POST", "/api/auth/login", body={"identifier": "a@gmail.com", "secret": "Gunes2026x"})
        self.assertEqual(code, 200)
        self.assertIn("2030-01", self.months(token=res["token"])[0])

    def test_guest_data_moves_into_new_account_only(self):
        gid = "guest-abc123"
        code, _ = self.call("POST", "/api/records", body=REC, guest=gid)
        self.assertEqual(code, 200)
        ta = self.register("a@gmail.com", guest=gid)
        tb = self.register("b@gmail.com")
        self.assertIn("2030-01", self.months(token=ta)[0])
        self.assertNotIn("2030-01", self.months(token=tb)[0])

    def test_delete_account_removes_its_file(self):
        ta = self.register("a@gmail.com")
        uid = self.months(token=ta)[1]["current_user"]["id"]
        self.assertTrue(self.db.user_db_exists(uid))
        code, _ = self.call("DELETE", "/api/profile/account", token=ta)
        self.assertEqual(code, 200)
        self.assertFalse(self.db.user_db_exists(uid))


if __name__ == "__main__":
    unittest.main()
