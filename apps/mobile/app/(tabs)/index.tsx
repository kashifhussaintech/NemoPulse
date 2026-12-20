import { useState } from "react";
import { View, Pressable, Text } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useBook } from "../../src/db/state";
import { stats, today } from "../../src/engine/core";
import { simulate } from "../../src/engine/cashFlowSimulator";
import { health } from "../../src/engine/healthScore";
import {
  Bar,
  Button,
  Card,
  Mascot,
  Page,
  Row,
  Small,
  T,
  Title,
  Why,
  ink,
  mint,
  red,
  green,
  s,
  nice,
  Rule,
  IconButton,
} from "../../src/components/ui";
import Capture, { Mode } from "../../src/components/Capture";
import Settings from "../../src/components/Settings";
export default function Home() {
  const router = useRouter(),
    { l, fmt } = useBook(),
    [mode, set] = useState<Mode | "settings">(),
    close = () => set(undefined);
  const x = stats(l),
    h = health(l),
    p = simulate(l, 0, 30);
  const next = p.points.find((a) => a.bills > 0),
    now = today();
  return (
    <Page
      title="NemoPulse"
      right={
        <Row>
          {l.demo && (
            <Pressable
              accessibilityRole="button"
              onPress={() => set("settings")}
              style={{ justifyContent: "center", minHeight: 44, minWidth: 46 }}
            >
              <Small>Demo</Small>
            </Pressable>
          )}
          <IconButton
            icon="settings"
            label="Settings and privacy"
            on={() => set("settings")}
          />
        </Row>
      }
    >
      <View
        style={{ backgroundColor: ink, borderRadius: 22, padding: 20, gap: 9 }}
      >
        <Row>
          <View style={s.grow}>
            <T color="#D2E4E0">Balance on {nice(now)}</T>
          </View>
          <Mascot />
        </Row>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontSize: 41,
            fontWeight: "700",
            letterSpacing: -1.7,
            color: "#FFF",
          }}
        >
          {fmt(x.balance)}
        </Text>
        <View
          style={{ backgroundColor: "#385154", height: 1, marginVertical: 5 }}
        />
        <Row>
          {[
            ["In", x.inflow],
            ["Out", x.outflow],
            ["Net", x.net],
          ].map(([label, n], i) => (
            <View style={s.grow} key={label}>
              <T color="#CEE2DC" size={13}>
                {label}
              </T>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  color: i === 2 ? mint : "white",
                  fontSize: 16,
                  fontWeight: "600",
                  marginTop: 4,
                }}
              >
                {fmt(+n)}
              </Text>
            </View>
          ))}
        </Row>
        <T size={12} color="#B1CAC3">
          This month · {l.currency}
        </T>
      </View>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {(
          [
            ["Manual", "plus", "Add"],
            ["Voice", "mic", "Speak"],
            ["Scan", "camera", "Scan"],
            ["PDF", "file-text", "Import"],
          ] as const
        ).map(([m, icon, label], i) => (
          <Pressable
            key={m}
            accessibilityLabel={label}
            accessibilityRole="button"
            onPress={() => set(m)}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              paddingVertical: 4,
              gap: 7,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <View
              style={{
                height: 50,
                width: 50,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: i === 0 ? mint : "#E3EBE3",
              }}
            >
              <Feather name={icon} color={ink} size={23} />
            </View>
            <T bold size={14}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      <Card>
        <Small>After bills and savings · next 30 days</Small>
        <T size={29} bold color={p.low.balance < 0 ? red : ink}>
          {fmt(p.low.balance)}
        </T>
        <T>
          {p.low.balance < 0
            ? "Shortfall expected on " + nice(p.shortfall!) + "."
            : "Your lowest planned balance is on " +
              nice(p.low.date) +
              "."}{" "}
          Daily spending is extra.
        </T>
        <Button
          label="Can I afford it?"
          icon="arrow-right"
          on={() => router.push("/simulate")}
        />
      </Card>
      <Title>Coming up</Title>
      <Card>
        {next ? (
          <Row>
            <Feather name="calendar" color={green} size={20} />
            <View style={s.grow}>
              <T bold>Bills due {nice(next.date)}</T>
            </View>
            <T bold>{fmt(next.bills)}</T>
          </Row>
        ) : (
          <Button
            label="Add recurring bills"
            alt
            on={() => router.push("/onboarding")}
          />
        )}
        <Rule />
        <T bold>Budget used · {Math.round(x.burn * 100)}%</T>
        <Bar ratio={x.burn} />
        {x.budgets
          .filter((b) => b.used >= 0.8 * b.cap)
          .map((b) => (
            <T key={b.name} color={red}>
              {b.name} · {fmt(b.used)} of {fmt(b.cap)}
            </T>
          ))}
        <Button
          alt
          label={"Check repeat charges · " + fmt(h.leaks)}
          icon="repeat"
          on={() => router.push("/leaks")}
        />
      </Card>
      <Card>
        <Row>
          <View style={s.grow}>
            <Title>Money health</Title>
          </View>
          <T size={22} bold color={green}>
            {h.score}/100
          </T>
        </Row>
        <Bar ratio={h.score / 100} />
        <Why>
          {h.parts.map((a, i) => (
            <View key={i}>
              <T bold>
                {a.points}/{a.max} · {a.label}
              </T>
              <Small>
                {i === 2 ? a.a + " / " + a.b : fmt(a.a) + " / " + fmt(a.b)}
              </Small>
            </View>
          ))}
          <Small>
            Monthly need is the higher of spending or bills. Missing inputs earn
            zero.
          </Small>
        </Why>
      </Card>
      <Button
        alt
        label="Settings and privacy"
        icon="lock"
        on={() => set("settings")}
      />
      {mode === "settings" ? (
        <Settings close={close} />
      ) : (
        mode && <Capture mode={mode} close={close} />
      )}
    </Page>
  );
}
