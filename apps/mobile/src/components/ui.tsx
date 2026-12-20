import React, { useEffect, useRef, useState, ReactNode } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Animated,
  Modal,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
export const ink = "#112E30",
  mint = "#CCF588",
  muted = "#526A68",
  red = "#A33821",
  green = "#006D53",
  bg = "#F6F6F1",
  line = "#E3E5DC";
type Icon = React.ComponentProps<typeof Feather>["name"];
type Kids = { children: ReactNode };
export const s = StyleSheet.create({
  stack: { gap: 14 },
  grow: { flex: 1 },
  page: { flex: 1, backgroundColor: bg },
  card: {
    borderRadius: 18,
    padding: 18,
    gap: 11,
    backgroundColor: "white",
    borderColor: line,
    borderWidth: 1,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 9, flexWrap: "wrap" },
  label: { fontSize: 12, fontWeight: "700", letterSpacing: 0.75, color: muted },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#B7CCC4",
    borderRadius: 13,
    backgroundColor: "#FFF",
    fontSize: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: ink,
  },
});
export function T({
  children,
  size = 15,
  color = ink,
  bold = false,
}: Kids & { size?: number; color?: string; bold?: boolean }) {
  return (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: bold ? "700" : "400",
        lineHeight: Math.round(size * 1.35),
        letterSpacing: size > 24 ? -1 : 0,
        fontVariant: ["tabular-nums"],
      }}
    >
      {children}
    </Text>
  );
}
export const Small = ({ children }: Kids) => (
  <T size={14} color={muted}>
    {children}
  </T>
);
export const Label = ({ children }: Kids) => (
  <Text style={s.label}>{children}</Text>
);
export const Title = ({ children }: Kids) => (
  <T bold size={18}>
    {children}
  </T>
);
export const Row = ({ children }: Kids) => (
  <View style={s.row}>{children}</View>
);
export const Card = ({ children, tint }: Kids & { tint?: string }) => (
  <View
    style={[s.card, tint ? { backgroundColor: tint, borderColor: tint } : null]}
  >
    {children}
  </View>
);
export function Button({
  label,
  icon,
  on,
  alt = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  icon?: Icon;
  on: () => unknown;
  alt?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const [busy, set] = useState(false);
  const color = danger ? red : alt ? ink : "white";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={async () => {
        try {
          set(true);
          await on();
        } catch (e) {
          Alert.alert(
            "NemoPulse",
            e instanceof Error ? e.message : "Please retry.",
          );
        } finally {
          set(false);
        }
      }}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 9,
        backgroundColor: danger ? "#FDEAE1" : alt ? "#EBEFE9" : ink,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        opacity: pressed || disabled || busy ? 0.55 : 1,
      })}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        icon && <Feather name={icon} size={18} color={color} />
      )}
      <Text
        style={{
          color,
          fontSize: 15,
          fontWeight: "600",
          flexShrink: 1,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Choice<A extends string>({
  items,
  value,
  on,
}: {
  items: readonly A[];
  value: A;
  on: (a: A) => void;
}) {
  const [expanded, toggle] = useState(false);
  if (items.length > 4)
    return (
      <View style={{ gap: 6 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => toggle(!expanded)}
          style={[
            s.row,
            {
              minHeight: 48,
              padding: 12,
              borderColor: line,
              borderWidth: 1,
              borderRadius: 12,
              backgroundColor: "white",
            },
          ]}
        >
          <Feather name="tag" color={green} size={17} />
          <View style={s.grow}>
            <T bold>{value === "All" ? "All categories" : value}</T>
          </View>
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={ink}
          />
        </Pressable>
        {expanded && (
          <Row>
            {items.map((a) => (
              <Button
                key={a}
                alt={a !== value}
                label={a}
                on={() => {
                  on(a);
                  toggle(false);
                }}
              />
            ))}
          </Row>
        )}
      </View>
    );
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: "#E9EDE6",
        padding: 4,
        borderRadius: 15,
      }}
    >
      {items.map((a) => (
        <Pressable
          key={a}
          accessibilityLabel={a}
          accessibilityRole="radio"
          accessibilityState={{ checked: a === value }}
          onPress={() => on(a)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            borderRadius: 11,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 4,
            backgroundColor:
              a === value ? ink : pressed ? "#DCE4DA" : "transparent",
          })}
        >
          <Text
            style={{
              color: a === value ? "white" : ink,
              fontWeight: "600",
              fontSize: 14,
              textAlign: "center",
            }}
          >
            {a.charAt(0).toUpperCase() + a.slice(1)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function IconButton({
  icon,
  label,
  on,
}: {
  icon: Icon;
  label: string;
  on: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={on}
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#E8EDE6",
      }}
    >
      <Feather name={icon} color={ink} size={21} />
    </TouchableOpacity>
  );
}
export const Rule = () => <View style={{ height: 1, backgroundColor: line }} />;
export function Toggle({
  label,
  on,
  active,
}: {
  label: string;
  on: () => void;
  active: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      onPress={on}
      style={[s.row, { minHeight: 46 }]}
    >
      <View style={s.grow}>
        <T>{label}</T>
      </View>
      <View
        style={{
          width: 45,
          padding: 3,
          borderRadius: 16,
          backgroundColor: active ? green : "#CCD3CE",
          alignItems: active ? "flex-end" : "flex-start",
        }}
      >
        <View
          style={{
            width: 21,
            height: 21,
            borderRadius: 12,
            backgroundColor: "white",
          }}
        />
      </View>
    </Pressable>
  );
}
export function nice(date: string) {
  const [, mo, d] = date.split("-");
  return (
    Number(d) +
    " " +
    [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ][Number(mo) - 1]
  );
}
export function Field({
  label,
  value,
  on,
  num,
  multi,
  placeholder,
  secret,
}: {
  label: string;
  value: string;
  on: (v: string) => void;
  num?: boolean;
  multi?: boolean;
  placeholder?: string;
  secret?: boolean;
}) {
  const [focused, focus] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      <Small>{label}</Small>
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={muted}
        value={value}
        onChangeText={on}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        style={[
          s.input,
          focused && { borderColor: green, borderWidth: 2 },
          multi && { minHeight: 85, textAlignVertical: "top" },
        ]}
        multiline={multi}
        secureTextEntry={secret}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={multi ? 16000 : 100}
        keyboardType={num ? "decimal-pad" : "default"}
      />
    </View>
  );
}
export function Page({
  children,
  title,
  right,
  full = false,
}: Kids & { title: string; right?: ReactNode; full?: boolean }) {
  return (
    <SafeAreaView style={s.page} edges={full ? ["top", "bottom"] : ["top"]}>
      <View
        style={[
          s.row,
          { paddingHorizontal: 18, paddingVertical: 7, minHeight: 61 },
        ]}
      >
        <View style={s.grow}>
          <Text
            style={{
              fontSize: 25,
              fontWeight: "700",
              letterSpacing: -0.8,
              color: ink,
            }}
          >
            {title}
          </Text>
        </View>
        {right}
      </View>
      <KeyboardAvoidingView style={s.grow} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: 15,
            paddingHorizontal: 17,
            paddingTop: 6,
            paddingBottom: 48,
          }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Sheet({
  title,
  close,
  children,
}: Kids & { title: string; close: () => void }) {
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <Page
        full
        title={title}
        right={<IconButton label="Close" icon="x" on={close} />}
      >
        {children}
      </Page>
    </Modal>
  );
}
export function Why({ children }: Kids) {
  const [show, set] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={show ? "Hide details" : "Why?"}
        accessibilityState={{ expanded: show }}
        onPress={() => set(!show)}
        style={[s.row, { minHeight: 44 }]}
      >
        <Feather name="info" size={16} color={green} />
        <T bold color={green} size={14}>
          {show ? "Hide details" : "Why?"}
        </T>
        <Feather
          name={show ? "chevron-up" : "chevron-down"}
          size={16}
          color={green}
        />
      </Pressable>
      {show && children}
    </View>
  );
}
export function Bar({ ratio }: { ratio: number }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: "#E5EEE8" }}>
      <View
        style={{
          height: 8,
          borderRadius: 4,
          backgroundColor: ratio > 1 ? red : green,
          width: (Math.min(1, Math.max(0, ratio)) * 100 + "%") as `${number}%`,
        }}
      />
    </View>
  );
}
export function Mascot() {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence(
        [0, -6].map((toValue) =>
          Animated.timing(y, {
            toValue,
            duration: 1100,
            useNativeDriver: true,
          }),
        ),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [y]);
  return (
    <Animated.Image
      source={require("../../assets/foreground.png")}
      accessible
      accessibilityLabel="Nemo, your local assistant"
      style={{
        width: 88,
        height: 75,
        transform: [{ translateY: y }],
        marginVertical: -16,
        marginRight: -10,
      }}
    />
  );
}
