import { Entry, Ledger } from "../types";
import { key, normalize, shift, today, sum } from "./core";
export interface Signal {
  type: "Renewal" | "Price hike" | "Duplicate" | "Spike";
  entry: Entry;
  previous: number;
  count: number;
}
export function hunt(l: Ledger, now = today()) {
  const seen = new Set<string>(),
    groups = new Map<string, Entry[]>(),
    cats = new Map<string, Entry[]>(),
    signals: Signal[] = [];
  const start = shift(now, -100),
    recent = shift(now, -35);
  for (const e of l.entries
    .filter((e) => e.kind === "expense" && e.date <= now && e.date >= start)
    .sort((a, b) => a.date.localeCompare(b.date))) {
    if (seen.has(key(e))) {
      if (e.date >= recent)
        signals.push({
          type: "Duplicate",
          entry: e,
          previous: e.amount,
          count: 2,
        });
      continue;
    }
    seen.add(key(e));
    for (const [map, k] of [
      [groups, normalize(e.merchant)],
      [cats, e.category],
    ] as const) {
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(e);
    }
  }
  for (const rows of groups.values()) {
    const e = rows[rows.length - 1],
      p = rows[rows.length - 2];
    if (!p || e.date < recent) continue;
    const monthly = shift(p.date, 25) <= e.date && shift(p.date, 35) >= e.date;
    const small =
      rows.length >= 3 && rows.slice(-3).every((r) => r.amount <= 50000);
    if (monthly || small)
      signals.push({
        type: e.amount > p.amount ? "Price hike" : "Renewal",
        entry: e,
        previous: p.amount,
        count: rows.length,
      });
  }
  for (const rows of cats.values()) {
    const entry = rows[rows.length - 1],
      n = rows.length - 1;
    if (n < 3 || entry.date < recent) continue;
    const previous = Math.round(
      sum(rows.slice(0, -1).map((e) => e.amount)) / n,
    );
    if (entry.amount >= previous * 2)
      signals.push({ type: "Spike", entry, previous, count: n });
  }
  return signals;
}
export const recurring = (ss: Signal[]) =>
  ss.filter((s) => s.type === "Price hike" || s.type === "Renewal");
