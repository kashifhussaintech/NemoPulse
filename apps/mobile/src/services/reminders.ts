import * as N from "expo-notifications";
import { Ledger } from "../types";
import { shift, today, due, stats } from "../engine/core";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export async function schedule(l: Ledger, leak?: string) {
  await N.setNotificationChannelAsync("money", {
    name: "Money reminders",
    importance: N.AndroidImportance.DEFAULT,
  });
  if (!(await N.requestPermissionsAsync()).granted)
    throw Error(
      "Enable notifications in Android settings. In-app alerts remain active.",
    );
  const send = async (identifier: string, body: string, date: Date) =>
    N.scheduleNotificationAsync({
      identifier,
      content: { title: "NemoPulse", body },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: "money",
      },
    });
  if (leak) {
    await N.scheduleNotificationAsync({
      identifier: "leak-" + leak,
      content: {
        title: "NemoPulse",
        body: "Review the flagged payment in Leak Hunter.",
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 2,
        hour: 10,
        minute: 0,
        channelId: "money",
      },
    });
    return "Weekly review set for Mondays at 10 am.";
  }
  await N.cancelAllScheduledNotificationsAsync();
  let count = 0;
  for (let i = 1; i <= 60; i++) {
    const date = shift(today(), i);
    if (l.bills.some((b) => due(date, b.day))) {
      await send(
        "bill-" + date,
        "A scheduled bill is due today.",
        new Date(date + "T09:00:00"),
      );
      count++;
    }
  }
  if (stats(l).budgets.some((b) => b.used >= b.cap * 0.8)) {
    await send(
      "cap",
      "Check your budget thresholds.",
      new Date(Date.now() + 5000),
    );
    count++;
  }
  return count + " alerts set for the next 60 days.";
}
export async function clear() {
  await N.cancelAllScheduledNotificationsAsync();
}
export async function recheck(date: string) {
  await N.setNotificationChannelAsync("money", {
    name: "Money reminders",
    importance: N.AndroidImportance.DEFAULT,
  });
  if (!(await N.requestPermissionsAsync()).granted)
    throw Error("Enable alerts in Android settings to use payday reminders.");
  await N.scheduleNotificationAsync({
    identifier: "review-" + date,
    content: {
      title: "NemoPulse",
      body: "Did your pay arrive? Update the ledger and check the purchase again.",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(date + "T10:00:00"),
      channelId: "money",
    },
  });
}
export async function checkThresholds(before: Ledger, after: Ledger) {
  const prev = stats(before).budgets;
  const crossed = stats(after).budgets.some((b) => {
    const old = prev.find((r) => r.name === b.name);
    return [0.8, 1].some(
      (r) => b.used >= b.cap * r && (!old || old.used < old.cap * r),
    );
  });
  if (!crossed || !(await N.getPermissionsAsync()).granted) return;
  await N.scheduleNotificationAsync({
    identifier: "threshold",
    content: {
      title: "NemoPulse",
      body: "A category reached a budget threshold. Check Money alerts.",
    },
    trigger: null,
  });
}
