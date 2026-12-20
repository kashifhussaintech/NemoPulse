export const categories = [
  "Dining",
  "Travel",
  "Groceries",
  "Subscriptions",
  "Housing",
  "EMI",
  "Shopping",
  "Salary",
  "Other",
] as const;
export type Category = (typeof categories)[number];
export type Currency = "INR" | "USD" | "EUR" | "GBP";
export interface Entry {
  id: string;
  date: string;
  merchant: string;
  amount: number;
  category: Category;
  kind: "income" | "expense";
}
export type Draft = Omit<Entry, "id"> & { confidence: number };
export interface Bill {
  name: string;
  amount: number;
  day: number;
}
export interface Goal {
  name: string;
  target: number;
  saved: number;
  contribution: number;
  day: number;
}
export interface Ledger {
  version: 1;
  demo: boolean;
  currency: Currency;
  opening: number;
  income: number;
  payday: number;
  bills: Bill[];
  goal: Goal;
  caps: Partial<Record<Category, number>>;
  entries: Entry[];
}
