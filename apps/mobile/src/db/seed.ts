import { Ledger, Category } from "../types";
import { today, day, shift, stats } from "../engine/core";
export function blank(): Ledger {
  return {
    version: 1,
    demo: false,
    currency: "INR",
    opening: 0,
    income: 0,
    payday: 1,
    bills: [],
    goal: {
      name: "Emergency fund",
      target: 0,
      saved: 0,
      contribution: 0,
      day: 5,
    },
    caps: {},
    entries: [],
  };
}
export function seed(now = today()): Ledger {
  const inDays = (n: number) => day(shift(now, n));
  const l: Ledger = {
    ...blank(),
    demo: true,
    income: 4800000,
    payday: inDays(12),
    bills: [
      { name: "Rent", amount: 1200000, day: inDays(3) },
      { name: "Laptop EMI", amount: 450000, day: inDays(6) },
    ],
    goal: {
      name: "Emergency fund",
      target: 7500000,
      saved: 2400000,
      contribution: 250000,
      day: inDays(9),
    },
    caps: {
      Dining: 300000,
      Subscriptions: 75000,
      Travel: 250000,
      Groceries: 400000,
    },
  };
  function add(
    days: number,
    merchant: string,
    amount: number,
    category: Category,
  ) {
    l.entries.push({
      id: "demo-" + l.entries.length,
      merchant,
      date: shift(now, -days),
      amount: amount * 100,
      category,
      kind: category === "Salary" ? "income" : "expense",
    });
  }
  add(day(now) - 1, "Studio payroll", 48000, "Salary");
  for (const d of [60, 30, 0]) {
    add(d, "StreamBox", d ? 399 : 549, "Subscriptions");
    add(d, "CloudKeep", 249, "Subscriptions");
  }
  for (const [i, v] of [650, 520, 480, 740, 390].entries())
    add(i, "Cafe " + (i + 1), v, "Dining");
  add(0, "Metro card", 210, "Travel");
  add(0, "Metro card", 210, "Travel");
  add(1, "Fresh basket", 2350, "Groceries");
  add(3, "Auto ride", 180, "Travel");
  add(7, "Flat rent", 12000, "Housing");
  add(5, "Laptop instalment", 4500, "EMI");
  l.opening = 2110000 - stats(l, now).balance;
  return l;
}
