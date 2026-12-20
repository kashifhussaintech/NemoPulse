import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { Alert } from "react-native";
import { Ledger } from "../types";
import { money } from "../engine/core";
import { purge } from "../services/sync";
import { load, save } from "./repository";
import { blank } from "./seed";
import { clear, checkThresholds } from "../services/reminders";
import { Page, Button, T } from "../components/ui";
interface State {
  generation: number;
  l: Ledger;
  commit: (v: Ledger, replace?: boolean) => Promise<void>;
  fmt: (n: number) => string;
}
const Context = createContext<State | null>(null);
export function useBook() {
  const c = useContext(Context);
  if (!c) throw Error("No ledger");
  return c;
}
export function confirm(
  title: string,
  detail: string,
  fn: () => Promise<void>,
) {
  Alert.alert(title, detail, [
    { text: "Cancel", style: "cancel" },
    {
      text: "Confirm",
      style: "destructive",
      onPress: () => {
        fn().catch((e) => Alert.alert("Check your vault", String(e)));
      },
    },
  ]);
}
export function Book({ children }: { children: ReactNode }) {
  const [generation, bump] = useState(0),
    [l, set] = useState<Ledger>(),
    [err, error] = useState(""),
    busy = useRef(false);
  async function init() {
    try {
      error("");
      set(await load());
    } catch (e) {
      error(String(e));
    }
  }
  useEffect(() => {
    void init();
  }, []);
  async function commit(v: Ledger, replace = false) {
    if (busy.current) throw Error("Saving. Please retry.");
    busy.current = true;
    try {
      await save(v);
      set(v);
      if (replace) bump((i) => i + 1);
      else if (l) void checkThresholds(l, v).catch(() => undefined);
      if (replace)
        try {
          await clear();
        } catch {
          Alert.alert(
            "Check Android reminders",
            "Existing reminders may still be active.",
          );
        }
    } finally {
      busy.current = false;
    }
  }
  if (!l)
    return (
      <Page title="NemoPulse">
        <T>{err || "Opening your vault…"}</T>
        {!!err && (
          <>
            <Button label="Try again" on={init} />
            <Button
              danger
              label="Reset Data"
              on={() =>
                confirm(
                  "Erase local vault?",
                  "This also clears local backups.",
                  async () => {
                    await purge();
                    await commit(blank(), true);
                  },
                )
              }
            />
          </>
        )}
      </Page>
    );
  return (
    <Context.Provider
      value={{ generation, l, commit, fmt: (n) => money(n, l.currency) }}
    >
      {children}
    </Context.Provider>
  );
}
