import { Alert, Switch, View } from "react-native";
import { router } from "expo-router";
import { useNemo } from "../../src/store";
import { Page, Card, Label, T, Btn, muted, row } from "../../src/ui";
import { reminders, sync } from "../../src/reminders";
export default function Settings() {
  const { s, email, logout, work, save, googleEnabled, googleLogin } =
    useNemo();
  return (
    <Page>
      <Label>Workspace</Label>
      <T size={31} bold>
        Settings
      </T>
      <Card>
        <T bold size={21}>
          {s.profile.name}
        </T>
        <T color={muted}>{email}</T>
        {googleEnabled && <Btn soft title="Connect Google" on={googleLogin} />}
        <Btn
          soft
          title="Profile & financial answers"
          on={() => router.push("/setup")}
        />
        <Btn
          soft
          title="Manage income and expenses"
          on={() => router.push("/ledger")}
        />
        <Btn
          soft
          title="Conversation history"
          on={() => router.push("/history")}
        />
      </Card>
      <Card>
        <Label>Reminders</Label>
        {Object.entries(reminders).map(([k, title]) => (
          <View key={k} style={{ ...row, justifyContent: "space-between" }}>
            <T>{title}</T>
            <Switch
              accessibilityLabel={title}
              value={!!s.prefs[k]}
              onValueChange={(v) =>
                work(async () => {
                  const prefs = { ...s.prefs, [k]: v };
                  try {
                    await sync(prefs);
                    await save({ prefs });
                  } catch (e) {
                    await sync(s.prefs).catch(() => {});
                    throw e;
                  }
                })
              }
            />
          </View>
        ))}
      </Card>
      <Card>
        <Label>Privacy</Label>
        <T color={muted}>
          The server stores your profile, activity and conversations. PDF files
          are read on your phone. Generic business terms go to Groq for category
          suggestions. Chat sends your profile, monthly totals, up to 80 entries
          and recent messages to Groq. Voice answers are sent for transcription.
          Avoid account numbers and use synthetic data during testing.
        </T>
      </Card>
      <Btn title="Sign out" on={() => logout()} />
      <Btn
        soft
        title="Delete account"
        on={() =>
          Alert.alert(
            "Permanently delete account?",
            "Your profile, entries, goals and conversations will be erased.",
            [
              { text: "Cancel" },
              {
                text: "Delete permanently",
                style: "destructive",
                onPress: () => logout(true),
              },
            ],
          )
        }
      />
    </Page>
  );
}
