import re
from datetime import date, timedelta
from uuid import uuid4

from fastapi import HTTPException

from .db import today


def snapshot(db, scope):
    inventory = [dict(row) for row in db.execute(
        "SELECT item,quantity,unit,price,coalesce(category,'fertilizer') AS category,threshold "
        "FROM inventory LEFT JOIN stock_categories USING(scope,item) "
        "LEFT JOIN stock_limits USING(scope,item) WHERE scope=? ORDER BY item", (scope,))]
    history = [dict(row) for row in db.execute("""
        SELECT a.id,date,type,item,quantity,unit,amount AS cost
        FROM activities a JOIN expenses e ON a.id=e.activity WHERE scope=?
        ORDER BY date DESC,a.id DESC""", (scope,))]
    result = {"inventory": inventory, "history": history, "expenses": sum(row["cost"] for row in history)}
    latest = db.execute("SELECT proposal FROM activities WHERE scope=? ORDER BY id DESC LIMIT 1", (scope,)).fetchone()
    if latest and latest["proposal"]:
        result["undo"] = latest["proposal"]
    return result


def update_stock(db, scope, item, expected_quantity, expected_price, added, price, confirm):
    quantity = expected_quantity + added
    if quantity > 100000 or (not added and price == expected_price):
        raise HTTPException(422, "Invalid stock update.")
    current = db.execute(
        "SELECT quantity, price FROM inventory WHERE scope=? AND item=?", (scope, item)
    ).fetchone()
    if not current or tuple(current) != (expected_quantity, expected_price):
        raise HTTPException(409, "Stock changed. Review again.")
    if not confirm:
        return {"quantity": quantity, "price": price}
    db.execute("UPDATE inventory SET quantity=?, price=? WHERE scope=? AND item=?",
               (quantity, price, scope, item))
    return snapshot(db, scope)


def set_threshold(db, scope, item, threshold):
    if not db.execute("SELECT 1 FROM inventory WHERE scope=? AND item=?", (scope, item)).fetchone():
        raise HTTPException(404, "Unknown product.")
    if threshold is None:
        db.execute("DELETE FROM stock_limits WHERE scope=? AND item=?", (scope, item))
    else:
        db.execute("INSERT OR REPLACE INTO stock_limits VALUES(?,?,?)", (scope, item, threshold))
    return snapshot(db, scope)


def opening_stock(db, scope, quantity, price, item, category, unit):
    if item == "labor":
        raise HTTPException(422, "Reserved product name.")
    inserted = db.execute(
        "INSERT OR IGNORE INTO inventory(scope,item,quantity,unit,price) VALUES(?,?,?,?,?)",
        (scope, item, quantity, unit, price),
    )
    if not inserted.rowcount:
        raise HTTPException(409, "Opening stock already recorded.")
    db.execute("INSERT INTO stock_categories VALUES(?,?,?)", (scope, item, category))
    return snapshot(db, scope)


def available(db, scope, item, quantity):
    row = db.execute("SELECT inventory.*,coalesce(category,'fertilizer') AS category FROM inventory LEFT JOIN stock_categories USING(scope,item) WHERE scope=? AND item=?", (scope,item)).fetchone()
    if not row or quantity > row["quantity"]:
        raise HTTPException(409, {"reason": "stock", "available": row["quantity"] if row else 0})
    return row


def product_name(item):
    name = item.strip().lower()
    return {"यूरिया": "urea", "डीएपी": "dap", "डीएपी खाद": "dap"}.get(name, name)


def fertilizer_date(text, current):
    """Resolve an explicit application date, leaving ambiguous dates for review."""
    dates = set()
    for word, offset in (("today", 0), ("yesterday", -1), ("tomorrow", 1)):
        if re.search(rf"\b{word}\b", text, re.IGNORECASE):
            dates.add(current + timedelta(days=offset))
    for word, offset in (
        ("నిన్న", -1), ("ఈ రోజు", 0), ("ఈరోజు", 0), ("రేపు", 1),
        ("ನಿನ್ನೆ", -1), ("ಇಂದು", 0), ("ನಾಳೆ", 1),
        ("நேற்று", -1), ("இன்று", 0), ("நாளை", 1),
        ("काल", -1), ("आज", 0), ("उद्या", 1),
        ("बीता कल", -1), ("आज", 0), ("आने वाला कल", 1),
        ("গতকাল", -1), ("আজ", 0), ("আগামীকাল", 1),
    ):
        if re.search(rf"(?<![^\W\d_]){word}(?![\w\u0900-\u0d7f])", text):
            dates.add(current + timedelta(days=offset))
    for value in re.findall(r"\b\d{4}-\d{2}-\d{2}\b", text):
        try:
            dates.add(date.fromisoformat(value))
        except ValueError:
            return None
    # Hindi कल alone can mean yesterday or tomorrow.
    if re.search(r"(?<![\w\u0900-\u097f])कल(?![\w\u0900-\u097f])", text) and not re.search(
        r"बीता कल|आने वाला कल", text
    ):
        return None
    if len(dates) == 1:
        day = dates.pop()
        if day <= current:
            return day.isoformat()
    return None


def preview(db, scope, item, quantity, entry_date):
    if item == "labor":
        raise HTTPException(422, "Use the labor preview for wages.")
    row = available(db, scope, item, quantity)
    if row["category"] != "fertilizer":
        raise HTTPException(422, "Only fertilizer applications can be recorded here.")
    when = today() if entry_date == "today" else date.fromisoformat(entry_date)
    if when > today():
        raise HTTPException(422, "Choose the date the fertilizer was applied.")
    token = uuid4().hex
    db.execute("INSERT INTO proposals VALUES(?,?,?,?,?,?,'pending')",
               (token, scope, when.isoformat(), item, quantity, row["price"]))
    return {"id": token, "date": when, "item": item, "unit": row["unit"], "quantity": quantity,
            "price": row["price"], "cost": quantity * row["price"], "remaining": row["quantity"] - quantity}


def preview_labor(db, scope, workers, wage, entry_date):
    if entry_date > today():
        raise HTTPException(422, "Choose the date the wages were paid.")
    token = uuid4().hex
    db.execute("INSERT INTO proposals VALUES(?,?,?,?,?,?,'pending')",
               (token, scope, entry_date.isoformat(), "labor", workers, wage))
    return {"id": token, "date": entry_date, "item": "labor", "quantity": workers,
            "price": wage, "cost": workers * wage}


def decide(db, scope, token, decision):
    p = db.execute("SELECT * FROM proposals WHERE scope=? AND id=?", (scope,token)).fetchone()
    if not p:
        raise HTTPException(404, "Unknown proposal")
    if db.execute("SELECT 1 FROM undone_proposals WHERE proposal=?", (token,)).fetchone():
        raise HTTPException(409, {"reason": "undone"})
    if p["status"] == decision:
        return snapshot(db, scope)
    if p["status"] != "pending":
        raise HTTPException(409, {"reason": p["status"]})
    if decision == "confirmed" and p["item"] == "labor":
        activity = db.execute("""INSERT INTO activities(scope,date,type,item,quantity,unit,proposal)
            VALUES(?,?,'labor','labor',?,'workers',?)""", (scope, p["date"], p["quantity"], token))
        db.execute("INSERT INTO expenses VALUES(?,?)", (activity.lastrowid, p["quantity"] * p["price"]))
    elif decision == "confirmed":
        row = available(db, scope, p["item"], p["quantity"])
        if row["price"] != p["price"]:
            raise HTTPException(409, {"reason": "price_changed"})
        db.execute("UPDATE inventory SET quantity=quantity-? WHERE scope=? AND item=?",
                   (p["quantity"], scope, p["item"]))
        activity = db.execute("""
            INSERT INTO activities(scope,date,type,item,quantity,unit,proposal)
            VALUES(?,?,'fertilizer',?,?,?,?)""",
            (scope,p["date"],p["item"],p["quantity"],row["unit"],token))
        db.execute("INSERT INTO expenses VALUES(?,?)", (activity.lastrowid,p["quantity"] * row["price"]))
    db.execute("UPDATE proposals SET status=? WHERE id=?", (decision,token))
    return snapshot(db, scope)


def undo(db, scope, token):
    proposal = db.execute("SELECT status FROM proposals WHERE scope=? AND id=?", (scope, token)).fetchone()
    if not proposal:
        raise HTTPException(404, "Unknown proposal")
    if db.execute("SELECT 1 FROM undone_proposals WHERE proposal=?", (token,)).fetchone():
        return snapshot(db, scope)
    latest = db.execute("SELECT * FROM activities WHERE scope=? ORDER BY id DESC LIMIT 1", (scope,)).fetchone()
    if proposal["status"] != "confirmed" or not latest or latest["proposal"] != token:
        raise HTTPException(409, "Only the last confirmed entry can be undone.")
    if latest["type"] == "fertilizer":
        restored = db.execute(
            "UPDATE inventory SET quantity=quantity+? WHERE scope=? AND item=? AND unit=?",
            (latest["quantity"], scope, latest["item"], latest["unit"]),
        )
        if restored.rowcount != 1:
            raise HTTPException(409, "Stock has changed.")
    elif latest["type"] != "labor":
        raise HTTPException(409, "Unsupported entry.")
    db.execute("DELETE FROM expenses WHERE activity=?", (latest["id"],))
    db.execute("DELETE FROM activities WHERE id=?", (latest["id"],))
    db.execute("INSERT INTO undone_proposals VALUES(?)", (token,))
    return snapshot(db, scope)
