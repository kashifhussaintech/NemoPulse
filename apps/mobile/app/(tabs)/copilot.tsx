import Capture from "../../src/components/Capture";
import { useState } from "react";
import { View, ToastAndroid } from "react-native";
import { useBook } from "../../src/db/state";
import { minor, stats } from "../../src/engine/core";
import { answer } from "../../src/engine/copilot";
import { categories, Category } from "../../src/types";
import { validate } from "../../src/db/validate";
import {
  Button,
  Card,
  Choice,
  Field,
  Page,
  Small,
  T,
  Title,
  Why,
  Bar,
  Row,
  red,
  green,
  s,
} from "../../src/components/ui";
function Goals() {
  const { l, commit, fmt } = useBook(),
    g = l.goal;
  const [name, set] = useState(g.name),
    [target, t] = useState(String(g.target / 100)),
    [saved, v] = useState(String(g.saved / 100)),
    [amount, a] = useState(String(g.contribution / 100)),
    [day, d] = useState(String(g.day));
  return (
    <Card>
      <Title>{g.name}</Title>
      <Small>
        {fmt(g.saved)} of {fmt(g.target)}
      </Small>
      <Bar ratio={g.target ? g.saved / g.target : 0} />
      <Field label="Goal name" value={name} on={set} />
      <Field num label="Target" value={target} on={t} />
      <Field num label="Saved outside this ledger" value={saved} on={v} />
      <Field num label="Monthly transfer" value={amount} on={a} />
      <Field num label="Transfer day" value={day} on={d} />
      <Button
        label="Save goal"
        on={async () => {
          await commit(
            validate({
              ...l,
              goal: {
                name,
                target: minor(target),
                saved: minor(saved),
                contribution: minor(amount),
                day: Number(day),
              },
            }),
          );
          ToastAndroid.show("Goal saved", ToastAndroid.SHORT);
        }}
      />
    </Card>
  );
}
export default function Copilot() {
  const { l, commit, fmt } = useBook(),
    [review, show] = useState(""),
    [tab, select] = useState("Ask"),
    [chat, add] = useState<string[]>([]),
    [q, set] = useState(""),
    [cat, pick] = useState<Category>("Dining"),
    [cap, limit] = useState("");
  function ask(v: string) {
    if (/^(log|add|spent|paid|received)\b/i.test(v.trim())) {
      show(v.replace(/^(log|add)\s+/i, ""));
      return;
    }
    if (v.trim()) {
      add([v, ...chat].slice(0, 6));
      set("");
    }
  }
  return (
    <Page title="Money coach">
      <Choice items={["Ask", "Budgets", "Goal"]} value={tab} on={select} />
      {!!review && (
        <Capture
          initial={review}
          close={() => {
            show("");
            set("");
          }}
        />
      )}
      {tab === "Ask" && (
        <Card>
          <Title>Ask about your ledger</Title>
          <Small>
            Try “Dining this month” or “Spent 180 on chai”. Your questions stay
            here.
          </Small>
          <Field
            label="Question or entry"
            value={q}
            on={set}
            placeholder="Can I afford 3500?"
          />
          <Row>
            <Button
              icon="arrow-up-right"
              label="Ask"
              on={() => ask(q)}
              disabled={!q.trim()}
            />
            {["My bills", "My balance", "Leaks"].map((v) => (
              <Button alt key={v} label={v} on={() => ask(v)} />
            ))}
          </Row>
          {chat.map((text, i) => {
            const [a, b] = answer(l, text);
            return (
              <View style={s.stack} key={i}>
                <Small>{text}</Small>
                <T bold>{a}</T>
                <Why>
                  <T>{b}</T>
                </Why>
              </View>
            );
          })}
        </Card>
      )}
      {tab === "Budgets" && (
        <Card>
          <Title>Monthly budgets</Title>
          {stats(l).budgets.map((b) => (
            <View style={{ gap: 6 }} key={b.name}>
              <T color={b.used > b.cap ? red : green}>
                {b.name} · {fmt(b.used)} / {fmt(b.cap)}{" "}
                {b.used > b.cap ? "· over cap" : ""}
              </T>
              <Bar ratio={b.used / b.cap} />
            </View>
          ))}
          <Choice
            value={cat}
            items={categories.filter((c) => c !== "Salary")}
            on={(v) => {
              pick(v);
              limit("");
            }}
          />
          <Field
            label={"New " + cat + " cap · 0 removes it"}
            num
            value={cap}
            on={limit}
          />
          <Button
            label="Save budget"
            disabled={!cap.trim()}
            on={async () => {
              await commit(
                validate({ ...l, caps: { ...l.caps, [cat]: minor(cap) } }),
              );
              limit("");
              ToastAndroid.show("Budget saved", ToastAndroid.SHORT);
            }}
          />
        </Card>
      )}
      {tab === "Goal" && <Goals key={JSON.stringify(l.goal)} />}
    </Page>
  );
}
