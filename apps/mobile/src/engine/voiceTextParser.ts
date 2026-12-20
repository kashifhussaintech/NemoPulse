import { Category, Draft } from "../types";
import { minor, validDate, today } from "./core";
const rules: [RegExp, Category][] = [
  [/salary|payroll|income|tankhwa/i, "Salary"],
  [
    /chai|tea|auto café|coffee|dining|zomato|swiggy|cafe|food|lunch|pizza|khana/i,
    "Dining",
  ],
  [/uber|ola\b|metro|petrol|auto|bus|cab|rapido/i, "Travel"],
  [/grocery|groceries|dmart|basket|kirana|blinkit/i, "Groceries"],
  [/rent|kiraya/i, "Housing"],
  [/\bemi\b|loan/i, "EMI"],
  [/netflix|streambox|spotify|prime|cloudkeep|subscription/i, "Subscriptions"],
  [/amazon|shop|headphone|flipkart/i, "Shopping"],
];
export function classify(s: string): Category {
  return rules.find(([r]) => r.test(s))?.[1] ?? "Other";
}
const words =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const dict: Record<string, number> = Object.fromEntries(
  words.map((w, i) => [w, i]),
);
Object.assign(dict, {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  paanch: 5,
  saath: 7,
  das: 10,
  pachaas: 50,
});
export function digits(s: string) {
  let block = 0,
    total = 0,
    active = false;
  const out: string[] = [];
  function flush() {
    if (active) out.push(String(total + block));
    block = 0;
    total = 0;
    active = false;
  }
  for (const word of s.replace(/([a-z])-([a-z])/gi, "$1 $2").split(/\s+/)) {
    const w = word.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(dict, w)) {
      block += dict[w];
      active = true;
    } else if (["hundred", "sau"].includes(w)) {
      block = (block || 1) * 100;
      active = true;
    } else if (["thousand", "hazaar", "hazar", "lakh"].includes(w)) {
      total += (block || 1) * (w === "lakh" ? 100000 : 1000);
      block = 0;
      active = true;
    } else if (w !== "and" || !active) {
      flush();
      out.push(word);
    }
  }
  flush();
  return out.join(" ");
}
export function parseNote(text: string, now = today()): Draft[] {
  const s = digits(text.replace(/,(?!\d)/g, " ").replace(/(\d)k\b/gi, "$1000"));
  return s
    .split(
      /\s*(?=\bsplit\b)|\s+(?:and|aur)\s+(?=(?:spent |paid |₹|rs\.? )?\d)|[;\n]/i,
    )
    .flatMap((chunk) => {
      const num = chunk.match(/\d[\d,]*(?:\.\d{1,2})?/);
      if (!num) return [];
      const amount = minor(num[0]);
      if (!amount) return [];
      const category = classify(chunk);
      const merchant = chunk
        .replace(num[0], "")
        .replace(
          /[₹$€£]|\b(?:spent|paid|for|on|at|to|received|inr|rs|rupees|rupaye|ka|ki|ke|pe|par|mein|maine|diye|kharch|kiye|kiya|aaj|today|total|amount)\b\.?/gi,
          " ",
        )
        .replace(/\s+/g, " ")
        .trim();
      const kind =
        category === "Salary" || /credited|received|mila/i.test(chunk)
          ? "income"
          : "expense";
      return [
        {
          merchant: merchant || "Unlabelled",
          amount,
          category,
          kind,
          date: now,
          confidence: /split/i.test(chunk)
            ? 54
            : category === "Other"
              ? 69
              : 92,
        } as Draft,
      ];
    });
}
export function receipt(text: string, now = today()): Draft[] {
  const lines = text
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const m =
    text.match(
      /(?:grand total|amount paid|total paid|amount debited|paid amount|net payable|amount|total)\s*[:\-]?\s*(?:₹|inr|rs\.?|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    ) ?? text.match(/(?:₹|inr|rs\.?|\$)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const amount = minor(m?.[1] ?? "");
  if (!amount) return [];
  const merchant = (
    text.match(/(?:paid to|payment to|merchant)\s*:?\s*([^\n]+)/i)?.[1] ??
    lines.find(
      (l) =>
        /[A-Za-z]/.test(l) &&
        !/total|amount|payment|success|receipt|upi|invoice/i.test(l),
    ) ??
    "Unlabelled"
  )
    .trim()
    .slice(0, 80);
  return [
    {
      amount,
      merchant,
      kind: "expense",
      category: classify(merchant),
      date: now,
      confidence: merchant === "Unlabelled" ? 50 : 82,
    },
  ];
}
export function statement(text: string): Draft[] {
  const rows: Draft[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.length > 500) continue;
    const match = line
      .trim()
      .match(
        /^(\d{4}-\d\d-\d\d|\d\d[/-]\d\d[/-]\d{4})\s+(.+?)\s+(?:(dr|cr|debit|credit)\s+)?([+-]?)\s*(?:₹|INR|Rs\.?)?\s*([\d,]+(?:\.\d\d)?)\s*(dr|cr|debit|credit)?(?:\s+[\d,]+\.\d\d)?$/i,
      );
    if (!match) continue;
    const [, raw, name, before, sign, num, after] = match;
    const date =
      raw.length === 10 && raw[4] === "-"
        ? raw
        : raw.split(/[/-]/).reverse().join("-");
    const amount = minor(num);
    if (!validDate(date) || !amount) continue;
    rows.push({
      date,
      merchant: name.slice(0, 80),
      amount,
      category: classify(name),
      kind:
        /^cr/i.test(before || after || "") || sign === "+"
          ? "income"
          : "expense",
      confidence: before || after || sign ? 94 : 56,
    });
  }
  return rows;
}
