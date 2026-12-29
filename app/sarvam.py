import asyncio
import json
import re
from datetime import timedelta
from urllib.parse import urlencode
import os
from pathlib import Path
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException, Request, WebSocket
from pydantic import BaseModel, Field, ValidationError
from .db import today
from .tools import fertilizer_date

router = APIRouter(prefix="/api/assistant")
Language = Literal["en-IN", "te-IN", "kn-IN", "ta-IN", "mr-IN", "bn-IN", "hi-IN"]


def api_key():
    key = os.getenv("SARVAM_API_KEY")
    env = Path(__file__).resolve().parents[1] / ".env"
    if not key and env.is_file():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == "SARVAM_API_KEY":
                key = value.strip().strip("\"'")
                break
    if not key:
        raise HTTPException(503, "Sarvam key is missing on the server.")
    return key


async def call(path, **kwargs):
    async with httpx.AsyncClient(timeout=45) as client:
        try:
            result = await client.post("https://api.sarvam.ai/" + path,
                                       headers={"api-subscription-key": api_key()}, **kwargs)
            result.raise_for_status()
            return result.json()
        except (httpx.HTTPError, ValueError) as exc:
            if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 429:
                raise HTTPException(429, "Sarvam rate limit reached. Retry later.") from None
            raise HTTPException(502, "Sarvam request failed. Check service access and retry.") from None


class Message(BaseModel):
    text: str = Field(min_length=1, max_length=1500)
    language: Language


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)


class Query(Message):
    pending: bool = False
    awaiting_quantity: bool = False
    history: list[Turn] = Field(default_factory=list, max_length=8)


class Action(BaseModel):
    intent: Literal["spend", "stock", "history", "task", "log", "confirm", "cancel", "advice", "unknown",
                    "add_task", "add_expense", "log_labor", "invite_worker"]
    worker: str | None = Field(default=None, max_length=80)
    location: str | None = Field(default=None, max_length=120)
    workers: int | None = Field(default=None, gt=0, le=10000)
    wage: int | None = Field(default=None, gt=0, le=1000000)
    item: str | None = Field(default=None, max_length=80)
    unit: Literal["kg", "g", "L", "ml"] | None = None
    quantity: int | None = Field(default=None, gt=0, le=100000)
    title: str | None = Field(default=None, max_length=100)
    date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str | None = Field(default=None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    amount: float | None = Field(default=None, ge=0.01, le=100000000)


def explicit_day(text, current):
    days = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
    match = re.search(r"\b(?:next |this )?(" + "|".join(days) + r")\b", text.lower())
    if match:
        offset = (days.index(match.group(1)) - current.weekday()) % 7
        if offset or match.group(0).startswith("next "):
            return (current + timedelta(days=offset or 7)).isoformat()
    for word, offset in (("today", 0), ("tomorrow", 1), ("yesterday", -1)):
        if re.search(rf"\b{word}\b", text.lower()):
            return (current + timedelta(days=offset)).isoformat()
    return None


@router.post("/intent")
async def intent(query: Query):
    tool = {"type": "function", "function": {"name": "route", "description": "Only for farm records, entry decisions or agronomy advice",
                                              "parameters": Action.model_json_schema()}}
    rules = ("You are agrivo, a conversational assistant. Answer everyday questions, stories, explanations "
             "and follow-ups directly in the selected language in a few spoken sentences. Never require a preset question. "
             "Only call route for the user's current farm request. Never invent farm facts or claim to save anything. "
             "spend = total expenditure or cost. "
             "history = list past farm activities, not a spending total. stock = remaining inventory. "
             "task = next scheduled work. log = propose recording fertilizer use. "
             "For a worker invitation, WhatsApp message or call request use invite_worker for a simulated draft only. "
             "Fill worker name, title of work, date, time, location and agreed wage only if stated. "
             "For wages already paid use log_labor with workers and wage per worker in rupees. "
             "For scheduling a meeting, reminder or future work use add_task. For a payment already made "
             "use add_expense, including the total amount in rupees. Use title for the activity or expense. "
             "Use date in YYYY-MM-DD and time as HH:MM in 24-hour format when specified. "
             "Omit unknown fields. The user will review the form before saving. "
             "For stock, provide the product name in item if specified. For log, extract the fertilizer name "
             "in item and the explicit whole quantity and unit. Use log even if the date or quantity is missing. "
             "For fertilizer dose or agronomy questions use advice. "
             "Choose confirm only for explicit unconditional agreement to the pending entry. "
             "For negation choose cancel. Never guess fields.")
    deciding = query.pending or query.awaiting_quantity
    choice = {"type": "function", "function": {"name": "route"}} if deciding else "auto"
    current = today()
    upcoming = [current + timedelta(days=offset) for offset in range(1, 8)]
    calendar = ", ".join(day.strftime("%A %Y-%m-%d") for day in upcoming)
    messages = [{"role": "system", "content": rules + f" Today in India is {current}. Upcoming days: {calendar}. "
                 f"Pending={query.pending}. Awaiting usage details={query.awaiting_quantity}. Language={query.language}."}]
    messages.extend(turn.model_dump() for turn in query.history)
    messages.append({"role": "user", "content": query.text})
    data = await call("v2/chat/completions", json={"model": "sarvam-105b-conversations", "tools": [tool],
        "tool_choice": choice, "messages": messages, "max_tokens": 350})
    try:
        message = data["choices"][0]["message"]
        if not message.get("tool_calls") and not deciding:
            return {"intent": "conversation", "reply": Message(text=message["content"], language=query.language).text}
        function = message["tool_calls"][0]["function"]
        if function["name"] != "route":
            raise ValueError()
        action = Action.model_validate(json.loads(function["arguments"]))
        if action.intent == "log":
            action.date = fertilizer_date(query.text, current)
        elif action.intent in ("add_task", "add_expense", "log_labor", "invite_worker"):
            action.date = explicit_day(query.text, current) or action.date
        return action
    except (KeyError, IndexError, ValueError, TypeError, ValidationError):
        raise HTTPException(502, "Could not interpret the request.") from None


def recording_seconds(manual: bool) -> int:
    if not manual:
        return 25
    return max(1, int(os.getenv("LONG_RECORDING_SECONDS", "600")))


@router.websocket("/stream")
async def stream_speech(socket: WebSocket, language: Language, manual: bool = False):
    if socket.headers.get("origin", "").split("://")[-1] != socket.headers.get("host"):
        await socket.close(code=1008)
        return
    await socket.accept()
    params = urlencode(dict(language_code=language, model="saaras:v4", encoding="linear16",
                            sample_rate=16000, endpointing="manual" if manual else "vad",
                            silence_duration_ms=650, min_speech_duration_ms=150))
    error = "failed"
    try:
        key = api_key()
        from websockets.asyncio.client import connect
        seconds = recording_seconds(manual)
        await socket.send_json({"limitSeconds": seconds})
        async with connect(
            "wss://api.sarvam.ai/speech-to-text-realtime/ws?" + params,
            additional_headers={"api-subscription-key": key}, close_timeout=1,
        ) as upstream:
            if manual:
                await upstream.send(json.dumps({"event": "speech_start"}))

            async def upload():
                remaining = seconds * 32000
                while True:
                    frame = await socket.receive()
                    if frame["type"] == "websocket.disconnect":
                        return
                    if frame.get("text") == "stop":
                        break
                    audio = frame.get("bytes")
                    if not audio or len(audio) % 2 or len(audio) > 16000:
                        return "format"
                    await upstream.send(audio[:remaining])
                    remaining -= len(audio)
                    if remaining <= 0:
                        break
                if manual:
                    await upstream.send(json.dumps({"event": "speech_end"}))
                await upstream.send(json.dumps({"event": "end"}))
                return "stopped"

            async def download():
                async for raw in upstream:
                    message = json.loads(raw)
                    event = message["event"]
                    if event == "error":
                        code = message.get("code")
                        if str(message.get("status_code")) == "429" or code == "rate_limit":
                            return "rate"
                        return {"invalid_request": "format", "invalid_subscription_key": "key",
                                "chunk_too_large": "format", "inactivity_timeout": "timeout"}.get(code, "failed")
                    if event in ("transcript.partial", "transcript.final"):
                        final = event == "transcript.final"
                        await socket.send_json({"text": message["text"], "final": final})
                        if final and not manual:
                            return
                    if event == "session.end":
                        await socket.send_json({"done": True})
                        return
                return "failed"

            sender = asyncio.create_task(upload())
            receiver = asyncio.create_task(download())
            tasks = [sender, receiver]
            try:
                deadline = asyncio.get_running_loop().time() + seconds + 10
                done, _ = await asyncio.wait(tasks, timeout=seconds + 10, return_when=asyncio.FIRST_COMPLETED)
                if not done:
                    raise TimeoutError()
                if receiver in done:
                    error = receiver.result()
                elif sender.result() == "stopped":
                    grace = deadline - asyncio.get_running_loop().time()
                    error = await asyncio.wait_for(receiver, min(20, grace))
                else:
                    error = sender.result()
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
    except HTTPException:
        error = "key"
    except TimeoutError:
        error = "timeout"
    except Exception as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        error = {429: "rate", 401: "key", 403: "key"}.get(status, "failed")
    finally:
        try:
            if error:
                await socket.send_json({"error": error})
            await socket.close()
        except (RuntimeError, OSError):
            pass


@router.post("/transcribe")
async def transcribe(request: Request, language: Language):
    mime = request.headers.get("content-type", "").split(";")[0]
    formats = {"audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg"}
    if mime not in formats:
        raise HTTPException(415, "Unsupported recording format.")
    clip = bytearray()
    async for chunk in request.stream():
        if len(clip) + len(chunk) > 2_000_000:
            raise HTTPException(413, "Recording too large.")
        clip.extend(chunk)
    if not clip:
        raise HTTPException(400, "Empty recording.")
    result = await call("speech-to-text", files={"file": ("clip." + formats[mime], bytes(clip), mime)},
                        data={"model": "saaras:v4", "mode": "transcribe", "language_code": language})
    return {"text": result["transcript"]}


@router.post("/speak")
async def speak(message: Message):
    result = await call("text-to-speech", json={"model": "bulbul:v3", "text": message.text,
                                               "language_code": message.language})
    return {"audio": result["audios"][0]}
