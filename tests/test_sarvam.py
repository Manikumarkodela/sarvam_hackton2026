import asyncio
import json
from unittest.mock import AsyncMock

import httpx
from fastapi.testclient import TestClient

from app import sarvam
from app.main import app


def test_long_stream(monkeypatch):
    sent = []

    class Stream:
        async def __aenter__(self):
            self.ended = asyncio.Event()
            return self

        async def __aexit__(self, *args):
            pass

        async def send(self, data):
            sent.append(data)
            if isinstance(data, str) and json.loads(data)["event"] == "end":
                self.ended.set()

        async def __aiter__(self):
            yield '{"event":"transcript.partial","text":"how"}'
            await self.ended.wait()
            yield '{"event":"transcript.final","text":"how much"}'
            yield '{"event":"session.end"}'

    monkeypatch.setenv("SARVAM_API_KEY", "test")
    monkeypatch.setattr("websockets.asyncio.client.connect", lambda *args, **kwargs: Stream())
    with TestClient(app).websocket_connect("/api/assistant/stream?language=en-IN&manual=true",
                                           headers={"origin": "http://testserver"}) as socket:
        assert socket.receive_json() == {"text": "how", "final": False}
        for _ in range(450):
            socket.send_bytes(bytes(3200))
        socket.send_text("stop")
        assert socket.receive_json() == {"text": "how much", "final": True}
        assert socket.receive_json() == {"done": True}
    assert sum(len(frame) for frame in sent if isinstance(frame, bytes)) == 45 * 32000
    assert [json.loads(frame)["event"] for frame in sent if isinstance(frame, str)] == [
        "speech_start", "speech_end", "end"
    ]


def test_stream_rate_limit(monkeypatch):
    class Stream:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def __aiter__(self):
            yield '{"event":"error","status_code":429}'

    monkeypatch.setenv("SARVAM_API_KEY", "test")
    monkeypatch.setattr("websockets.asyncio.client.connect", lambda *args, **kwargs: Stream())
    with TestClient(app).websocket_connect("/api/assistant/stream?language=te-IN",
                                           headers={"origin": "http://testserver"}) as socket:
        assert socket.receive_json() == {"error": "rate"}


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
