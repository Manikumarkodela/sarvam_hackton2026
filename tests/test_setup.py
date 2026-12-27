import asyncio
import sqlite3
from zoneinfo import ZoneInfo

import httpx

from app.main import app


def test_vercel_startup(monkeypatch, tmp_path):
    from api.index import app as vercel_app

    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("KISANMITRA_DB", str(tmp_path / "sample.sqlite3"))

    async def check():
        transport = httpx.ASGITransport(app=vercel_app)
        async with httpx.AsyncClient(transport=transport, base_url="https://test") as client:
            health = await client.get("/api/health")
            assert health.json() == {"status": "ok"}
            ledger = await client.get("/api/farms/test-farm/chilli/rabi-2026")
            assert ledger.status_code == 200
            assert ledger.headers["X-Farm-Storage"] == "temporary"
            assert ledger.json() == {"inventory": [], "history": [], "expenses": 0}

    asyncio.run(check())


def test_health():
    async def request_health():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get("/health")

    response = asyncio.run(request_health())
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_sqlite_and_timezone():
    assert ZoneInfo("Asia/Kolkata").key == "Asia/Kolkata"
    with sqlite3.connect(":memory:") as database:
        assert database.execute("SELECT 1").fetchone() == (1,)
