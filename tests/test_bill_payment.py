"""Demo fatura ödeme akışı testleri (gerçek para çekilmez)."""
import os
import tempfile
import unittest


class BillPaymentTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        os.environ["ENERJI_SU_DB"] = os.path.join(self.tmpdir.name, "test.db")
        import database as db
        import server_stdlib as core
        db.init_db()
        self.db = db
        self.core = core
        st = core.build_state_payload()
        self.month = st["enriched_records"][0]["month_key"]

    def tearDown(self):
        self.tmpdir.cleanup()

    def card(self, last4="4242", brand="Visa"):
        # Tarayıcı yalnızca kart türü + son 4 haneyi gönderir
        return {"brand": brand, "last4": last4}

    def test_quote_matches_payment_and_ep_discount(self):
        quote = self.core.bill_amount_for(self.month)
        self.assertGreater(quote["total"], 0)
        res = self.core.pay_bill_logic({"month_key": self.month, "use_ep": 100, "card": self.card()})
        r = res["receipt"]
        self.assertEqual(r["total"], quote["total"])
        self.assertEqual(r["ep_used"], 100)
        self.assertAlmostEqual(r["paid"], round(quote["total"] - 10, 2), places=2)
        self.assertEqual(r["method"], "Visa •••• 4242")
        self.assertEqual(res["wallet"]["points"], quote["ep_balance"] - 100)

    def test_double_payment_rejected(self):
        self.core.pay_bill_logic({"month_key": self.month, "card": self.card()})
        with self.assertRaises(ValueError):
            self.core.pay_bill_logic({"month_key": self.month, "card": self.card()})

    def test_card_validation(self):
        bad = [
            {"number": "4242424242424242", "last4": "4242", "brand": "Visa"},  # tam numara gönderilemez
            {"cvc": "123", "last4": "4242"},                                   # CVC gönderilemez
            self.card(last4="42"),                                             # eksik son 4
            self.card(last4="abcd"),
        ]
        for c in bad:
            with self.assertRaises(ValueError):
                self.core.pay_bill_logic({"month_key": self.month, "card": c})
        self.assertEqual(self.db.load_full_state()["bill_payments"], [])

    def test_ep_discount_capped_and_balance_checked(self):
        quote = self.core.bill_amount_for(self.month)
        with self.assertRaises(ValueError):
            self.core.pay_bill_logic({"month_key": self.month, "use_ep": quote["ep_balance"] + 1, "card": self.card()})
        res = self.core.pay_bill_logic({"month_key": self.month, "use_ep": quote["ep_balance"], "card": self.card()})
        max_ep = int(quote["total"] * self.core.BILL_EP_MAX_SHARE * self.core.BILL_EP_PER_TL)
        self.assertLessEqual(res["receipt"]["ep_used"], max_ep)


if __name__ == "__main__":
    unittest.main()
