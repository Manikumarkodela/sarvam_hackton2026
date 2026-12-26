import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo


def today():
    return datetime.now(ZoneInfo("Asia/Kolkata")).date()


SCHEMA = """
CREATE TABLE IF NOT EXISTS scopes (
    id INTEGER PRIMARY KEY, farm TEXT NOT NULL, crop TEXT NOT NULL, season TEXT NOT NULL,
    UNIQUE(farm,crop,season)
);
CREATE TABLE IF NOT EXISTS inventory (
    scope INTEGER REFERENCES scopes, item TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>=0),
    unit TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0), PRIMARY KEY(scope,item)
);
CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY, scope INTEGER NOT NULL REFERENCES scopes, date TEXT NOT NULL,
    item TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), price INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','confirmed','cancelled'))
);
CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY, scope INTEGER NOT NULL REFERENCES scopes, date TEXT NOT NULL,
    type TEXT NOT NULL, item TEXT NOT NULL, quantity INTEGER NOT NULL, unit TEXT NOT NULL,
    proposal TEXT UNIQUE REFERENCES proposals
);
CREATE TABLE IF NOT EXISTS expenses (
    activity INTEGER PRIMARY KEY REFERENCES activities, amount INTEGER NOT NULL CHECK(amount>=0)
);
"""


def temporary_storage():
    return bool(os.getenv("VERCEL"))


@contextmanager
def transaction(farm, crop, season):
    directory = Path("/tmp") if temporary_storage() else Path(__file__).resolve().parents[1]
    path = os.getenv("KISANMITRA_DB") or directory / "farm.sqlite3"
    with closing(sqlite3.connect(path, timeout=10)) as conn, conn:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        conn.executescript(SCHEMA)
        conn.execute("BEGIN IMMEDIATE")
        created = conn.execute("INSERT OR IGNORE INTO scopes(farm,crop,season) VALUES(?,?,?)", (farm,crop,season))
        scope = conn.execute("SELECT id FROM scopes WHERE farm=? AND crop=? AND season=?", (farm,crop,season)).fetchone()[0]
        if created.rowcount and crop == "chilli" and season == "rabi-2026":
            seed(conn, scope)
        yield conn, scope


def seed(conn, scope):
    conn.execute("INSERT INTO inventory VALUES(?, 'urea', 40, 'kg', 28)", (scope,))
    start = today()
    for days, kind, item, qty, unit, cost in [
        (0, "fertilizer", "urea", 10, "kg", 280),
        (1, "labor", "weeding", 6, "workers", 2400),
        (3, "fertilizer", "dap", 25, "kg", 1250),
        (5, "labor", "field preparation", 4, "workers", 1600),
    ]:
        activity = conn.execute(
            "INSERT INTO activities(scope,date,type,item,quantity,unit) VALUES(?,?,?,?,?,?)",
            (scope, (start - timedelta(days=days)).isoformat(), kind, item, qty, unit),
        )
        conn.execute("INSERT INTO expenses VALUES(?,?)", (activity.lastrowid,cost))
