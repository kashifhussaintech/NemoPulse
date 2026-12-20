import { useState } from "react";
import { Alert, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useBook } from "../../src/db/state";
import { hunt, recurring } from "../../src/engine/leakHunter";
import { sum } from "../../src/engine/core";
import {
  Button,
  Card,
  Label,
  Page,
  Row,
  Small,
  T,
  Title,
  Why,
  Sheet,
  Field,
  ink,
  mint,
} from "../../src/components/ui";
import { schedule } from "../../src/services/reminders";
export default function Leaks() {
  const { l, fmt } = useBook(),
    signals = hunt(l).sort(
      (a, b) =>
        Number(b.type === "Price hike") - Number(a.type === "Price hike"),
    ),
    [draft, set] = useState(""),
    [subject, name] = useState("");
  const repeat = recurring(signals);
  return (
    <Page title="Leak Hunter">
      <Card tint={ink}>
        <LabelLight />
        <T bold size={30} color="white">
          {fmt(sum(repeat.map((x) => x.entry.amount)))}
        </T>
        <T color={mint}>
          {repeat.length} possible recurring charges · latest amounts
        </T>
      </Card>
      <Small>Check each payment before you cancel or dispute it.</Small>
      {!signals.length && (
        <Card>
          <T>
            No recent patterns found. Add older transactions to compare
            payments.
          </T>
        </Card>
      )}
      {signals.map(({ entry: e, type, previous, count }, i) => {
        const cancel = type === "Price hike" || type === "Renewal";
        function generate() {
          name(
            (cancel ? "Cancel renewal" : "Review payment") + " · " + e.merchant,
          );
          set(
            "Hello,\n\nI’m writing about " +
              e.merchant +
              " on " +
              e.date +
              " for " +
              fmt(e.amount) +
              ". " +
              (cancel
                ? "Please cancel future renewals and confirm the last day of access and any remaining charges."
                : type === "Duplicate"
                  ? "I see two matching entries. Please verify whether I was charged twice and reverse any duplicate payment."
                  : "Please send an itemised breakdown and explain how to dispute an incorrect charge.") +
              "\n\nThank you.",
          );
        }
        return (
          <Card key={e.id + type + i}>
            <Label>
              {type.toUpperCase()} / {e.date}
            </Label>
            <Title>
              {e.merchant} · {fmt(e.amount)}
            </Title>
            {type === "Price hike" && (
              <T>Up {fmt(e.amount - previous)} since the previous charge.</T>
            )}
            <Why>
              <Small>
                {type === "Duplicate"
                  ? "Matching date, merchant, direction and amount: " +
                    fmt(e.amount)
                  : type === "Spike"
                    ? fmt(e.amount) +
                      " vs " +
                      fmt(previous) +
                      " average over " +
                      count +
                      " earlier " +
                      e.category +
                      " entries."
                    : count +
                      " payments in the last 100 days. Previous " +
                      fmt(previous) +
                      ", latest " +
                      fmt(e.amount) +
                      ". Monthly spacing or three small repeats."}
              </Small>
            </Why>
            <Row>
              <Button
                label={cancel ? "Draft cancellation" : "Draft dispute"}
                on={generate}
              />
              <Button
                alt
                icon="bell"
                label="Remind weekly"
                on={async () =>
                  Alert.alert("Reminder", await schedule(l, e.id))
                }
              />
            </Row>
          </Card>
        );
      })}
      {!!subject && (
        <Sheet title="Email draft" close={() => name("")}>
          <Title>{subject}</Title>
          <Field label="Review before sending" multi value={draft} on={set} />
          <Button
            label="Open email app"
            disabled={!draft.trim()}
            on={() =>
              Linking.openURL(
                "mailto:?subject=" +
                  encodeURIComponent(subject) +
                  "&body=" +
                  encodeURIComponent(draft),
              )
            }
          />
          <Button
            alt
            label="Copy draft"
            disabled={!draft.trim()}
            on={async () => {
              await Clipboard.setStringAsync(draft);
              Alert.alert("Copied");
            }}
          />
          <Small>
            Add the verified provider address yourself. NemoPulse never sends a
            message or cancels a payment.
          </Small>
        </Sheet>
      )}
    </Page>
  );
}
function LabelLight() {
  return (
    <T bold color={mint} size={12}>
      REPEAT PAYMENTS
    </T>
  );
}
