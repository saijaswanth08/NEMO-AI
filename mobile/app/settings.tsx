import { Alert, Pressable, Switch, View } from "react-native";
import { router } from "expo-router";
import { useNemo } from "../src/store";
import { Page, Card, Label, T, Btn, mint, bg, muted, row } from "../src/ui";
import { reminders, sync } from "../src/reminders";

import { useState } from "react";
import {
  UserRound,
  Wallet,
  MessagesSquare,
  Landmark,
  ChevronRight,
  ShieldCheck,
  Link2,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react-native";
function Action({
  title,
  Icon,
  on,
  detail,
}: {
  title: string;
  Icon: LucideIcon;
  on: () => void;
  detail?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({
        ...row,
        minHeight: 48,
        opacity: pressed ? 0.55 : 1,
      })}
    >
      <View
        style={{ backgroundColor: "#1e3838", padding: 9, borderRadius: 13 }}
      >
        <Icon color={mint} size={19} />
      </View>
      <View style={{ flex: 1 }}>
        <T bold>{title}</T>
      </View>
      {detail && (
        <T size={14} color={muted}>
          {detail}
        </T>
      )}
      <ChevronRight size={17} color={muted} />
    </Pressable>
  );
}
export default function Settings() {
  const {
    s,
    email,
    logout,
    work,
    save,
    googleEnabled,
    googleLinked,
    googleLogin,
  } = useNemo();

  const [privacy, expand] = useState(false);
  const name = s.profile.name || email;
  return (
    <Page back>
      <T size={31} bold>
        Settings
      </T>
      <Card glow>
        <View style={{ ...row, gap: 15 }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: mint,
            }}
          >
            <T bold color={bg} size={23}>
              {name.slice(0, 1).toUpperCase()}
            </T>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <T bold size={21}>
              {name}
            </T>
            <T size={14} color={muted}>
              {email}
            </T>
          </View>
        </View>
        {googleLinked && (
          <View style={row}>
            <CheckCircle2 size={16} color={mint} />
            <T color={mint} size={13}>
              Google connected
            </T>
          </View>
        )}
        {googleEnabled && googleLinked === false && (
          <Action title="Connect Google" Icon={Link2} on={googleLogin} />
        )}
      </Card>
      <Label>Your account</Label>
      <Card>
        <Action
          title="Profile & financial answers"
          Icon={UserRound}
          on={() => router.push("/setup")}
        />
        <Action
          title="Income and expenses"
          Icon={Wallet}
          on={() => router.push("/ledger")}
        />
        <Action
          title="Saved loans"
          detail={String(s.loans?.length ?? 0)}
          Icon={Landmark}
          on={() => router.push("/loans")}
        />
        <Action
          title="Conversation history"
          Icon={MessagesSquare}
          on={() => router.push("/history")}
        />
      </Card>
      <Label>Reminders</Label>
      <Card>
        {Object.entries(reminders).map(([k, title]) => (
          <View key={k} style={{ ...row, justifyContent: "space-between" }}>
            <T>{title}</T>
            <Switch
              trackColor={{ true: "#296858" }}
              thumbColor={s.prefs[k] ? mint : muted}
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
        <Action
          title="Privacy"
          detail={privacy ? "Hide" : "View"}
          Icon={ShieldCheck}
          on={() => expand(!privacy)}
        />
        {privacy && (
          <>
            <T size={14} color={muted}>
              Nemo stores your profile, transactions, saved loans and
              conversations in your account. Statement PDFs are read on your
              device. You choose which records to save.
            </T>
            <T size={14} color={muted}>
              An external AI service processes voice recordings and generic
              merchant terms for voice input and category suggestions. For chat,
              it receives your profile, limits, goals, monthly totals, up to 80
              entries and recent messages. Personal reviews may include figures
              from one loan statement. What-if previews stay on this device.
            </T>
            <T size={14} color={muted}>
              Use sample data during testing. Keep passwords and account numbers
              private.
            </T>
          </>
        )}
      </Card>
      <Btn soft title="Sign out" on={() => logout()} />
      <Pressable
        accessibilityRole="button"
        style={{ alignItems: "center", padding: 14 }}
        onPress={() =>
          Alert.alert(
            "Permanently delete account?",
            "Your profile, entries, saved loans, goals and conversations will be erased.",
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
      >
        <T color="#ffaaa0">Delete account</T>
      </Pressable>
    </Page>
  );
}
