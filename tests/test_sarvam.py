import asyncio
from unittest.mock import AsyncMock

import httpx

from app import sarvam
from app.main import app


def test_assistant_routes(monkeypatch):
    service = AsyncMock(side_effect=[
        {"transcript": "నా ఖర్చు ఎంత?"},
        {"choices": [{"message": {"tool_calls": [{"function": {
            "name": "route", "arguments": '{"intent":"spend"}'
        }}]}}]},
        {"audios": ["encoded"]},
    ])
    monkeypatch.setattr(sarvam, "call", service)

    async def check():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            clip = await client.post("/api/assistant/transcribe?language=te-IN", content=b"test",
                                     headers={"content-type": "audio/webm"})
            message = {"text": clip.json()["text"], "language": "te-IN"}
            action = await client.post("/api/assistant/intent", json=message)
            assert action.json()["intent"] == "spend"
            speech = await client.post("/api/assistant/speak", json=message)
            assert speech.json()["audio"] == "encoded"
            assert service.await_args_list[0].kwargs["data"]["language_code"] == "te-IN"
            assert service.await_args_list[2].kwargs["json"]["language_code"] == "te-IN"

    asyncio.run(check())
