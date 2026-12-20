import base64
import os
import sqlite3
from contextlib import closing
from datetime import date
from io import BytesIO
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, UploadFile
from pydantic import BaseModel, Field
from pypdf import PdfReader

from engine import Ledger, Money, balance, hunt, simulate, statement, voice

app = FastAPI(title="NemoPulse", version="1.0.0")


class Calendar(BaseModel):
    today: date = Field(
        default_factory=date.today, ge=date(1900, 1, 1), le=date(9998, 12, 31)
    )


class Note(Calendar):
    text: str = Field(min_length=1, max_length=4000)


class Book(Calendar):
    ledger: Ledger


class Scenario(Book):
    cost: Money = 0
    horizon: Literal[30, 60] = 30
    delay: Literal[0, 7] = 0
    shock: Money = 0
    reserve: Money = 0


class Question(Book):
    question: str = Field(min_length=1, max_length=300)


class Backup(BaseModel):
    id: str = Field(pattern=r"^[a-f0-9]{64}$")
    payload: str | None = Field(default=None, min_length=56, max_length=1800000)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/parse/voice")
def parse(v: Note):
    return voice(v.text, v.today)


@app.post("/parse/pdf")
def pdf(file: UploadFile):
    data = file.file.read(8000001)
    if len(data) > 8000000:
        raise HTTPException(413, "PDF too large")
    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted or not 1 <= len(reader.pages) <= 25:
            raise ValueError()
        text = "\n".join(p.extract_text() or "" for p in reader.pages)
        if len(text) > 400000:
            raise ValueError()
        rows = statement(text)
        if not 1 <= len(rows) <= 200:
            raise ValueError()
        return rows
    except Exception as exc:
        raise HTTPException(
            422, "Unsupported, encrypted or unreadable statement"
        ) from exc


@app.post("/simulate")
def forecast(q: Scenario):
    return simulate(q.ledger, q.today, q.cost, q.horizon, q.delay, q.shock, q.reserve)


@app.post("/leaks")
def leaks(q: Book):
    return hunt(q.ledger, q.today)


@app.post("/chat")
def chat(q: Question):
    l = q.ledger
    text = q.question.lower()
    if any(w in text for w in ["leak", "subscription", "recurring"]):
        rows = hunt(l, q.today)
        return {
            "answer": "Possible recurring charges",
            "why": rows,
            "amount": sum(
                r["entry"].amount
                for r in rows
                if r["type"] in ("Price hike", "Renewal")
            ),
            "currency": l.currency,
        }
    if any(w in text for w in ["buy", "afford", "purchase"]):
        notes = voice(text, q.today)
        p = simulate(l, q.today, notes[0]["amount"] if notes else 0)
        return {
            "answer": "Lowest scheduled balance over 30 days",
            "amount": p["low"]["balance"],
            "currency": l.currency,
            "why": p,
        }
    cash = balance(l, q.today)
    return {
        "answer": "Posted balance",
        "amount": cash,
        "currency": l.currency,
        "why": {"opening": l.opening, "posted_net": cash - l.opening},
    }


def store(v):
    url = os.getenv("DATABASE_URL")
    if url:
        import psycopg

        with psycopg.connect(url, connect_timeout=5) as db:
            if v.payload is not None:
                return db.execute(
                    "INSERT INTO snapshots(id,payload) VALUES(%s,%s) ON CONFLICT DO NOTHING",
                    (v.id, v.payload),
                ).rowcount
            return db.execute(
                "SELECT payload FROM snapshots WHERE id=%s", (v.id,)
            ).fetchone()
    path = os.getenv("NEMO_DB", str(Path(__file__).with_name("vault.sqlite")))
    with closing(sqlite3.connect(path)) as db, db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,payload TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP)"
        )
        if v.payload is not None:
            return db.execute(
                "INSERT OR IGNORE INTO snapshots(id,payload) VALUES(?,?)",
                (v.id, v.payload),
            ).rowcount
        return db.execute(
            "SELECT payload FROM snapshots WHERE id=?", (v.id,)
        ).fetchone()


@app.post("/sync")
def sync(v: Backup):
    if v.payload is not None:
        try:
            if len(base64.b64decode(v.payload, validate=True)) <= 40:
                raise ValueError()
        except ValueError as exc:
            raise HTTPException(422, "Invalid envelope") from exc
    try:
        result = store(v)
    except Exception as exc:
        raise HTTPException(503, "Storage unavailable") from exc
    if v.payload is not None:
        if not result:
            raise HTTPException(409, "Snapshot exists")
        return {"saved": True}
    if result is None:
        raise HTTPException(404, "Snapshot unavailable")
    return {"payload": result[0]}
