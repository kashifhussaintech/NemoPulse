import { useState } from "react";
import { useRouter } from "expo-router";
import { useBook } from "../src/db/state";
import { Voice } from "../src/components/Capture";
import {
  Button,
  Card,
  Choice,
  Field,
  Page,
  Small,
  Title,
} from "../src/components/ui";
import { minor } from "../src/engine/core";
import { parseNote } from "../src/engine/voiceTextParser";
import { validate } from "../src/db/validate";
import { Currency } from "../src/types";
export default function Setup() {
  const { l, commit } = useBook(),
    router = useRouter();
  const [currency, pick] = useState<Currency>(l.currency),
    [opening, start] = useState(String(l.opening / 100)),
    [income, pay] = useState(String(l.income / 100)),
    [day, when] = useState(String(l.payday)),
    [target, goal] = useState(String(l.goal.target / 100)),
    [bills, set] = useState(
      l.bills.map((b) => ({
        name: b.name,
        value: String(b.amount / 100),
        day: String(b.day),
      })),
    ),
    [note, msg] = useState("");
  function update(i: number, p: Partial<(typeof bills)[number]>) {
    set(bills.map((b, j) => (i === j ? { ...b, ...p } : b)));
  }
  return (
    <Page full title="Your monthly plan">
      <Choice
        items={["INR", "USD", "EUR", "GBP"] as const}
        value={currency}
        on={pick}
      />
      <Small>
        One currency per ledger. Switching changes labels only. Opening balance
        is the amount before all logged transactions.
      </Small>
      <Card>
        <Title>Set up by voice</Title>
        <Small>
          Say “salary forty eight thousand”, “rent twelve thousand” or “goal
          fifty thousand”. Review the field before saving.
        </Small>
        <Voice
          accept={(s) => {
            const r = parseNote(s)[0];
            msg(s);
            if (!r) return;
            const value = String(r.amount / 100);
            if (/goal|save/i.test(s)) goal(value);
            else if (/rent|emi|bill|kiraya/i.test(s))
              set([...bills, { name: r.merchant, value, day: "1" }]);
            else pay(value);
          }}
        />
        {!!note && <Small>{note}</Small>}
      </Card>
      <Field label="Opening balance" value={opening} on={start} />
      <Field label="Expected monthly pay" num value={income} on={pay} />
      <Field label="Payday · day 1–31" num value={day} on={when} />
      <Field label="Savings target" num value={target} on={goal} />
      <Title>Monthly bills & EMIs</Title>
      {bills.map((b, i) => (
        <Card key={i}>
          <Field
            label="Name"
            value={b.name}
            on={(name) => update(i, { name })}
          />
          <Field
            label="Amount"
            num
            value={b.value}
            on={(value) => update(i, { value })}
          />
          <Field
            label="Due day · 1–31"
            num
            value={b.day}
            on={(day) => update(i, { day })}
          />
          <Button
            danger
            label="Remove bill"
            on={() => set(bills.filter((_, j) => i !== j))}
          />
        </Card>
      ))}
      <Button
        alt
        label="Add bill"
        on={() => set([...bills, { name: "", value: "", day: "1" }])}
      />
      <Small>
        Schedules affect projections only. Log actual payments separately. Edit
        monthly savings in Copilot and refresh reminders after changes.
      </Small>
      <Button
        label="Save plan"
        on={async () => {
          const v = {
            ...l,
            currency,
            opening: opening.startsWith("-")
              ? -minor(opening.slice(1))
              : minor(opening),
            income: minor(income),
            payday: Number(day),
            goal: { ...l.goal, target: minor(target) },
            bills: bills.map((b) => ({
              name: b.name,
              day: Number(b.day),
              amount: minor(b.value),
            })),
          };
          await commit(validate(v));
          router.back();
        }}
      />
      <Button alt label="Cancel" on={() => router.back()} />
    </Page>
  );
}
