import os
from pathlib import Path
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, FastAPI, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from .sarvam import router
from .voice_token import router as voice_router
from .db import delete_farm, transaction, temporary_storage
from . import tools

app = FastAPI(title="agrivo")

app.include_router(router)
app.include_router(voice_router)


@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok"}


class FertilizerPreview(BaseModel):
    model_config = {"extra": "forbid"}
    quantity: int = Field(strict=True, gt=0, le=100000)
    item: str = Field(min_length=1, max_length=80)
    entry_date: date | Literal["today"]


ledger = APIRouter(prefix="/api/farms/{farm}/{crop}/{season}")


class FarmDeletion(BaseModel):
    model_config = {"extra": "forbid"}
    crops: list[Annotated[str, Field(min_length=1, max_length=80, pattern=r"\S")]] = Field(min_length=1, max_length=100)
    confirmed: Literal[True]


@app.post("/api/farms/{farm}/delete", status_code=204)
def remove_farm(farm: str, entry: FarmDeletion):
    delete_farm(farm, entry.crops)
    return Response(status_code=204)


class OpeningStock(BaseModel):
    item: str = Field(min_length=1, max_length=80, pattern=r"\S")
    category: Literal["fertilizer", "pesticide", "herbicide", "fungicide"]
    unit: Literal["kg", "g", "L", "ml"]
    model_config = {"extra": "forbid"}
    quantity: int = Field(strict=True, gt=0, le=100000)
    price: int = Field(strict=True, gt=0, le=1000000)


@ledger.post("/opening-stock")
def opening_stock(farm: str, crop: str, season: str, entry: OpeningStock):
    with transaction(farm, crop, season) as (db, scope):
        return tools.opening_stock(db, scope, entry.quantity, entry.price, entry.item.strip().lower(), entry.category, entry.unit)


@ledger.get("")
def read_ledger(farm: str, crop: str, season: str, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if temporary_storage():
        response.headers["X-Farm-Storage"] = "temporary"
    with transaction(farm, crop, season) as (db, scope):
        return tools.snapshot(db, scope)


class StockUpdate(BaseModel):
    model_config = {"extra": "forbid"}
    item: str = Field(min_length=1, max_length=80, pattern=r"\S")
    expected_quantity: int = Field(strict=True, ge=0, le=100000)
    expected_price: int = Field(strict=True, gt=0, le=1000000)
    added: int = Field(strict=True, ge=0, le=100000)
    price: int = Field(strict=True, gt=0, le=1000000)


@ledger.post("/stock-update/preview")
@ledger.put("/stock-update")
def stock_update(farm: str, crop: str, season: str, entry: StockUpdate, request: Request):
    with transaction(farm, crop, season) as (db, scope):
        return tools.update_stock(db, scope, **entry.model_dump(), confirm=request.method == "PUT")


class StockLimit(BaseModel):
    item: str = Field(min_length=1, max_length=80, pattern=r"\S")
    threshold: int | None = Field(strict=True, gt=0, le=100000)


@ledger.put("/stock-limit")
def stock_limit(farm: str, crop: str, season: str, entry: StockLimit):
    with transaction(farm, crop, season) as (db, scope):
        return tools.set_threshold(db, scope, entry.item.strip().lower(), entry.threshold)


@ledger.post("/preview")
def preview(farm: str, crop: str, season: str, entry: FertilizerPreview):
    with transaction(farm, crop, season) as (db, scope):
        return tools.preview(db, scope, entry.item.strip().lower(), entry.quantity, str(entry.entry_date))


class LaborPreview(BaseModel):
    model_config = {"extra": "forbid"}
    workers: int = Field(strict=True, gt=0, le=10000)
    wage: int = Field(strict=True, gt=0, le=1000000)
    entry_date: date


@ledger.post("/labor/preview")
def preview_labor(farm: str, crop: str, season: str, entry: LaborPreview):
    with transaction(farm, crop, season) as (db, scope):
        return tools.preview_labor(db, scope, entry.workers, entry.wage, entry.entry_date)


@ledger.post("/proposals/{token}/{action}")
def decide(farm: str, crop: str, season: str, token: str, action: Literal["confirm", "cancel", "undo"]):
    with transaction(farm, crop, season) as (db, scope):
        if action == "undo":
            return tools.undo(db, scope, token)
        return tools.decide(db, scope, token, "confirmed" if action == "confirm" else "cancelled")


app.include_router(ledger)


dist = Path(__file__).resolve().parents[1] / "dist"
if not os.getenv("VERCEL") and dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
