import asyncio
import sqlite3
from zoneinfo import ZoneInfo

import httpx

from app.main import app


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


def test_fertilizer_preview():
    async def check():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            entry = {"quantity": 5, "price": 28, "stock": 40}
            response = await client.post("/api/preview", json=entry)
            assert response.json() == {"cost": 140, "remaining": 35}
            assert (await client.post("/api/preview", json={**entry, "quantity": 41})).status_code == 409
            assert (await client.post("/api/preview", json={**entry, "quantity": -1})).status_code == 422

    asyncio.run(check())
