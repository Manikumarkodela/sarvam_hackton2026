import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime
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
CREATE TABLE IF NOT EXISTS stock_categories (
    scope INTEGER, item TEXT, category TEXT NOT NULL, PRIMARY KEY(scope,item),
    FOREIGN KEY(scope,item) REFERENCES inventory(scope,item)
);
CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY, scope INTEGER NOT NULL REFERENCES scopes, date TEXT NOT NULL,
    item TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), price INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','confirmed','cancelled'))
);
CREATE TABLE IF NOT EXISTS undone_proposals (
    proposal TEXT PRIMARY KEY REFERENCES proposals(id)
);
CREATE TABLE IF NOT EXISTS stock_limits (
    scope INTEGER, item TEXT, threshold INTEGER NOT NULL CHECK(threshold>0),
    PRIMARY KEY(scope,item), FOREIGN KEY(scope,item) REFERENCES inventory(scope,item)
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
        conn.execute("INSERT OR IGNORE INTO scopes(farm,crop,season) VALUES(?,?,?)", (farm,crop,season))
        scope = conn.execute("SELECT id FROM scopes WHERE farm=? AND crop=? AND season=?", (farm,crop,season)).fetchone()[0]
        yield conn, scope
