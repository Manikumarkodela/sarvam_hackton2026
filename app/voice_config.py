import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
AGENT_NAME = "kisanmitra"


def session_seconds():
    return max(1, int(os.getenv("VOICE_SESSION_SECONDS", "600")))
