import { useState } from "react";
import { ToastAndroid, Pressable, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { categories, Entry, Draft } from "../types";
import { key, minor, today, validDate } from "../engine/core";
import { parseNote, statement } from "../engine/voiceTextParser";
import { scan, listen } from "../services/capture";
import { useBook, confirm } from "../db/state";
import {
  Button,
  Card,
  Choice,
  Field,
  Row,
  Sheet,
  Small,
  T,
  Title,
  red,
} from "./ui";
type Form = Omit<Draft, "amount"> & { value: string };
function form(e: Draft): Form {
  const { amount, ...rest } = e;
  return { ...rest, value: amount ? String(amount / 100) : "" };
}
const empty = (): Form => ({
  merchant: "",
  date: today(),
  kind: "expense",
  category: "Other",
  value: "",
  confidence: 0,
});
export function Voice({ accept }: { accept: (text: string) => void }) {
  const [status, set] = useState("");
  return (
    <View>
      <Button
        icon="mic"
        label="Start recording"
        alt
        on={async () => {
          try {
            accept(await listen(set));
            set("");
          } catch (e) {
            set(String(e));
          }
        }}
      />
      {!!status && <T>{status}</T>}
    </View>
  );
}
import { Feather } from "@expo/vector-icons";
import { Rule, s, green } from "./ui";
export type Mode = "Manual" | "Voice" | "Scan" | "PDF";
export default function Capture({
  close,
  entry,
  initial = "",
  mode = "Manual",
}: {
  close: () => void;
  entry?: Entry;
  initial?: string;
  mode?: Mode;
}) {
  const { l, commit, fmt } = useBook();
  const [text, note] = useState(initial),
    [status, msg] = useState(""),
    [busy, run] = useState(false);
  const [rows, set] = useState<Form[]>(
    entry
      ? [form({ ...entry, confidence: 0 })]
      : initial
        ? parseNote(initial).map(form)
        : mode === "Manual"
          ? [empty()]
          : [],
  );
  const [index, pick] = useState(rows.length === 1 ? 0 : -1);
  function start(ds: Draft[]) {
    if (!ds.length || ds.length > 200) {
      msg("Check the amount or paste up to 200 statement rows.");
      return;
    }
    set(ds.map(form));
    msg("");
    pick(ds.length === 1 ? 0 : -1);
  }
  async function read(source: "Camera" | "Image" | "PDF") {
    try {
      msg("Reading on this device…");
      run(true);
      const ds = await scan(source);
      msg("");
      if (ds.length) start(ds);
    } catch (e) {
      msg(e instanceof Error ? e.message : "Could not open this file.");
    } finally {
      run(false);
    }
  }
  const seen = new Set(l.entries.filter((e) => e.id !== entry?.id).map(key));
  const checked = rows.map(({ value, confidence, ...r }) => {
    const data = { ...r, amount: minor(value), merchant: r.merchant.trim() };
    const valid =
      !!data.merchant &&
      data.amount > 0 &&
      validDate(data.date) &&
      data.date <= today();
    const duplicate = seen.has(key(data));
    if (valid) seen.add(key(data));
    return { data, valid, duplicate };
  });
  const accepted = checked.filter((x) => x.valid && !x.duplicate),
    current = rows[index],
    check = checked[index];
  function edit(patch: Partial<Form>) {
    set(rows.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  }
  function remove() {
    set(rows.filter((_, i) => i !== index));
    pick(-1);
  }
  async function approve() {
    if (!accepted.length || checked.some((x) => !x.valid)) return;
    const added = accepted.map((x) => ({
      ...x.data,
      id: entry?.id ?? randomUUID(),
    }));
    await commit({
      ...l,
      entries: [...l.entries.filter((e) => e.id !== entry?.id), ...added],
    });
    ToastAndroid.show(
      entry
        ? "Changes saved"
        : added.length === 1
          ? "Entry saved"
          : added.length + " entries saved",
      ToastAndroid.SHORT,
    );
    close();
  }
  const action = (
    <Button
      disabled={!accepted.length || checked.some((x) => !x.valid)}
      icon="check"
      label={
        entry
          ? "Save changes"
          : rows.length === 1
            ? "Save entry"
            : "Import " + accepted.length + " of " + rows.length
      }
      on={approve}
    />
  );
  const caption = entry
    ? "Edit entry"
    : rows.length > 1
      ? "Review entries"
      : rows.length
        ? "New entry"
        : mode === "PDF"
          ? "Bank statement"
          : mode === "Scan"
            ? "Receipt or UPI"
            : "Voice note";
  return (
    <Sheet title={caption} close={close}>
      {!rows.length ? (
        <Card>
          {mode === "Scan" ? (
            <>
              <T>Choose a clear image with the merchant and total.</T>
              <Button
                disabled={busy}
                icon="camera"
                label="Take photo"
                on={() => read("Camera")}
              />
              <Button
                disabled={busy}
                alt
                icon="image"
                label="Choose image"
                on={() => read("Image")}
              />
            </>
          ) : mode === "PDF" ? (
            <>
              <T>
                Choose an unlocked text statement. Check every row before
                importing.
              </T>
              <Button
                icon="file-text"
                disabled={busy}
                label="Choose PDF"
                on={() => read("PDF")}
              />
              <Small>
                Up to 8 MB and 25 pages. Scans and some bank formats aren’t
                supported.
              </Small>
              <Rule />
              <Field
                multi
                label="Or paste statement rows"
                placeholder="18/12/2026 Metro ticket 50.00 DR"
                value={text}
                on={note}
              />
              <Button
                alt
                disabled={!text.trim() || busy}
                label="Review pasted rows"
                on={() => start(statement(text))}
              />
            </>
          ) : (
            <>
              <T>Speak for up to seven seconds, then check the words below.</T>
              <Voice accept={note} />
              <Field
                multi
                label="Your note"
                placeholder="Aaj chai pe 180 kharch kiye"
                value={text}
                on={note}
              />
              <Button
                label="Review note"
                disabled={!text.trim()}
                on={() => start(parseNote(text))}
              />
              <Small>For shared bills, change the amount to your share.</Small>
            </>
          )}
          {!!status && <T color={busy ? green : red}>{status}</T>}
          <Button
            alt
            disabled={busy}
            label="Enter manually"
            on={() => {
              set([empty()]);
              pick(0);
            }}
          />
        </Card>
      ) : current ? (
        <Card>
          {current.confidence > 0 && (
            <Small>
              Estimated match {current.confidence}% · check the values
            </Small>
          )}
          <Choice
            items={["expense", "income"] as const}
            value={current.kind}
            on={(kind) => edit({ kind })}
          />
          <Field
            num
            label={"Amount in " + l.currency}
            placeholder="0.00"
            value={current.value}
            on={(value) => edit({ value })}
          />
          <Field
            label="Merchant or source"
            placeholder="e.g. Metro"
            value={current.merchant}
            on={(merchant) => edit({ merchant })}
          />
          <Small>Category</Small>
          <Choice
            items={categories}
            value={current.category}
            on={(category) => edit({ category })}
          />
          <Field
            label="Date · YYYY-MM-DD"
            value={current.date}
            on={(date) => edit({ date })}
          />
          {!check.valid && (
            <Small>
              Enter a positive amount, a name and a valid date up to today.
            </Small>
          )}
          {check.duplicate && (
            <T color={red}>This payment already exists. It will be skipped.</T>
          )}
          {rows.length > 1 ? (
            <>
              <Button label="Back to review" on={() => pick(-1)} />
              <Button danger label="Remove this row" on={remove} />
            </>
          ) : (
            action
          )}
          {entry && (
            <Button
              danger
              icon="trash-2"
              label="Delete entry"
              on={() =>
                confirm("Delete entry?", entry.merchant, async () => {
                  await commit({
                    ...l,
                    entries: l.entries.filter((e) => e.id !== entry.id),
                  });
                  close();
                })
              }
            />
          )}
          {!entry && rows.length === 1 && mode !== "Manual" && (
            <Button
              alt
              label="Start again"
              on={() => {
                set([]);
                pick(-1);
                msg("");
              }}
            />
          )}
        </Card>
      ) : (
        <>
          <Card>
            <Title>{accepted.length} ready to save</Title>
            <Small>
              Tap a row to edit. Check for missing lines. Duplicates are
              skipped.
            </Small>
            {checked.map(({ data: e, valid, duplicate }, i) => (
              <View key={i}>
                <Rule />
                <Pressable
                  accessibilityRole="button"
                  style={[s.row, { minHeight: 67, paddingTop: 6 }]}
                  onPress={() => pick(i)}
                >
                  <View style={s.grow}>
                    <T bold>{e.merchant || "Missing name"}</T>
                    <Small>
                      {e.date} · {e.category}
                    </Small>
                    <T size={13} color={!valid || duplicate ? red : green}>
                      {!valid
                        ? "Needs editing"
                        : duplicate
                          ? "Duplicate · skipped"
                          : rows[i].confidence + "% match"}
                    </T>
                  </View>
                  <T bold>
                    {e.amount
                      ? (e.kind === "income" ? "+" : "−") + fmt(e.amount)
                      : "—"}
                  </T>
                  <Feather name="edit-2" size={16} />
                </Pressable>
              </View>
            ))}
            {action}
          </Card>
          <Button
            alt
            label="Start again"
            on={() => {
              set([]);
              pick(-1);
            }}
          />
        </>
      )}
    </Sheet>
  );
}
