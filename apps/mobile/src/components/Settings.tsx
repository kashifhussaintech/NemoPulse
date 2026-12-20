import { useState } from "react";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { blank, seed } from "../db/seed";
import { confirm, useBook } from "../db/state";
import { backup, purge, restore } from "../services/sync";
import { clear, schedule } from "../services/reminders";
import { Button, Card, Field, Sheet, Small, T, Title, Choice } from "./ui";
export default function Settings({ close }: { close: () => void }) {
  const router = useRouter(),
    { l, commit } = useBook(),
    [code, set] = useState(""),
    [message, msg] = useState(""),
    [mode, pick] = useState("Device");
  return (
    <Sheet title="Settings" close={close}>
      <Card>
        <Title>{l.demo ? "Demo ledger" : "Personal ledger"}</Title>
        <Small>
          Encrypted on this device. No account required. Voice, images and
          statements are processed locally.
        </Small>
        <Button
          label="Income, currency & bills"
          on={() => {
            close();
            router.push("/onboarding");
          }}
        />
        <Button
          alt
          label={l.demo ? "Turn off demo & start fresh" : "Load demo data"}
          on={() =>
            confirm(
              "Replace active ledger?",
              "Back up first to keep your current entries. Alerts will be cleared.",
              async () => {
                await commit(l.demo ? blank() : seed(), true);
                close();
                if (l.demo) router.push("/onboarding");
              },
            )
          }
        />
        {l.demo && (
          <Button
            alt
            label="Restore demo scenario"
            on={() =>
              confirm(
                "Reset demo?",
                "Replace all active records with fresh examples.",
                async () => {
                  await commit(seed(), true);
                  close();
                },
              )
            }
          />
        )}
      </Card>
      <Card>
        <Title>Privacy vault</Title>
        <Small>
          Keep the code private. Anyone with the code and snapshot can recover
          this ledger. A lost code cannot be recovered.
        </Small>
        {process.env.EXPO_PUBLIC_API_URL?.startsWith("https://") ? (
          <Choice items={["Device", "Device + cloud"]} value={mode} on={pick} />
        ) : (
          <Small>Device only. This build has no cloud server configured.</Small>
        )}
        <Small>
          Device backups can only be restored here. Uninstalling erases them.
        </Small>
        <Button
          icon="lock"
          label="Create backup"
          on={async () => {
            const r = await backup(l, mode !== "Device");
            set(r.code);
            msg(r.message);
          }}
        />
        <Field
          secret
          label="Sync code · 64 characters"
          value={code}
          on={(v) => {
            set(v);
            msg("");
          }}
        />
        {!!message && <T>{message}</T>}
        <Button
          alt
          label="Copy code"
          disabled={code.length !== 64}
          on={async () => {
            await Clipboard.setStringAsync(code);
            msg("Code copied. Store it privately and clear your clipboard.");
          }}
        />
        <Button
          alt
          icon="download"
          label="Restore with code"
          disabled={!/^[a-f0-9]{64}$/i.test(code.trim())}
          on={() =>
            confirm(
              "Replace active ledger?",
              "The saved entries will replace your current ledger. Reminders will be cleared.",
              async () => {
                await commit(await restore(code, mode !== "Device"), true);
                close();
              },
            )
          }
        />
      </Card>
      <Card>
        <Title>Reminders</Title>
        <Small>
          Refresh bill alerts for 60 days and check current caps. This replaces
          all reminders, including weekly and payday reviews.
        </Small>
        <Button
          alt
          icon="bell"
          label="Refresh alerts"
          on={async () => msgAlert(await schedule(l))}
        />
        <Button
          alt
          label="Clear reminders"
          on={async () => {
            await clear();
            msgAlert("Reminders cleared.");
          }}
        />
      </Card>
      <Button
        danger
        icon="trash-2"
        label="Reset Data"
        on={() =>
          confirm(
            "Erase local data?",
            "This clears the ledger, reminders and device snapshots. Cloud copies remain.",
            async () => {
              await purge();
              await commit(blank(), true);
              set("");
              close();
            },
          )
        }
      />
    </Sheet>
  );
}
import { Alert } from "react-native";
function msgAlert(s: string) {
  Alert.alert("Reminders", s);
}
