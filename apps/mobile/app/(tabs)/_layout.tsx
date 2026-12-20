import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBook } from "../../src/db/state";
import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { green, muted, line } from "../../src/components/ui";
const tabs = [
  ["index", "Home", "home"],
  ["ledger", "Ledger", "list"],
  ["simulate", "Plan", "trending-up"],
  ["leaks", "Leaks", "droplet"],
  ["copilot", "Coach", "message-circle"],
] as const;
export default function Layout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      key={useBook().generation}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: green,
        tabBarInactiveTintColor: muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          borderTopColor: line,
          height: 66 + bottom,
          paddingTop: 5,
          paddingBottom: bottom + 8,
        },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
      }}
    >
      {tabs.map(([name, title, icon]) => (
        <Tabs.Screen
          name={name}
          key={name}
          options={{
            title,
            tabBarIcon: ({ color }) => (
              <Feather name={icon} size={21} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
