import test from "node:test";
import assert from "node:assert/strict";
import { blank, seed } from "../src/db/seed";
import { stats, shift, key, minor } from "../src/engine/core";
import { simulate } from "../src/engine/cashFlowSimulator";
import { health } from "../src/engine/healthScore";
import { hunt, recurring } from "../src/engine/leakHunter";
import { parseNote, receipt, statement } from "../src/engine/voiceTextParser";
import { open, seal } from "../src/db/cipher";
const now = "2026-12-20",
  l = seed(now);
test("every start day across a leap year", () => {
  for (let i = 0; i < 366; i++) {
    const date = shift("2028-01-01", i),
      data = seed(date);
    const p = simulate(data, 350000, 60, date);
    assert.equal(p.low.balance, -140000, date);
    assert.equal(p.wait, 12, date);
    assert.equal(p.shortfall, shift(date, 9));
    assert.equal(p.points.length, 61);
    assert.equal(stats(data, date).balance, 2110000);
    assert.equal(recurring(hunt(data, date)).length, 2);
  }
});
test("stress scenario delays pay and adds a one-time bill", () => {
  const p = simulate(l, 350000, 30, now, 7, 200000);
  assert.equal(p.wait, 19);
  assert.equal(p.low.balance, -340000);
});
test("leak types and cap overshoot", () => {
  assert.deepEqual(
    hunt(l, now)
      .map((s) => s.type)
      .sort(),
    ["Duplicate", "Price hike", "Renewal"],
  );
  assert.ok(stats(l, now).budgets.some((b) => b.used > b.cap));
  const x = health(l, now);
  assert.ok(x.score >= 0 && x.score <= 100);
  assert.equal(health(blank(), now).score, 0);
});
test("capture amounts and English, Hinglish", () => {
  assert.deepEqual(
    parseNote("Spent 180 on chai and auto, split 300 with friends").map(
      (x) => x.amount,
    ),
    [18000, 30000],
  );
  assert.equal(parseNote("aaj chai pe ₹180 kharch kiye")[0].category, "Dining");
  assert.equal(
    parseNote("spent one hundred and eighty on tea")[0].amount,
    18000,
  );
  assert.equal(parseNote("salary 48k")[0].amount, 4800000);
  assert.equal(receipt("Paid to Metro\n₹250.50\nUPI ID 123")[0].amount, 25050);
  assert.ok(Number.isNaN(minor("12.123")));
});
test("statement credit, balance, duplicate and invalid dates", () => {
  const rows = statement(
    "2026-12-19 Salary 48,000.00 CR 55,000.00\n31/02/2026 Bad 50 DR\n19/12/2026 salary 48000 CR",
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].kind, "income");
  assert.equal(key(rows[0]), key(rows[1]));
});
test("vault roundtrip, corrupt snapshot, malformed ledger", () => {
  const k = new Uint8Array(32),
    n = new Uint8Array(24);
  const sealed = seal(l, k, n);
  assert.deepEqual(open(sealed, k), l);
  assert.throws(() => open(sealed.slice(8), k));
  assert.throws(() => seal({ ...l, payday: 34 }, k, n));
});
test("protected reserve and wait alternatives", () => {
  const p = simulate(l, 180000, 60, now, 0, 0, 50000);
  assert.equal(p.low.balance, 30000);
  assert.equal(p.wait, 12);
  assert.equal(p.limit, 160000);
  assert.equal(p.waitLow, 210000);
  assert.equal(simulate(l, 180000, 60, now, 0, 0, 220000).wait, -1);
});
test("month-end bills clamp to leap day and final transfer is capped", () => {
  const a = blank();
  a.bills = [{ name: "loan", day: 31, amount: 700 }];
  a.goal = {
    name: "trip",
    target: 500,
    saved: 450,
    day: 31,
    contribution: 300,
  };
  const p = simulate(a, 0, 30, "2028-02-01");
  assert.equal(p.points[28].balance, -750);
  assert.equal(p.points[28].savings, 50);
});
import { answer } from "../src/engine/copilot";
test("copilot reports actual totals and updates after an edit", () => {
  const ledger = structuredClone(l);
  assert.match(answer(ledger, "My balance", now)[0], /21,100/);
  ledger.entries.push({
    kind: "expense",
    amount: 18000,
    merchant: "Tea",
    category: "Dining",
    date: now,
    id: "tea",
  });
  assert.match(answer(ledger, "My balance", now)[0], /20,920/);
  assert.match(answer(ledger, "Can I afford 3500?", now)[0], /1,580/);
  assert.match(answer(ledger, "My bills", now)[0], /16,500/);
});
test("spike compares latest against three prior charges without duplicates", () => {
  const ledger = blank();
  ledger.entries = [100, 100, 100, 400].map((amount, i) => ({
    id: String(i),
    category: "Shopping",
    kind: "expense",
    date: shift(now, i - 3),
    amount,
    merchant: String(i),
  }));
  assert.deepEqual(
    hunt(ledger, now).map((s) => s.type),
    ["Spike"],
  );
});
