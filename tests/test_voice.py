import json

from fastapi.testclient import TestClient
from livekit import api

from app.main import app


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
        assert dispatch.agent_name == "kisanmitra"
        assert json.loads(dispatch.metadata)["scope"] == list(body.values())
        assert client.post("/api/voice/token", json=body, headers={"Origin": "https://other.invalid"}).status_code == 403
        monkeypatch.delenv("LIVEKIT_API_SECRET")
        assert client.post("/api/voice/token", json=body).status_code == 503
