from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from .sarvam import router

app = FastAPI(title="KisanMitra AI")
app.include_router(router)


@app.get("/health")
def health():
    return {"status": "ok"}


class FertilizerPreview(BaseModel):
    quantity: int = Field(gt=0, le=100000)
    stock: int = Field(ge=0, le=100000)
    price: int = Field(gt=0, le=100000)


@app.post("/api/preview")
def preview(entry: FertilizerPreview):
    """Calculate the proposed change for the browser's sample farm."""
    if entry.quantity > entry.stock:
        raise HTTPException(409, "Insufficient stock")
    return {"cost": entry.quantity * entry.price, "remaining": entry.stock - entry.quantity}


dist = Path(__file__).resolve().parents[1] / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
