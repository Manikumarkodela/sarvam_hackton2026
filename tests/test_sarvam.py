import asyncio
import json
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient

from app import sarvam
from app.main import app


@pytest.mark.parametrize("seconds,manual,limit", [
    (10, False, 25), (40, True, 600), (180, True, 600),
    (30, False, 25), (12, True, 8),
])
def test_stream_duration(monkeypatch, seconds, manual, limit):
    monkeypatch.setenv("LONG_RECORDING_SECONDS", str(limit) if manual else "600")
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
    with TestClient(app).websocket_connect(f"/api/assistant/stream?language=en-IN&manual={manual}",
                                           headers={"origin": "http://testserver"}) as socket:
        assert socket.receive_json() == {"limitSeconds": limit}
        assert socket.receive_json() == {"text": "how", "final": False}
        for index in range(seconds * 10):
            pause = seconds == 40 and 10 <= index // 10 % 15 < 15
            socket.send_bytes(bytes(3200) if pause else b"\x01\x00" * 1600)
        if seconds < limit:
            socket.send_text("stop")
        assert socket.receive_json() == {"text": "how much", "final": True}
        if manual:
            assert socket.receive_json() == {"done": True}
    audio = [frame for frame in sent if isinstance(frame, bytes)]
    assert sum(map(len, audio)) == min(seconds, limit) * 32000
    if seconds == 40:
        assert audio.count(bytes(3200)) == 100
    events = [json.loads(frame)["event"] for frame in sent if isinstance(frame, str)]
    assert events == (["speech_start", "speech_end", "end"] if manual else ["end"])


@pytest.mark.parametrize("drop", [False, True])
def test_stream_error(monkeypatch, drop):
    class Stream:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def __aiter__(self):
            if drop:
                yield '{"event":"transcript.partial","text":"how much"}'
                return
            yield '{"event":"error","status_code":429}'

    monkeypatch.setenv("SARVAM_API_KEY", "test")
    monkeypatch.setattr("websockets.asyncio.client.connect", lambda *args, **kwargs: Stream())
    with TestClient(app).websocket_connect("/api/assistant/stream?language=te-IN",
                                           headers={"origin": "http://testserver"}) as socket:
        assert socket.receive_json() == {"limitSeconds": 25}
        if drop:
            assert socket.receive_json() == {"text": "how much", "final": False}
        assert socket.receive_json() == {"error": "failed" if drop else "rate"}


def test_conversation_followup_and_pending_confirmation(monkeypatch):
    service = AsyncMock(return_value={"choices": [{"message": {"content": "A fox found a flute."}}]})
    monkeypatch.setattr(sarvam, "call", service)
    history = [{"role": "user", "content": "Tell me a story."}, {"role": "assistant", "content": "Once upon a time..."}]
    body = {"text": "What happened next?", "language": "en-IN", "history": history}
    with TestClient(app) as client:
        result = client.post("/api/assistant/intent", json=body)
        assert result.json() == {"intent": "conversation", "reply": "A fox found a flute."}
        payload = service.await_args.kwargs["json"]
        assert payload["tool_choice"] == "auto"
        assert payload["messages"][1:3] == history
        assert client.post("/api/assistant/intent", json={**body, "pending": True}).status_code == 502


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
