import { useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import { useBook } from "../../src/db/state";
import { categories, Entry } from "../../src/types";
import {
  Button,
  Card,
  Choice,
  Field,
  Page,
  Small,
  T,
  green,
  s,
} from "../../src/components/ui";
import Capture from "../../src/components/Capture";
export default function Ledger() {
  const { l, fmt } = useBook();
  const [q, search] = useState(""),
    [date, filter] = useState(""),
    [category, pick] = useState<string>("All"),
    [edit, set] = useState<Entry | true | "pdf">(),
    [filters, expand] = useState(false),
    [limit, more] = useState(25);
  const rows = l.entries
    .filter(
      (e) =>
        (category === "All" || e.category === category) &&
        e.date.startsWith(date.trim()) &&
        (e.merchant + " " + e.kind + " " + e.amount / 100)
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page
      title="Ledger"
      right={<Button icon="plus" label="Add" on={() => set(true)} />}
    >
      <Button
        alt
        icon="file-text"
        label="Import statement"
        on={() => set("pdf")}
      />
      <Field
        label="Find a payment"
        placeholder="Merchant, income, expense or amount"
        value={q}
        on={search}
      />
      <Button
        icon="sliders"
        alt
        label={
          filters
            ? "Hide filters"
            : category !== "All" || date
              ? "Edit filters"
              : "Filter by date or category"
        }
        on={() => expand(!filters)}
      />
      {category !== "All" || date || q ? (
        <Button
          alt
          icon="x"
          label="Clear search and filters"
          on={() => {
            search("");
            filter("");
            pick("All");
            expand(false);
          }}
        />
      ) : null}
      {filters && (
        <>
          <Field
            label="Date or month"
            placeholder="YYYY-MM-DD or YYYY-MM"
            value={date}
            on={filter}
          />
          <Choice items={["All", ...categories]} value={category} on={pick} />
        </>
      )}
      <Small>{rows.length} entries · tap a row to edit or delete</Small>
      <Card>
        {!rows.length && <T>No matching entries.</T>}
        {rows.slice(0, limit).map((e) => (
          <Pressable
            accessibilityRole="button"
            key={e.id}
            style={({ pressed }) => [
              s.row,
              { minHeight: 56, opacity: pressed ? 0.55 : 1 },
            ]}
            onPress={() => set(e)}
          >
            <View style={s.grow}>
              <T bold>{e.merchant}</T>
              <Small>
                {e.date} · {e.category}
              </Small>
            </View>
            <T bold color={e.kind === "income" ? green : undefined}>
              {e.kind === "income" ? "+" : "−"}
              {fmt(e.amount)}
            </T>
            <Feather name="chevron-right" color={green} size={16} />
          </Pressable>
        ))}
      </Card>
      {rows.length > limit && (
        <Button alt label="Show more" on={() => more(limit + 25)} />
      )}
      {edit && (
        <Capture
          mode={edit === "pdf" ? "PDF" : "Manual"}
          entry={typeof edit === "object" ? edit : undefined}
          close={() => set(undefined)}
        />
      )}
    </Page>
  );
}
