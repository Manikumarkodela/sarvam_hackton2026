import asyncio
import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

import httpx
import pytest

from app.main import app
from app.db import transaction


BASE = "/api/farms/test-farm/chilli/rabi-2026"


@pytest.fixture
def api(tmp_path, monkeypatch):
    monkeypatch.setenv("KISANMITRA_DB", str(tmp_path / "ledger.sqlite3"))
    with transaction("test-farm", "chilli", "rabi-2026") as (db, scope):
        db.execute("INSERT INTO inventory VALUES(?, 'urea', 40, 'kg', 28)", (scope,))
        for amount in (280, 2400, 1250, 1600):
            activity = db.execute(
                "INSERT INTO activities(scope,date,type,item,quantity,unit) VALUES(?, '2026-01-01', 'labor', 'work', 1, 'day')",
                (scope,),
            )
            db.execute("INSERT INTO expenses VALUES(?,?)", (activity.lastrowid, amount))

    async def request(method, path=BASE, **kwargs):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            return await client.request(method, path, **kwargs)
    return request


async def proposal(api, qty=5, **extra):
    return await api("POST", BASE + "/preview",
                     json={"item": "urea", "quantity": qty, "entry_date": "today", **extra})


def decision(p, action):
    return BASE + "/proposals/" + p.json()["id"] + "/" + action


def test_delete_farm_all_seasons_and_isolation(api, tmp_path):
    async def check():
        path = "/api/farms/test-farm/delete"
        body = {"confirmed": True, "crops": ["chilli", "rice"]}
        await api("PUT", BASE + "/stock-limit", json={"item": "urea", "threshold": 10})
        entry = await proposal(api)
        await api("POST", decision(entry, "confirm"))
        await api("POST", decision(entry, "undo"))
        await proposal(api)
        for farm, crop, season in [
            ("test-farm", "chilli", "previous"),
            ("test-farm", "rice", "current"),
            ("test-farm", "cotton", "current"),
            ("other-farm", "chilli", "current"),
        ]:
            with transaction(farm, crop, season) as (db, scope):
                db.execute("INSERT INTO inventory VALUES(?, 'urea', 40, 'kg', 28)", (scope,))
        assert (await api("POST", path, json=dict(body, confirmed=False))).status_code == 422
        assert (await api("POST", path, json=dict(body, crops=[]))).status_code == 422
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            db.execute("""CREATE TRIGGER fail_delete BEFORE DELETE ON scopes
                WHEN OLD.crop='rice' BEGIN SELECT RAISE(ABORT, 'failure'); END""")
        with pytest.raises(sqlite3.IntegrityError):
            await api("POST", path, json=body)
        assert (await api("GET")).json()["expenses"] > 0
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            db.execute("DROP TRIGGER fail_delete")
        for _ in range(2):
            assert (await api("POST", path, json=body)).status_code == 204
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            assert set(db.execute("SELECT farm,crop FROM scopes")) == {
                ("test-farm", "cotton"), ("other-farm", "chilli")
            }
            assert db.execute("SELECT count(*) FROM inventory").fetchone()[0] == 2
            for table in ("activities", "expenses", "stock_limits", "proposals", "undone_proposals"):
                assert db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == 0
    asyncio.run(check())


def test_blank_farm_and_opening_stock(api):
    async def check():
        path = BASE.replace("test-farm", "new-farm")
        assert (await api("GET", path)).json() == {"inventory": [], "history": [], "expenses": 0}
        stock = {"category": "fertilizer", "item": "urea", "unit": "kg", "quantity": 40, "price": 28}
        result = await api("POST", path + "/opening-stock", json=stock)
        assert result.json()["expenses"] == 0
        assert result.json()["inventory"][0]["quantity"] == 40
        assert (await api("POST", path + "/opening-stock", json=stock)).status_code == 409
        assert (await api("GET", path)).json() == result.json()
    asyncio.run(check())


def test_save_survives_new_connection(api):
    async def check():
        initial = (await api("GET")).json()
        assert initial["expenses"] == 5530
        assert len(initial["history"]) == 4
        p = await proposal(api)
        assert p.json()["cost"] == 140 and p.json()["remaining"] == 35
        assert p.json()["date"] == datetime.now(ZoneInfo("Asia/Kolkata")).date().isoformat()
        assert initial == (await api("GET")).json()
        saved = await api("POST", decision(p, "confirm"))
        data = (await api("GET")).json()
        assert saved.json() == data
        assert data["expenses"] == 5670 and data["inventory"][0]["quantity"] == 35
        assert len(data["history"]) == 5 and data["history"][0]["cost"] == 140
    asyncio.run(check())


def test_fertilizer_application_date(api, monkeypatch):
    monkeypatch.setattr("app.tools.today", lambda: datetime(2026, 1, 2).date())

    async def check():
        assert (await proposal(api, entry_date="2026-01-03")).status_code == 422
        p = await proposal(api, entry_date="2026-01-01")
        assert p.json()["date"] == "2026-01-01"
        await api("POST", decision(p, "confirm"))
        history = (await api("GET")).json()["history"]
        assert history[0]["date"] == "2026-01-01"
        assert history[0]["item"] == "urea"
    asyncio.run(check())


def test_labor_review_and_confirmation(api):
    async def check():
        before = (await api("GET")).json()
        body = {"workers": 3, "wage": 450, "entry_date": "2026-01-01"}
        path = BASE + "/labor/preview"
        assert (await api("POST", path, json={**body, "wage": None})).status_code == 422
        draft = await api("POST", path, json=body)
        assert draft.json()["cost"] == 1350
        assert (await api("POST", decision(draft, "cancel"))).json() == before
        draft = await api("POST", path, json=body)
        saved = (await api("POST", decision(draft, "confirm"))).json()
        assert saved["expenses"] == before["expenses"] + 1350
        assert saved["inventory"] == before["inventory"]
        assert (await api("POST", decision(draft, "confirm"))).json() == saved
    asyncio.run(check())


def test_cancel_then_confirm(api):
    async def check():
        before = (await api("GET")).json()
        p = await proposal(api)
        assert (await api("POST", decision(p, "cancel"))).json() == before
        assert (await api("POST", decision(p, "confirm"))).status_code == 409
        assert (await api("GET")).json() == before
    asyncio.run(check())


def test_parallel_repeated_confirm(api):
    async def check():
        path = decision(await proposal(api), "confirm")
        replies = await asyncio.gather(api("POST", path), api("POST", path))
        assert replies[0].json() == replies[1].json()
        data = (await api("GET")).json()
        assert (len(data["history"]), data["expenses"], data["inventory"][0]["quantity"]) == (5, 5670, 35)
    asyncio.run(check())


def test_insufficient_stock_at_preview_and_confirm(api):
    async def check():
        assert (await proposal(api, 41)).status_code == 409
        a, b = await proposal(api, 30), await proposal(api, 30)
        results = await asyncio.gather(*(api("POST", decision(p, "confirm")) for p in [a, b]))
        assert sorted(r.status_code for r in results) == [200, 409]
        data = (await api("GET")).json()
        assert (data["inventory"][0]["quantity"], len(data["history"]), data["expenses"]) == (10, 5, 6370)
    asyncio.run(check())


def test_scope_and_input_validation(api):
    async def check():
        p = await proposal(api)
        for other in [BASE.replace("test-farm", "other"), BASE.replace("chilli","rice"),
                      BASE.replace("2026","2027")]:
            assert (await api("POST", decision(p, "confirm").replace(BASE,other))).status_code == 404
        assert (await api("GET", BASE.replace("chilli","rice"))).json()["history"] == []
        for override in [{"price": 1}, {"stock": 999}, {"quantity": -1}, {"quantity": 0}]:
            assert (await proposal(api, **override)).status_code == 422
    asyncio.run(check())


def test_restock_and_reprice(api):
    async def run():
        path = BASE + "/stock-update"
        update = dict(item="urea", expected_quantity=40, expected_price=28, added=10, price=30)
        before = (await api("GET")).json()
        assert (await api("POST", path + "/preview", json=update)).json() == {"quantity": 50, "price": 30}
        assert (await api("GET")).json() == before
        assert (await api("PUT", path, json=dict(update, added=-1))).status_code == 422
        pending = await proposal(api)
        saved = (await api("PUT", path, json=update)).json()
        assert saved["inventory"][0]["quantity"] == 50
        assert saved["history"] == before["history"]
        assert saved["expenses"] == before["expenses"]
        assert (await api("PUT", path, json=update)).status_code == 409
        assert (await api("POST", decision(pending, "confirm"))).status_code == 409
        assert (await proposal(api)).json()["cost"] == 150
        correction = dict(update, expected_quantity=50, expected_price=30, added=0, price=25)
        assert (await api("PUT", path, json=correction)).json()["inventory"][0]["price"] == 25
    asyncio.run(run())


def test_price_change_requires_fresh_review(api, tmp_path):
    async def check():
        p = await proposal(api)
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as conn:
            conn.execute("UPDATE inventory SET price=30")
        assert (await api("POST", decision(p, "confirm"))).status_code == 409
        assert (await api("GET")).json()["expenses"] == 5530
        assert (await proposal(api)).json()["cost"] == 150
    asyncio.run(check())


def test_expense_failure_rolls_back_activity_and_stock(api, tmp_path):
    async def check():
        initial = (await api("GET")).json()
        p = await proposal(api)
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            db.execute("""CREATE TRIGGER fail_expense BEFORE INSERT ON expenses
                          BEGIN SELECT RAISE(ABORT, 'forced failure'); END""")
        with pytest.raises(sqlite3.IntegrityError):
            await api("POST", decision(p, "confirm"))
        assert (await api("GET")).json() == initial
    asyncio.run(check())

def test_undo_latest_by_save_order_and_retry(api):
    async def check():
        original = (await api("GET")).json()
        first = await proposal(api)
        saved = (await api("POST", decision(first, "confirm"))).json()
        second = await proposal(api, 2, entry_date="2025-12-01")
        assert (await api("POST", decision(second, "undo"))).status_code == 409
        await api("POST", decision(second, "confirm"))
        assert (await api("POST", decision(first, "undo"))).status_code == 409
        path = decision(second, "undo")
        assert (await api("POST", path.replace("chilli", "rice"))).status_code == 404
        responses = await asyncio.gather(api("POST", path), api("POST", path))
        assert all(response.json() == saved for response in responses)
        assert (await api("POST", decision(second, "confirm"))).status_code == 409
        assert (await api("POST", decision(first, "undo"))).json() == original
        assert (await api("GET")).json() == original
    asyncio.run(check())


def test_undo_rolls_back_on_failure(api, tmp_path):
    async def check():
        p = await proposal(api)
        saved = (await api("POST", decision(p, "confirm"))).json()
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            db.execute("""CREATE TRIGGER fail_undo BEFORE DELETE ON activities
                          BEGIN SELECT RAISE(ABORT, 'forced failure'); END""")
        with pytest.raises(sqlite3.IntegrityError):
            await api("POST", decision(p, "undo"))
        assert (await api("GET")).json() == saved
        with sqlite3.connect(tmp_path / "ledger.sqlite3") as db:
            db.execute("DROP TRIGGER fail_undo")
        assert (await api("POST", decision(p, "undo"))).status_code == 200
    asyncio.run(check())


def test_undo_wages_and_stock_threshold(api):
    async def check():
        path = BASE + "/stock-limit"
        for invalid in [0, -1, 1.5, True]:
            assert (await api("PUT", path, json={"item": "urea", "threshold": invalid})).status_code == 422
        assert (await api("PUT", path, json={"item": "unknown", "threshold": 10})).status_code == 404
        before = (await api("PUT", path, json={"item": "Urea", "threshold": 36})).json()
        assert before["inventory"][0]["threshold"] == 36
        p = await api("POST", BASE + "/labor/preview", json={"workers": 3, "wage": 450, "entry_date": "2026-01-01"})
        await api("POST", decision(p, "confirm"))
        assert (await api("POST", decision(p, "undo"))).json() == before
        cleared = await api("PUT", path, json={"item": "urea", "threshold": None})
        assert cleared.json()["inventory"][0]["threshold"] is None
    asyncio.run(check())


def test_separate_products(api):
    async def check():
        for name, category, unit in [("DAP", "fertilizer", "kg"), ("Weed control", "herbicide", "L")]:
            result = await api("POST", BASE + "/opening-stock", json={
                "item": name, "category": category, "unit": unit, "quantity": 10, "price": 50
            })
            assert result.status_code == 200
        assert (await proposal(api, item="weed control")).status_code == 422
        draft = await proposal(api, item="DAP")
        saved = (await api("POST", decision(draft, "confirm"))).json()
        assert saved["expenses"] == 5780
        assert {row["item"]: row["quantity"] for row in saved["inventory"]} == {
            "urea": 40, "dap": 5, "weed control": 10
        }
    asyncio.run(check())
