import { Ledger } from "../types";
import { stats, today, sum } from "./core";
import { hunt, recurring } from "./leakHunter";
export function health(l: Ledger, now = today()) {
  const x = stats(l, now),
    leaks = sum(recurring(hunt(l, now)).map((s) => s.entry.amount));
  const fixed = sum(l.bills.map((b) => b.amount)),
    base = Math.max(fixed, x.outflow);
  const ratio = x.inflow ? x.net / x.inflow : 0;
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const parts = [
    {
      label: "Net / income · 20% target",
      points: Math.round(35 * clamp(ratio / 0.2)),
      max: 35,
      a: x.net,
      b: x.inflow,
    },
    {
      label: "Balance / monthly need · 3× target",
      points: base ? Math.round(30 * clamp(x.balance / (base * 3))) : 0,
      max: 30,
      a: x.balance,
      b: base,
    },
    {
      label: "Caps met / caps set",
      points: x.budgets.length
        ? Math.round(
            (20 * x.budgets.filter((b) => b.used <= b.cap).length) /
              x.budgets.length,
          )
        : 0,
      max: 20,
      a: x.budgets.filter((b) => b.used <= b.cap).length,
      b: x.budgets.length,
    },
    {
      label: "Recurring / income · 10% ceiling",
      points: x.inflow
        ? Math.round(15 * clamp(1 - (10 * leaks) / x.inflow))
        : 0,
      max: 15,
      a: leaks,
      b: x.inflow,
    },
  ];
  return { parts, score: sum(parts.map((p) => p.points)), leaks };
}
