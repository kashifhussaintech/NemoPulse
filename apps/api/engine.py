"""Pure functions. Monetary values are integer minor units."""

import re
from calendar import monthrange
from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

Money = Annotated[int, Field(ge=0, le=99999999999)]
Day = Annotated[int, Field(ge=1, le=31)]
Label = Annotated[str, Field(min_length=1, max_length=100)]


class Entry(BaseModel):
    id: Label
    date: date
    merchant: Label
    amount: Annotated[Money, Field(gt=0)]
    category: Label
    kind: Literal["expense", "income"]


class Bill(BaseModel):
    name: Label
    amount: Money
    day: Day


class Goal(BaseModel):
    target: Money
    saved: Money
    contribution: Money
    day: Day

    @model_validator(mode="after")
    def check(self):
        if self.saved > self.target:
            raise ValueError("saved exceeds target")
        return self


class Ledger(BaseModel):
    opening: int = Field(ge=-99999999999, le=99999999999)
    income: Money
    payday: Day
    bills: list[Bill] = Field(max_length=100)
    entries: list[Entry] = Field(max_length=6000)
    goal: Goal
    currency: Literal["INR", "USD", "GBP", "EUR"] = "INR"
    caps: dict[str, Money] = {}


def balance(l, now):
    return l.opening + sum(
        e.amount if e.kind == "income" else -e.amount
        for e in l.entries
        if e.date <= now
    )


def due(d, day):
    return d.day == min(day, monthrange(d.year, d.month)[1])


def simulate(l, now, cost=0, horizon=30, delay=0, shock=0, reserve=0):
    opening = balance(l, now)
    cash = opening - cost
    remaining = l.goal.target - l.goal.saved
    points = [
        {
            "date": now.isoformat(),
            "balance": cash,
            "income": 0,
            "bills": 0,
            "savings": 0,
        }
    ]
    for i in range(1, horizon + 1):
        d = now + timedelta(i)
        income = l.income if i > delay and due(d - timedelta(delay), l.payday) else 0
        bills = sum(b.amount for b in l.bills if due(d, b.day)) + (
            shock if i == 2 else 0
        )
        savings = min(remaining, l.goal.contribution) if due(d, l.goal.day) else 0
        remaining -= savings
        cash += income - bills - savings
        points.append(
            {
                "date": d.isoformat(),
                "balance": cash,
                "income": income,
                "bills": bills,
                "savings": savings,
            }
        )
    low = min(points, key=lambda x: x["balance"])
    wait = next(
        (
            i
            for i, p in enumerate(points)
            if p["income"]
            and all(x["balance"] >= reserve for x in points[i:])
            and all(x["balance"] + cost >= reserve for x in points[:i])
        ),
        -1,
    )
    out = {
        "opening": opening,
        "low": low,
        "wait": wait,
        "points": points,
        "waitLow": min(
            x["balance"] + (cost if i < wait else 0) for i, x in enumerate(points)
        )
        if wait > 0
        else None,
        "limit": max(0, low["balance"] + cost - reserve),
        "end": cash,
    }
    if low["balance"] < reserve:
        out["shortfall"] = next(x["date"] for x in points if x["balance"] < reserve)
    return out


def hunt(l, now):
    seen, groups, cats, signals = set(), {}, {}, []
    recent = now - timedelta(35)
    for e in sorted(l.entries, key=lambda e: e.date):
        if e.kind != "expense" or not now - timedelta(100) <= e.date <= now:
            continue
        name = re.sub(r"[\s._-]+", "", e.merchant.lower())
        key = (e.date, e.amount, name)
        if key in seen:
            if e.date >= recent:
                signals.append(
                    {"type": "Duplicate", "entry": e, "previous": e.amount, "count": 2}
                )
            continue
        seen.add(key)
        groups.setdefault(name, []).append(e)
        cats.setdefault(e.category, []).append(e)
    for rows in groups.values():
        if len(rows) < 2 or rows[-1].date < recent:
            continue
        p, e = rows[-2:]
        if 25 <= (e.date - p.date).days <= 35 or (
            len(rows) >= 3 and all(r.amount <= 50000 for r in rows[-3:])
        ):
            signals.append(
                {
                    "type": "Price hike" if e.amount > p.amount else "Renewal",
                    "entry": e,
                    "previous": p.amount,
                    "count": len(rows),
                }
            )
    for rows in cats.values():
        if len(rows) < 4 or rows[-1].date < recent:
            continue
        n = len(rows) - 1
        previous = (sum(e.amount for e in rows[:-1]) + n // 2) // n
        if rows[-1].amount >= 2 * previous:
            signals.append(
                {"type": "Spike", "entry": rows[-1], "previous": previous, "count": n}
            )
    return signals


RULES = [
    ("Salary", r"salary|payroll|income|tankhwa"),
    (
        "Dining",
        r"chai|tea|auto café|coffee|dining|zomato|swiggy|cafe|food|lunch|pizza|khana",
    ),
    ("Travel", r"uber|ola\b|metro|petrol|auto|bus|cab|rapido"),
    ("Groceries", "grocery|groceries|dmart|basket|kirana|blinkit"),
    ("Housing", "rent|kiraya"),
    ("EMI", r"\bemi\b|loan"),
    ("Subscriptions", "netflix|streambox|spotify|prime|cloudkeep|subscription"),
    ("Shopping", "amazon|shop|headphone|flipkart"),
]


def classify(s):
    return next(
        (cat for cat, pattern in RULES if re.search(pattern, s, re.IGNORECASE)), "Other"
    )


def minor(s):
    s = s.replace(",", "")
    return round(float(s) * 100) if re.fullmatch(r"\d{1,9}(\.\d{1,2})?", s) else 0


def digits(s):
    values = {
        w: i
        for i, w in enumerate(
            [
                "zero",
                "one",
                "two",
                "three",
                "four",
                "five",
                "six",
                "seven",
                "eight",
                "nine",
                "ten",
                "eleven",
                "twelve",
                "thirteen",
                "fourteen",
                "fifteen",
                "sixteen",
                "seventeen",
                "eighteen",
                "nineteen",
            ]
        )
    }
    values.update(
        twenty=20,
        thirty=30,
        forty=40,
        fifty=50,
        sixty=60,
        seventy=70,
        eighty=80,
        ninety=90,
        ek=1,
        do=2,
        teen=3,
        chaar=4,
        paanch=5,
        saath=7,
        das=10,
        pachaas=50,
    )
    out = []
    block = total = 0
    active = False
    for word in re.sub(r"([a-z])-([a-z])", r"\1 \2", s, flags=re.IGNORECASE).split() + [
        ""
    ]:
        w = word.lower()
        if w in values:
            block += values[w]
            active = True
        elif w in ("hundred", "sau"):
            block = (block or 1) * 100
            active = True
        elif w in ("thousand", "hazaar", "hazar", "lakh"):
            total += (block or 1) * (100000 if w == "lakh" else 1000)
            block = 0
            active = True
        elif w != "and" or not active:
            if active:
                out.append(str(total + block))
            block = total = 0
            active = False
            out.append(word)
    return " ".join(out).strip()


def voice(text, now):
    out = []
    s = digits(
        re.sub(
            r"(\d)k\b", r"\g<1>000", re.sub(r",(?!\d)", " ", text), flags=re.IGNORECASE
        )
    )
    for part in re.split(
        r"\s*(?=\bsplit\b)|\s+(?:and|aur)\s+(?=(?:spent |paid |₹|rs\.? )?\d)|[;\n]",
        s,
        flags=re.IGNORECASE,
    ):
        m = re.search(r"\d[\d,]*(?:\.\d{1,2})?", part)
        if not m or not (amount := minor(m[0])):
            continue
        cat = classify(part)
        merchant = " ".join(
            re.sub(
                r"[₹$€£]|\b(?:spent|paid|for|on|at|to|received|inr|rs|rupees|rupaye|ka|ki|ke|pe|par|mein|maine|diye|kharch|kiye|kiya|aaj|today|total|amount)\b\.?",
                " ",
                part.replace(m[0], "", 1),
                flags=re.IGNORECASE,
            ).split()
        )
        kind = (
            "income"
            if cat == "Salary"
            or re.search("credited|received|mila", part, re.IGNORECASE)
            else "expense"
        )
        out.append(
            {
                "merchant": merchant or "Unlabelled",
                "category": cat,
                "date": now.isoformat(),
                "amount": amount,
                "kind": kind,
                "confidence": 54
                if "split" in part.lower()
                else 69
                if cat == "Other"
                else 92,
            }
        )
    return out


def statement(text):
    rows = []
    for line in text.splitlines():
        m = re.fullmatch(
            r"(\d{4}-\d\d-\d\d|\d\d[/-]\d\d[/-]\d{4})\s+(.+?)\s+(?:(dr|cr|debit|credit)\s+)?([+-]?)\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d\d)?)\s*(dr|cr|debit|credit)?(?:\s+[\d,]+\.\d\d)?",
            line.strip()[:500],
            re.IGNORECASE,
        )
        if not m:
            continue
        raw, name, before, sign, num, after = m.groups()
        try:
            d = (
                date.fromisoformat(raw)
                if raw[4] == "-"
                else datetime.strptime(raw.replace("/", "-"), "%d-%m-%Y").date()
            )
        except ValueError:
            continue
        if d.year < 1900 or not minor(num):
            continue
        rows.append(
            {
                "date": d.isoformat(),
                "merchant": name[:80],
                "category": classify(name),
                "kind": "income"
                if (before or after or "").lower().startswith("cr") or sign == "+"
                else "expense",
                "amount": minor(num),
                "confidence": 94 if before or after or sign else 56,
            }
        )
    return rows
