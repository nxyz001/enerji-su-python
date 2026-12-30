"""
Ev Enerji & Su Analiz Uygulaması — Web Sunucusu
-----------------------------------------------
Çalıştırma (FastAPI kuruluysa):
    uvicorn app:app --reload
veya (FastAPI kurulu olsun ya da olmasın, sıfır paketle de çalışır):
    python app.py
"""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from typing import Optional

import database as db
import server_stdlib as core

if db.is_public():
    # Hesaplar arası veri ayrımı yalnızca server_stdlib.wsgi_app içinde uygulanır.
    raise RuntimeError("Yayın modunda (ENERJI_SU_PUBLIC=1) server_stdlib.wsgi_app kullanın; app.py yalnızca yerel içindir.")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")
os.makedirs(STATIC_DIR, exist_ok=True)

try:
    from fastapi import FastAPI, HTTPException, Query, Request, Response
    from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
    from fastapi.staticfiles import StaticFiles
    from fastapi.templating import Jinja2Templates

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        db.init_db()
        yield

    app = FastAPI(title="Ev Enerji & Su Rehberi (Python)", version="3.0.0", lifespan=lifespan)
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
    templates = Jinja2Templates(directory=TEMPLATES_DIR)

    @app.middleware("http")
    async def guest_session_middleware(request: Request, call_next):
        gid = (request.headers.get("x-guest-id") or request.query_params.get("guest_id") or "").strip() or None
        with db.use_guest_session(gid):
            return await call_next(request)

    @app.get("/", response_class=HTMLResponse)
    def index(request: Request) -> HTMLResponse:
        return templates.TemplateResponse(request, "hub.html")

    @app.get("/panel", response_class=HTMLResponse)
    def panel(request: Request) -> HTMLResponse:
        return templates.TemplateResponse(request, "index.html")

    @app.get("/api/state")
    def get_state(request: Request, month_key: Optional[str] = Query(default=None)) -> JSONResponse:
        tok = (request.headers.get("x-session-token") or "").strip() or None
        return JSONResponse(core.build_state_payload(month_key, tok))

    @app.get("/api/auth/lookup")
    def auth_lookup(identifier: str = Query(default="")) -> JSONResponse:
        return JSONResponse(core.lookup_auth_identifier_logic(identifier))

    @app.post("/api/auth/register")
    async def auth_register(request: Request) -> JSONResponse:
        try:
            gid = (request.headers.get("x-guest-id") or "").strip() or None
            return JSONResponse(core.register_user_logic(await request.json(), promote_guest_id=gid))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/auth/login")
    async def auth_login(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.login_user_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/auth/logout")
    def auth_logout(request: Request) -> JSONResponse:
        tok = (request.headers.get("x-session-token") or "").strip() or None
        return JSONResponse(core.logout_user_logic(tok))

    @app.post("/api/profile/update")
    async def profile_update(request: Request) -> JSONResponse:
        try:
            tok = (request.headers.get("x-session-token") or "").strip() or None
            return JSONResponse(core.update_profile_logic(await request.json(), tok))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/profile/security")
    async def profile_security(request: Request) -> JSONResponse:
        try:
            tok = (request.headers.get("x-session-token") or "").strip() or None
            return JSONResponse(core.update_security_logic(await request.json(), tok))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/profile/account")
    def profile_delete(request: Request) -> JSONResponse:
        try:
            tok = (request.headers.get("x-session-token") or "").strip() or None
            return JSONResponse(core.delete_account_logic(tok))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/purchases/restore")
    def purchases_restore(request: Request) -> JSONResponse:
        try:
            tok = (request.headers.get("x-session-token") or "").strip() or None
            return JSONResponse(core.restore_purchases_logic(tok))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/settings/goals")
    async def save_goals(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_goals_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/records")
    async def save_record(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_record_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/records/{rec_id}")
    def delete_record(rec_id: str) -> JSONResponse:
        with db.get_conn() as conn:
            conn.execute("DELETE FROM records WHERE id = ?", (rec_id,))
            conn.commit()
        return JSONResponse({"status": "ok"})

    @app.post("/api/tariffs")
    async def save_tariff(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_tariff_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/tariffs/{tariff_id}")
    def delete_tariff(tariff_id: str) -> JSONResponse:
        with db.get_conn() as conn:
            conn.execute("DELETE FROM tariffs WHERE id = ?", (tariff_id,))
            for setting_key in ("active_elec_tariff_id", "active_water_tariff_id"):
                row = conn.execute("SELECT value FROM settings WHERE key = ?", (setting_key,)).fetchone()
                if row and row["value"] == tariff_id:
                    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, '')", (setting_key,))
            conn.commit()
        return JSONResponse({"status": "ok"})

    @app.post("/api/settings/active-tariff")
    async def set_active_tariff(request: Request) -> JSONResponse:
        body = await request.json()
        utility = body.get("utility")
        if utility not in ("electricity", "water"):
            raise HTTPException(status_code=400, detail="Geçersiz hizmet türü.")
        key = "active_elec_tariff_id" if utility == "electricity" else "active_water_tariff_id"
        with db.get_conn() as conn:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, (body.get("tariff_id") or "").strip()))
            conn.commit()
        return JSONResponse({"status": "ok"})

    @app.post("/api/appliances")
    async def save_appliance(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_appliance_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/api/appliances/{app_id}")
    def delete_appliance(app_id: str) -> JSONResponse:
        with db.get_conn() as conn:
            conn.execute("DELETE FROM appliances WHERE id = ?", (app_id,))
            conn.commit()
        return JSONResponse({"status": "ok"})

    @app.post("/api/estimate")
    async def estimate_single(request: Request) -> JSONResponse:
        import calculations as calc
        body = await request.json()
        amount = calc.parse_finite_float(body.get("amount"))
        if amount is None or amount < 0:
            raise HTTPException(status_code=400, detail="Tüketim miktarı geçerli ve 0 veya büyük olmalıdır.")
        st = db.load_full_state()
        tariff = next((t for t in st["tariffs"] if t["id"] == body.get("tariff_id")), None)
        return JSONResponse({"estimate": calc.calculate_bill_estimate(amount, tariff), "tariff": tariff})

    @app.post("/api/compare")
    async def compare_regions(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.compare_regions_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/scenarios")
    async def scenario_endpoint(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.scenario_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/wallet/earn")
    async def wallet_earn(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.earn_wallet_points_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/wallet/redeem")
    async def wallet_redeem(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.redeem_wallet_credit_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/api/bills/quote")
    def bills_quote(month_key: str = Query(default="")) -> JSONResponse:
        try:
            if not core.re.fullmatch(r"\d{4}-\d{2}", month_key):
                raise ValueError("Geçersiz fatura dönemi.")
            return JSONResponse({"status": "ok", "quote": core.bill_amount_for(month_key),
                                 "ep_per_tl": core.BILL_EP_PER_TL, "ep_max_share": core.BILL_EP_MAX_SHARE})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/bills/pay")
    async def bills_pay(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.pay_bill_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/rooms")
    async def save_rooms(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_rooms_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/farm/save")
    async def save_farm_state(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.save_farm_state_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/onboarding")
    async def complete_onboarding(request: Request) -> JSONResponse:
        try:
            return JSONResponse(core.complete_onboarding_logic(await request.json()))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/api/demo/clear")
    def clear_demo() -> JSONResponse:
        with db.get_conn() as conn:
            conn.execute("DELETE FROM records")
            conn.execute("DELETE FROM tariffs")
            conn.execute("DELETE FROM appliances")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_demo_mode', '0')")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_elec_tariff_id', '')")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('active_water_tariff_id', '')")
            conn.commit()
        return JSONResponse({"status": "ok"})

    @app.post("/api/demo/reset")
    def reset_demo() -> JSONResponse:
        with db.get_conn() as conn:
            db.seed_demo_data(conn)
        return JSONResponse({"status": "ok"})

    @app.get("/api/export/json")
    def export_json() -> Response:
        return Response(
            content=json.dumps(db.load_full_state(), ensure_ascii=False, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=enerji-su-verileri.json"},
        )

    @app.post("/api/import/json")
    async def import_json(request: Request) -> JSONResponse:
        try:
            payload = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Geçersiz JSON dosyası.") from exc
        if not isinstance(payload, dict) or not any(k in payload for k in ("records", "tariffs", "appliances")):
            raise HTTPException(status_code=400, detail="JSON yedeği records, tariffs veya appliances alanlarını içermelidir.")
        db.import_full_state(payload)
        return JSONResponse({"status": "ok"})

    @app.get("/api/export/csv")
    def export_csv() -> StreamingResponse:
        return StreamingResponse(
            iter([core.build_csv_export()]),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=enerji-su-kayitlar.csv"},
        )

    HAS_FASTAPI = True
except ImportError:
    app = core.wsgi_app
    HAS_FASTAPI = False


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    if HAS_FASTAPI:
        try:
            import uvicorn
            uvicorn.run("app:app", host=host, port=port, reload=False)
        except ImportError:
            core.run_stdlib_server(host, port)
    else:
        core.run_stdlib_server(host, port)
