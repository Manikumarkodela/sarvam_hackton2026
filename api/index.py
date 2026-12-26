"""Vercel's ASGI entry point for the same API used by the local server."""
from app.main import app

__all__ = ["app"]
