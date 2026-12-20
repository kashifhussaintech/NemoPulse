import { Ledger } from "../types";
import { due, shift, stats, today } from "./core";
// Today is the posted balance. Forecast scheduled flows from tomorrow.
export function simulate(
  l: Ledger,
  cost: number,
  horizon: 30 | 60,
  now = today(),
  delay = 0,
  shock = 0,
  reserve = 0,
) {
  if (
    ![cost, shock, reserve, delay].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("Invalid cost");
  const opening = stats(l, now).balance;
  let balance = opening - cost,
    remaining = l.goal.target - l.goal.saved;
  const points = [{ date: now, balance, income: 0, bills: 0, savings: 0 }];
  for (let i = 1; i <= horizon; i++) {
    const date = shift(now, i),
      income = i > delay && due(shift(date, -delay), l.payday) ? l.income : 0;
    const bills =
      (i === 2 ? shock : 0) +
      l.bills.reduce((n, b) => n + (due(date, b.day) ? b.amount : 0), 0);
    const savings = due(date, l.goal.day)
      ? Math.min(l.goal.contribution, remaining)
      : 0;
    remaining -= savings;
    balance += income - bills - savings;
    points.push({ date, balance, income, bills, savings });
  }
  const low = points.reduce((a, b) => (b.balance < a.balance ? b : a));
  const shortfall = points.find((p) => p.balance < reserve)?.date;
  const wait = points.findIndex(
    (p, i) =>
      p.income > 0 &&
      points.slice(i).every((x) => x.balance >= reserve) &&
      points.slice(0, i).every((x) => x.balance + cost >= reserve),
  );
  return {
    opening,
    points,
    low,
    shortfall,
    wait,
    waitLow:
      wait > 0
        ? Math.min(...points.map((x, i) => x.balance + (i < wait ? cost : 0)))
        : null,
    limit: Math.max(0, low.balance + cost - reserve),
    end: balance,
  };
}
