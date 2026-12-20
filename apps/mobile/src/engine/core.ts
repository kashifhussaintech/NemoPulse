import { categories, Currency, Entry, Ledger } from "../types";
export function today() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function validDate(s: string) {
  try {
    return (
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      s >= "1900-01-01" &&
      new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s
    );
  } catch {
    return false;
  }
}
export function shift(s: string, n: number) {
  if (!validDate(s) || !Number.isInteger(n) || Math.abs(n) > 100000)
    throw Error("Invalid calendar date");
  return new Date(Date.parse(s + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const day = (s: string) => Number(s.slice(-2));
export const due = (s: string, d: number) =>
  day(s) === d || (day(s) < d && day(shift(s, 1)) === 1);
export const money = (amount: number, c: Currency = "INR") =>
  (amount < 0 ? "−" : "") +
  { INR: "₹", USD: "$", GBP: "£", EUR: "€" }[c] +
  (Math.abs(amount) / 100).toLocaleString(c === "INR" ? "en-IN" : "en-US", {
    maximumFractionDigits: 2,
  });
export function minor(s: string) {
  const v = s.trim().replace(/,/g, "");
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
}
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const key = (e: Omit<Entry, "id">) =>
  [e.date, e.kind, e.amount, normalize(e.merchant)].join("|");
export const normalize = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, "");
export function stats(l: Ledger, now = today()) {
  let balance = l.opening,
    inflow = 0,
    outflow = 0;
  const spent: Record<string, number> = {};
  for (const e of l.entries) {
    if (e.date > now) continue;
    balance += e.kind === "income" ? e.amount : -e.amount;
    if (!e.date.startsWith(now.slice(0, 7))) continue;
    if (e.kind === "income") inflow += e.amount;
    else {
      outflow += e.amount;
      spent[e.category] = (spent[e.category] ?? 0) + e.amount;
    }
  }
  const budgets = categories
    .filter((c) => l.caps[c])
    .map((c) => ({ name: c, cap: l.caps[c]!, used: spent[c] ?? 0 }));
  return {
    balance,
    inflow,
    outflow,
    net: inflow - outflow,
    budgets,
    spent,
    burn:
      sum(budgets.map((b) => b.used)) /
      Math.max(1, sum(budgets.map((b) => b.cap))),
  };
}
