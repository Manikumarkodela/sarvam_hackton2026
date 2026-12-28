import json
import os
from datetime import timedelta
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from .voice_config import AGENT_NAME, session_seconds

router = APIRouter()


class VoiceRequest(BaseModel):
    farm: UUID
    language: Literal["en-IN", "te-IN"] = "en-IN"
    crop: str = Field(pattern=r"^[a-z][a-z0-9-]{0,49}$")
    season: str = Field(pattern=r"^[a-z0-9-]{1,40}$")
    next_task: str = Field(default="", max_length=300)
    extra_spend: float = Field(default=0, ge=0)


@router.post("/api/voice/token")
def voice_token(body: VoiceRequest, request: Request, response: Response):
    origin = request.headers.get("origin")
    if origin and origin.split("://")[-1] != request.headers.get("host"):
        raise HTTPException(403, "Use the farm website to start voice mode.")
    from livekit import api

    url = os.getenv("LIVEKIT_URL")
    key = os.getenv("LIVEKIT_API_KEY")
    secret = os.getenv("LIVEKIT_API_SECRET")
    if not all((url, key, secret, os.getenv("SARVAM_API_KEY"))):
        raise HTTPException(503, "Voice mode needs LiveKit and Sarvam credentials on the server.")
    room = "farm-" + uuid4().hex
    metadata = json.dumps({"scope": [str(body.farm), body.crop, body.season], "next_task": body.next_task,
                           "extra_spend": body.extra_spend, "language": body.language})
    dispatch = api.RoomAgentDispatch(agent_name=AGENT_NAME, metadata=metadata)
    grant = api.VideoGrants(room_join=True, room=room, can_publish=True,
                            can_publish_sources=["microphone"], can_subscribe=True, can_publish_data=False)
    token = (api.AccessToken(key, secret).with_identity(uuid4().hex)
             .with_grants(grant).with_ttl(timedelta(seconds=60))
             .with_room_config(api.RoomConfiguration(agents=[dispatch], max_participants=2))
             .to_jwt())
    response.headers["Cache-Control"] = "no-store"
    return {"url": url, "token": token, "limitSeconds": session_seconds()}
