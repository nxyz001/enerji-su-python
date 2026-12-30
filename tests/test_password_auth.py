import os
import tempfile
import unittest

import database as db
import server_stdlib as srv


class PasswordAuthTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._old_env = os.environ.get("ENERJI_SU_DB")
        os.environ["ENERJI_SU_DB"] = os.path.join(self._tmp.name, "t.db")
        db.init_db()
        srv._LOGIN_FAILS.clear()

    def tearDown(self):
        if self._old_env is None:
            os.environ.pop("ENERJI_SU_DB", None)
        else:
            os.environ["ENERJI_SU_DB"] = self._old_env
        self._tmp.cleanup()

    def _register(self, secret="Gunes2026x"):
        return srv.register_user_logic({
            "contact": "deneme@gmail.com", "email": "deneme@gmail.com",
            "first_name": "Deniz", "auth_type": "password", "secret": secret,
        })

    def test_weak_passwords_rejected(self):
        for bad in ["kisa1", "sadeceharfler", "1234567890"]:
            with self.assertRaises(ValueError):
                srv._validate_secret("password", bad)
        self.assertEqual(srv._validate_secret("password", "Gunes2026x"), "Gunes2026x")

    def test_register_and_login_with_password(self):
        reg = self._register()
        self.assertEqual(reg["user"]["auth_type"], "password")
        res = srv.login_user_logic({"identifier": "deneme@gmail.com", "secret": "Gunes2026x"})
        self.assertTrue(res["token"])
        with self.assertRaises(ValueError):
            srv.login_user_logic({"identifier": "deneme@gmail.com", "secret": "yanlis12345"})

    def test_lockout_after_repeated_failures(self):
        self._register()
        for _ in range(srv.LOGIN_MAX_FAILS):
            with self.assertRaises(ValueError):
                srv.login_user_logic({"identifier": "deneme@gmail.com", "secret": "yanlis12345"})
        with self.assertRaises(ValueError) as ctx:
            srv.login_user_logic({"identifier": "deneme@gmail.com", "secret": "Gunes2026x"})
        self.assertIn("Çok fazla", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
