import { Ledger, categories } from "../types";
import { money, stats, today, sum } from "./core";
import { health } from "./healthScore";
import { simulate } from "./cashFlowSimulator";
import { parseNote } from "./voiceTextParser";
export function answer(l: Ledger, q: string, now = today()) {
  const f = (n: number) => money(n, l.currency),
    x = stats(l, now),
    h = health(l, now);
  const cost = parseNote(q, now)[0]?.amount ?? 0;
  const c = categories.find((k) => q.toLowerCase().includes(k.toLowerCase()));
  if (/afford|buy|purchase|kharid/i.test(q)) {
    const p = simulate(l, cost, 30, now);
    return [
      cost
        ? "Buying today leaves a minimum of " +
          f(p.low.balance) +
          (p.shortfall ? ". First gap on " + p.shortfall : " over 30 days.")
        : "The 30-day ceiling is " + f(p.limit) + " before everyday costs.",
      "Start " +
        f(x.balance) +
        " − " +
        f(cost) +
        " purchase. Through " +
        p.low.date +
        ", scheduled net change is " +
        f(p.low.balance - x.balance + cost) +
        ".",
    ];
  }
  if (/leak|recurr|subscription/i.test(q))
    return [
      "Flagged repeat amounts total " + f(h.leaks) + ".",
      "Sum of the latest charge per flagged merchant. See Leaks for each entry.",
    ];
  if (/goal|saving/i.test(q))
    return [
      f(l.goal.target - l.goal.saved) + " left for " + l.goal.name + ".",
      f(l.goal.target) + " target − " + f(l.goal.saved) + " saved.",
    ];
  if (/bill|emi/i.test(q))
    return [
      "Monthly commitments total " + f(sum(l.bills.map((b) => b.amount))) + ".",
      l.bills.map((b) => b.name + " " + f(b.amount)).join(" + ") ||
        "No scheduled bills.",
    ];
  if (c || /budget|cap/i.test(q)) {
    const bs = x.budgets.filter((b) => !c || b.name === c);
    return [
      c
        ? c + " spending is " + f(x.spent[c] ?? 0) + "."
        : Math.round(x.burn * 100) + "% of capped budgets used.",
      bs
        .map((b) => b.name + ": " + f(b.used) + " of " + f(b.cap))
        .join(" · ") ||
        "No cap set. Spending is based on posted monthly expenses.",
    ];
  }
  if (/balance|left/i.test(q))
    return [
      "Current balance is " + f(x.balance) + ".",
      f(l.opening) +
        " opening + " +
        f(x.balance - l.opening) +
        " net posted since opening.",
    ];
  if (/spent|spend|expense|income|flow|month|kharch/i.test(q))
    return [
      "This month’s net is " + f(x.net) + ".",
      f(x.inflow) + " in − " + f(x.outflow) + " out.",
    ];
  return [
    "I can check your balance, spending, bills, caps, savings, leaks or a purchase.",
    "I use local entries and scheduled amounts only.",
  ];
}
