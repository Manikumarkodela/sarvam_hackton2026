import asyncio
import json
from datetime import date
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi.testclient import TestClient
from livekit import api

from app.main import app
from app import voice


def test_voice_review_preserves_application_date(monkeypatch, tmp_path):
    monkeypatch.setenv("KISANMITRA_DB", str(tmp_path / "voice.sqlite3"))
    monkeypatch.setattr(voice, "today", lambda: date(2026, 1, 1))
    scope = ("test", "rice", "rabi-2026")
    with voice.transaction(*scope) as (db, farm):
        voice.tools.opening_stock(db, farm, 40, 28, "urea", "fertilizer", "kg")
    room = Mock()
    publish = room.local_participant.publish_data = AsyncMock()
    agent = voice.FarmAgent(scope, None, room)

    async def check():
        await agent.review_fertilizer("urea", "kg", 5, "")
        publish.assert_not_awaited()
        await agent.review_fertilizer("urea", "kg", 5, "yesterday")
        assert json.loads(publish.await_args.args[0])["date"] == "2025-12-31"

    asyncio.run(check())


@pytest.mark.parametrize("language", ["en-IN", "te-IN", "kn-IN", "ta-IN", "mr-IN", "bn-IN", "hi-IN"])
def test_worker_uses_selected_language_from_start(monkeypatch, language):
    stt = Mock()
    tts = Mock()
    monkeypatch.setattr(voice.sarvam, "STTRealtime", stt)
    monkeypatch.setattr(voice.sarvam, "TTS", tts)
    monkeypatch.setattr(voice.sarvam, "LLM", Mock())
    session = Mock()
    session.start = AsyncMock()
    monkeypatch.setattr(voice, "AgentSession", Mock(return_value=session))
    ctx = Mock()
    ctx.job.metadata = json.dumps({"language": language})
    asyncio.run(voice.entrypoint(ctx))
    assert stt.call_args.kwargs["language"] == language
    assert tts.call_args.kwargs["target_language_code"] == language
    assert language in session.start.call_args.kwargs["agent"].instructions


def test_token_is_scoped_to_one_microphone_room(monkeypatch):
    monkeypatch.setenv("LIVEKIT_URL", "wss://test.invalid")
    monkeypatch.setenv("LIVEKIT_API_KEY", "test")
    monkeypatch.setenv("LIVEKIT_API_SECRET", "x" * 32)
    monkeypatch.setenv("SARVAM_API_KEY", "test")
    monkeypatch.setenv("VOICE_SESSION_SECONDS", "120")
    body = {"farm": "e9d19013-d635-4e79-a4b5-ffc32b1ca10d", "crop": "rice", "season": "rabi-2026"}
    with TestClient(app) as client:
        result = client.post("/api/voice/token", json=body)
        assert result.status_code == 200
        assert result.json()["limitSeconds"] == 120
        assert result.headers["cache-control"] == "no-store"
        claims = api.TokenVerifier().verify(result.json()["token"])
        assert claims.video.can_publish_sources == ["microphone"]
        assert not claims.video.can_publish_data
        assert claims.video.room_join and not claims.video.room_admin
        dispatch = claims.room_config.agents[0]
        assert dispatch.agent_name == "agrivo"
        assert json.loads(dispatch.metadata)["scope"] == list(body.values())
        assert json.loads(dispatch.metadata)["language"] == "en-IN"
        telugu = client.post("/api/voice/token", json={**body, "language": "te-IN"})
        claims = api.TokenVerifier().verify(telugu.json()["token"])
        assert json.loads(claims.room_config.agents[0].metadata)["language"] == "te-IN"
        assert client.post("/api/voice/token", json={**body, "language": "invalid"}).status_code == 422
        assert client.post("/api/voice/token", json=body, headers={"Origin": "https://other.invalid"}).status_code == 403
        monkeypatch.delenv("LIVEKIT_API_SECRET")
        assert client.post("/api/voice/token", json=body).status_code == 503
