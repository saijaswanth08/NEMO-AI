import * as N from "expo-notifications";
import { report, type State } from "./finance";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export const reminders = {
  budget: "Monthly budget check",
  saving: "Weekly savings check",
  summary: "Monthly spending review",
  limit: "Spending limit alerts",
};
export async function sync(prefs: State["prefs"]) {
  await N.cancelAllScheduledNotificationsAsync();
  if (!Object.values(prefs).some(Boolean)) return;
  await N.setNotificationChannelAsync("finance", {
    name: "Nemo reminders",
    importance: N.AndroidImportance.DEFAULT,
  });
  if (!(await N.requestPermissionsAsync()).granted)
    throw new Error("Enable notifications in Android settings.");
  for (const [key, title] of Object.entries(reminders)) {
    if (!prefs[key] || key === "limit") continue;
    const time = { hour: 9, minute: 0, channelId: "finance" };
    await N.scheduleNotificationAsync({
      content: {
        title,
        body: "Open Nemo to review your plan.",
        data: { screen: key === "summary" ? "ledger" : "plan" },
      },
      trigger:
        key === "saving"
          ? { ...time, type: N.SchedulableTriggerInputTypes.WEEKLY, weekday: 1 }
          : {
              ...time,
              type: N.SchedulableTriggerInputTypes.MONTHLY,
              day: key === "summary" ? 28 : 1,
            },
    });
  }
}
export async function checkLimit(prev: State, next: State) {
  if (!next.prefs.limit) return;
  const a = report(prev),
    b = report(next);
  for (const [key, max] of Object.entries(next.limits)) {
    const val = (r: typeof a) =>
      key === "Monthly"
        ? r.spent
        : r.breakdown.find((d) => d.category === key)?.total || 0;
    if (val(a) < max && val(b) >= max) {
      await N.scheduleNotificationAsync({
        content: {
          title: "Budget reached",
          body: "Review your spending in Nemo.",
          data: { screen: "plan" },
        },
        trigger: null,
      });
      break;
    }
  }
}
