import { Alert, View } from "react-native";
import { useState } from "react";
import { useBook } from "../../src/db/state";
import { minor, today } from "../../src/engine/core";
import { simulate } from "../../src/engine/cashFlowSimulator";
import { recheck } from "../../src/services/reminders";
import {
  Button,
  Card,
  Choice,
  Field,
  Page,
  Row,
  Small,
  T,
  Title,
  Why,
  red,
  green,
  nice,
  Toggle,
  Rule,
  s,
} from "../../src/components/ui";
import Paths from "../../src/components/Paths";
export default function Simulate() {
  const { l, fmt } = useBook(),
    [amount, set] = useState("3500"),
    [range, pick] = useState("30 days"),
    [delay, late] = useState(false),
    [shock, repair] = useState(false),
    [floor, protect] = useState("0");
  const cost = minor(amount),
    reserve = minor(floor),
    h = range === "30 days" ? 30 : 60;
  const p = simulate(
    l,
    cost || 0,
    h,
    today(),
    delay ? 7 : 0,
    shock ? 200000 : 0,
    reserve || 0,
  );
  const risk = !!p.shortfall,
    wait = p.wait > 0 ? p.points[p.wait].date : null;
  const alternatives = [
    ["Buy today", p.low.balance],
    ["Skip it", p.low.balance + (cost || 0)],
    ...(wait ? [["Buy on " + nice(wait), p.waitLow!]] : []),
  ] as [string, number][];
  function reset() {
    set("3500");
    protect("0");
    pick("30 days");
    late(false);
    repair(false);
  }
  return (
    <Page
      title="Can I afford it?"
      right={<Button alt label="Reset" on={reset} />}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={s.grow}>
          <Field label={"Price · " + l.currency} num value={amount} on={set} />
        </View>
        <View style={s.grow}>
          <Field label="Keep in reserve" num value={floor} on={protect} />
        </View>
      </View>
      <Choice items={["30 days", "60 days"]} value={range} on={pick} />
      {!(cost > 0 && reserve >= 0) ? (
        <T color={red}>Enter a price above zero. Your reserve can be zero.</T>
      ) : (
        <>
          <Card>
            <T bold color={risk ? red : green} size={22}>
              {risk
                ? fmt(reserve - p.low.balance) + " short of your reserve"
                : "This fits your plan"}
            </T>
            <T>
              {risk
                ? "First gap on " + nice(p.shortfall!) + ". "
                : "Lowest balance " +
                  fmt(p.low.balance) +
                  " on " +
                  nice(p.low.date) +
                  ". "}
              {risk && wait
                ? "Wait " + p.wait + " days until " + nice(wait) + "."
                : p.low.balance + cost < reserve
                  ? "Even without the purchase, you fall short by " +
                    fmt(reserve - p.low.balance - cost) +
                    "."
                  : "You can spend up to " + fmt(p.limit) + " today."}
            </T>
            <Paths balances={p.points.map((a) => a.balance)} cost={cost} />
            <Small>Lowest balance over {h} days</Small>
            {alternatives.map(([name, value]) => (
              <Row key={name}>
                <View style={s.grow}>
                  <T>{name}</T>
                </View>
                <T color={value < reserve ? red : green} bold>
                  {fmt(value)}
                </T>
              </Row>
            ))}
            <Why>
              <T>
                {fmt(p.opening)} − {fmt(cost)} = {fmt(p.points[0].balance)}{" "}
                today
              </T>
              {p.points
                .filter((x) => x.income || x.bills || x.savings)
                .map((x) => (
                  <Small key={x.date}>
                    {nice(x.date)} ·{" "}
                    {x.income ? "+" + fmt(x.income) + " pay " : ""}
                    {x.bills ? "−" + fmt(x.bills) + " bills " : ""}
                    {x.savings ? "−" + fmt(x.savings) + " saved " : ""}={" "}
                    {fmt(x.balance)}
                  </Small>
                ))}
              <Small>
                Balance on day {h} · {fmt(p.end)}. Everyday spending is extra.
              </Small>
            </Why>
            {risk && wait && (
              <Button
                label={"Remind me on " + nice(wait)}
                icon="bell"
                on={async () => {
                  await recheck(wait);
                  Alert.alert("Reminder set", nice(wait) + " at 10 am");
                }}
              />
            )}
            {risk && p.limit > 0 && (
              <Button
                alt
                label={"Try " + fmt(p.limit) + " instead"}
                on={() => set(String(p.limit / 100))}
              />
            )}
          </Card>
          <Card>
            <Title>What if plans change?</Title>
            <Toggle
              label="Salary arrives 7 days late"
              active={delay}
              on={() => late(!delay)}
            />
            <Rule />
            <Toggle
              label={fmt(200000) + " repair on day 2"}
              active={shock}
              on={() => repair(!shock)}
            />
          </Card>
          <Small>
            Only scheduled payments are included. Trying a price won’t change
            your ledger.
          </Small>
        </>
      )}
    </Page>
  );
}
