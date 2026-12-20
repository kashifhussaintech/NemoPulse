import { Ledger, categories } from "../types";
import { validDate } from "../engine/core";
export function validate(v: Ledger): Ledger {
  const cash = (n: number) =>
    Number.isSafeInteger(n) && n >= 0 && n <= 99999999999;
  const date = (d: number) => Number.isInteger(d) && d > 0 && d <= 31;
  const label = (s: string) =>
    typeof s === "string" && s.trim().length > 0 && s.length <= 100;
  const g = v.goal;
  if (
    v.version !== 1 ||
    typeof v.demo !== "boolean" ||
    !["INR", "USD", "EUR", "GBP"].includes(v.currency) ||
    !cash(Math.abs(v.opening)) ||
    typeof v.opening !== "number" ||
    !cash(v.income) ||
    !date(v.payday) ||
    !Array.isArray(v.entries) ||
    v.entries.length > 6000 ||
    !Array.isArray(v.bills) ||
    v.bills.length > 100 ||
    !v.bills.every(
      (b) => label(b.name) && cash(b.amount) && b.amount > 0 && date(b.day),
    ) ||
    !label(g.name) ||
    !cash(g.target) ||
    !cash(g.saved) ||
    g.saved > g.target ||
    !cash(g.contribution) ||
    !date(g.day) ||
    !v.caps ||
    typeof v.caps !== "object" ||
    Array.isArray(v.caps) ||
    !Object.entries(v.caps).every(
      ([k, n]) => categories.some((c) => c === k) && cash(n),
    ) ||
    !v.entries.every(
      (e) =>
        label(e.id) &&
        label(e.merchant) &&
        validDate(e.date) &&
        cash(e.amount) &&
        e.amount > 0 &&
        categories.includes(e.category) &&
        ["expense", "income"].includes(e.kind),
    ) ||
    new Set(v.entries.map((e) => e.id)).size !== v.entries.length
  )
    throw Error("Check amounts, dates, categories and limits.");
  return v;
}
