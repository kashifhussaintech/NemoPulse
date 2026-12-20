import { seed } from "../src/db/seed";
import { simulate } from "../src/engine/cashFlowSimulator";
import { hunt } from "../src/engine/leakHunter";
import { parseNote } from "../src/engine/voiceTextParser";
import { writeFileSync } from "node:fs";
const today = "2026-12-20",
  ledger = seed(today);
const notes = [
  "Spent 180 on chai and auto, split 300 with friends",
  "salary 48k",
  "spent one hundred and eighty on tea",
  "aaj chai pe ₹180 kharch kiye",
];
writeFileSync(
  "../api/fixture.json",
  JSON.stringify(
    {
      today,
      ledger,
      notes: notes.map((text) => ({ text, rows: parseNote(text, today) })),
      signals: hunt(ledger, today),
      cases: [30, 60].flatMap((h) =>
        [0, 7].map((delay) => ({
          horizon: h,
          delay,
          reserve: delay ? 50000 : 0,
          expected: simulate(
            ledger,
            350000,
            h as 30 | 60,
            today,
            delay,
            200000,
            delay ? 50000 : 0,
          ),
        })),
      ),
    },
    null,
    2,
  ),
);
