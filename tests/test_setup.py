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
