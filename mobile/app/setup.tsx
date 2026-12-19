import { NemoLoader } from "../src/NemoLoader";
import { useState, useEffect, useRef } from "react";
import { View, Alert, Pressable, Keyboard } from "react-native";
import { router } from "expo-router";
import {
  useAudioRecorder,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from "expo-audio";
import * as Speech from "expo-speech";
import { File } from "expo-file-system";
import { Mic, Square } from "lucide-react-native";
import {
  Page,
  T,
  Label,
  Nemo,
  Field,
  Bar,
  Btn,
  muted,
  row,
  wrap,
  mint,
} from "../src/ui";
import { useNemo, problem } from "../src/store";
import { groups, periods, day, type Entry } from "../src/finance";
import { api } from "../src/api";
import { voiceAnswer } from "../src/voiceAnswer";
import { voicePause } from "../src/voicePause";
const speechPreset = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
};
const steps = [
  ["About you", "What should I call you?", "name", "Name"],
  ["About you", "What’s your age range?", "age", "Age or range"],
  [
    "About you",
    "How do you work?",
    "employment",
    "Employment status",
    "Employed",
    "Self-employed",
    "Student",
    "Other",
  ],
  ["About you", "What do you do?", "occupation", "Occupation"],
  [
    "Income",
    "Where does your main income come from?",
    "source",
    "Income source",
    "Salary",
    "Business",
    "Freelance",
  ],
  [
    "Income",
    "How often are you paid?",
    "frequency",
    "Pay frequency",
    ...periods.slice(0, 4),
  ],
  ["Income", "How much do you take home each payday?", "pay", "₹ per payment"],
  ["Income", "Any other income?", "extra", "Sources and amounts per month"],
  [
    "Spending",
    "What do you usually spend in a month?",
    "spending",
    "₹ monthly estimate",
  ],
  [
    "Commitments",
    "How much have you saved so far?",
    "savings",
    "₹ current savings",
  ],
  ["Commitments", "How much debt is outstanding?", "debt", "₹ total debt"],
  [
    "Commitments",
    "How much goes to debt each month?",
    "repayment",
    "₹ monthly repayment",
  ],
  [
    "Commitments",
    "Any other regular payments?",
    "commitments",
    "Details and amounts",
  ],
  [
    "Direction",
    "What would you like to achieve?",
    "goal",
    "Financial goal",
    "Build savings",
    "Reduce debt",
    "Save for a purchase",
  ],
  [
    "Direction",
    "What’s getting in the way?",
    "challenge",
    "Biggest challenge",
    "Overspending",
    "Irregular income",
    "No clear plan",
  ],
];
// Keep the original question offsets as bookmarks for existing accounts.
const sections = [
  {
    start: 0,
    title: "About you",
    intro: "What should Nemo call you?",
    hint: "Only your name is required. You can fill in the rest later.",
  },
  {
    start: 4,
    title: "Income",
    intro: "How do you get paid?",
    hint: "Choose a pay schedule and enter one payment. Leave this blank if your income varies.",
  },
  {
    start: 8,
    title: "Expenses",
    intro: "Where does your money go?",
    hint: "Tap a category to add a monthly estimate, or skip to import a statement on the last screen.",
  },
  {
    start: 13,
    title: "Goals",
    intro: "What matters most?",
    hint: "Choose a goal or type your own. You can edit your answers in Settings.",
  },
];
const spendingFields = groups
  .filter((g) => g !== "Debt repayment")
  .map((g) => [
    "Spending",
    "How much do you spend on " + g + " each month?",
    g,
    g + " · ₹ / month",
  ]);
const pages = [
  steps.slice(0, 4),
  steps.slice(4, 8),
  [...spendingFields, ...steps.slice(9, 13)],
  steps.slice(13),
];
function pageFor(step: number) {
  return step >= 13 ? 3 : step >= 8 ? 2 : step >= 4 ? 1 : 0;
}
export default function Setup() {
  const { s, token, update, logout } = useNemo();
  const firstRun = useRef(!s.ready);
  useEffect(() => {
    if (firstRun.current && s.ready) {
      firstRun.current = false;
      router.replace("/home");
    }
  }, [s.ready]);
  const [i, set] = useState(s.ready ? 0 : pageFor(s.step)),
    [p, change] = useState(s.profile),
    [key, focus] = useState(""),
    [expanded, expand] = useState<string[]>(() =>
      groups.filter((g) => !!s.profile[g]),
    ),
    [status, mode] = useState("");
  const section = sections[i];
  const fields = pages[i];
  const [, , selected, , ...options] =
    fields.find((f) => f[2] === key) ?? fields[0];
  const numeric = fields.some((f) => f[2] === selected && f[3].includes("₹"));
  const recorder = useAudioRecorder(speechPreset);
  const request = useRef<AbortController | null>(null);
  const active = useRef(false);
  const recording = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      recording.current = false;
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (status !== "Recording") return;
    const detect = voicePause();
    const start = Date.now();
    const timer = setInterval(() => {
      if (!recording.current) return;
      let level: number | undefined;
      try {
        level = recorder.getStatus().metering;
      } catch {
        /* Manual stop still works on unsupported devices. */
      }
      const action = detect(Date.now() - start, level);
      if (action) void record(action === "quiet");
    }, 100);
    return () => clearInterval(timer);
  }, [status]);
  useEffect(() => {
    return () => {
      void Speech.stop();
    };
  }, [i]);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  function answer(field: string, v: string) {
    change((prev) => ({
      ...prev,
      [field]: v.slice(0, field === "source" ? 100 : 200),
    }));
  }
  async function record(quiet = false) {
    try {
      if (status === "Recording") {
        if (!recording.current) return;
        recording.current = false;
        const controller = new AbortController();
        request.current = controller;
        mode("Transcribing");
        try {
          await recorder.stop();
        } finally {
          await setAudioModeAsync({ allowsRecording: false });
        }
        if (!recorder.uri) throw new Error("No recording found.");

        const file = new File(recorder.uri);
        try {
          if (!active.current) return;
          if (controller.signal.aborted) throw new Error("Cancelled.");
          if (quiet)
            throw new Error(
              "I didn’t hear anything. Tap the mic to try again.",
            );
          const { text, filtered } = await api<{
            text: string;
            filtered?: boolean;
          }>(
            "/voice?field=" + encodeURIComponent(selected),
            token,
            file,
            "POST",
            controller.signal,
          );
          if (!active.current || controller.signal.aborted) {
            mode("");
            return;
          }
          const value =
            selected === "name" || filtered === true
              ? voiceAnswer(selected, text, options, numeric, filtered)
              : undefined;
          if (!value)
            throw new Error(
              numeric
                ? "Please say the amount in digits or type it."
                : "Please try a shorter answer or enter it manually.",
            );
          if (
            selected === "name" &&
            /^(saeed|sayeed|said|sigh|sy|sayed|say)$/i.test(value)
          ) {
            Alert.alert(
              "Did I hear your name correctly?",
              "Choose your spelling or edit the name field.",
              [
                { text: "Sai", onPress: () => answer("name", "Sai") },
                {
                  text: value,
                  onPress: () => answer("name", value),
                },
                { text: "Edit manually", onPress: () => answer("name", value) },
              ],
            );
          } else answer(selected, value);
        } finally {
          request.current = null;
          if (file.exists) file.delete();
        }
        mode("");
      } else {
        mode("Opening mic");
        await Speech.stop();
        if (!(await AudioModule.requestRecordingPermissionsAsync()).granted)
          throw new Error("Allow microphone access or type your answer.");
        if (!active.current) return;
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await recorder.prepareToRecordAsync();
        if (!active.current) return;
        recorder.record();
        recording.current = true;
        mode("Recording");
      }
    } catch (e) {
      recording.current = false;
      if (!active.current) return;
      request.current = null;
      mode("");
      if (!(e instanceof Error && e.message === "Cancelled.")) problem(e);
    }
  }
  function validate() {
    if (i === 0 && !p.name?.trim()) {
      Alert.alert("Add your name", "Enter a name so Nemo can greet you.");
      return false;
    }
    if (i === 1 && p.frequency && !periods.slice(0, 4).includes(p.frequency)) {
      Alert.alert(
        "Choose a pay schedule",
        "Pick one of the listed frequencies.",
      );
      return false;
    }
    for (const [, , field, title] of fields) {
      if (
        title.includes("₹") &&
        p[field] &&
        (!/^\d+(\.\d{1,2})?$/.test(p[field]) || Number(p[field]) > 1e10)
      ) {
        Alert.alert(
          "Check " + title,
          "Enter a non-negative amount with up to two decimal places.",
        );
        return false;
      }
    }
    return true;
  }
  function go(next: number) {
    if (!validate()) return;
    update({ profile: p, step: sections[next].start }, () => {
      focus("");
      set(next);
    });
  }
  function finish() {
    if (!p.name?.trim()) return go(0);
    const entries = s.entries.filter((x) => x.id !== "primary");
    if (Number(p.pay) > 0) {
      const primary: Entry = {
        id: "primary",
        date: s.entries.find((x) => x.id === "primary")?.date || day(),
        description: p.source || "Main income",
        category: p.source || "Main income",
        amount: Number(p.pay),
        period: p.frequency || "Monthly",
        kind: "income",
      };
      entries.unshift(primary);
    }
    update({ profile: p, step: 0, ready: true, entries }, () => {
      if (s.ready) router.replace("/home");
    });
  }

  function chip(title: string, active: boolean, onPress: () => void) {
    return (
      <Pressable
        key={title}
        disabled={!!status}
        accessibilityRole="button"
        accessibilityState={{ selected: active, disabled: !!status }}
        onPress={onPress}
        style={{
          paddingVertical: 11,
          paddingHorizontal: 14,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: active ? mint : "#385057",
          backgroundColor: active ? "#174239" : "#132229",
        }}
      >
        <T size={14} color={active ? mint : "#dbe6e9"}>
          {title}
        </T>
      </Pressable>
    );
  }
  function input([, question, field, title, ...choices]: string[]) {
    const amount = title.includes("₹");
    const speaking = !!status && selected === field;
    const listening = speaking && status === "Recording";
    return (
      <View key={field} style={{ gap: 8 }}>
        <Field
          label={title}
          value={p[field] || ""}
          editable={!status && field !== "frequency"}
          keyboardType={amount ? "decimal-pad" : "default"}
          onChangeText={(v) => answer(field, v)}
          maxLength={field === "source" ? 100 : 200}
          placeholder={
            field === "name"
              ? "First name"
              : field === "frequency"
                ? "Monthly by default"
                : "Optional"
          }
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                listening ? "Done recording" : "Voice for " + title
              }
              accessibilityHint="Tap to speak, hold to hear the question"
              disabled={!!status && !listening}
              onLongPress={() => {
                if (!status)
                  void Speech.stop().then(() =>
                    Speech.speak(question, { language: "en-IN" }),
                  );
              }}
              onPress={() => {
                Keyboard.dismiss();
                focus(field);
                void record();
              }}
              style={{
                padding: 12,
                borderRadius: 24,
                backgroundColor: listening ? mint : "transparent",
              }}
            >
              {listening ? (
                <Square size={20} color="#102722" fill="#102722" />
              ) : (
                <Mic color={status ? muted : mint} size={21} />
              )}
            </Pressable>
          }
        />
        {!!choices.length && (
          <View style={wrap}>
            {choices.map((o) =>
              chip(o, p[field] === o, () =>
                answer(field, p[field] === o ? "" : o),
              ),
            )}
          </View>
        )}
        {speaking && (
          <View
            style={{
              ...row,
              justifyContent: "space-between",
              backgroundColor: "#112724",
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 8,
            }}
          >
            {listening ? (
              <>
                <T color={mint}>● Listening…</T>
                <Pressable
                  accessibilityRole="button"
                  style={{ padding: 10 }}
                  onPress={() => void record()}
                >
                  <T bold color={mint}>
                    Done
                  </T>
                </Pressable>
              </>
            ) : (
              <NemoLoader compact label="One moment…" />
            )}
            {status === "Transcribing" && (
              <Pressable
                accessibilityRole="button"
                hitSlop={10}
                onPress={() => request.current?.abort()}
              >
                <T color={mint}>Cancel</T>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  }
  return (
    <Page key={i} back={s.ready}>
      <View style={row}>
        <View style={{ flex: 1, gap: 10 }}>
          <Label>
            {section.title} / {i + 1} of 4
          </Label>
          <Bar ratio={(i + 1) / 4} />
        </View>
        <Nemo saving={i === 3} />
      </View>
      <T size={29} bold>
        {section.intro}
      </T>
      <T color={muted}>{section.hint}</T>
      <T color={muted} size={13}>
        Tap the mic and speak. Pause to finish. Hold to hear the question. Voice
        clips are processed by an external AI service.
      </T>
      {i === 2 ? (
        <>
          <View style={wrap}>
            {spendingFields.map(([, , field]) =>
              chip(field, expanded.includes(field), () => {
                if (expanded.includes(field)) {
                  if (p[field])
                    return Alert.alert(
                      "Remove " + field + " estimate?",
                      "This clears the amount when you save.",
                      [
                        { text: "Keep" },
                        {
                          text: "Remove",
                          onPress: () => {
                            answer(field, "");
                            expand((x) => x.filter((v) => v !== field));
                          },
                        },
                      ],
                    );
                  expand((x) => x.filter((v) => v !== field));
                } else expand((x) => [...x, field]);
              }),
            )}
          </View>
          {spendingFields.filter((f) => expanded.includes(f[2])).map(input)}
          <Label>Savings and commitments</Label>
          {steps.slice(9, 13).map(input)}
        </>
      ) : (
        fields.map(input)
      )}
      {i === 3 && (
        <>
          <Label>Optional · Bank or loan statement</Label>
          <T color={muted}>
            Extract payments on this phone and review them before importing. You
            can also do this later in Activity.
          </T>
          {!!s.entries.length && <T>{s.entries.length} entries saved</T>}
          <Btn
            soft
            title="Choose a PDF"
            disabled={!!status}
            on={() =>
              update({ profile: p, step: section.start }, () =>
                router.push("/statement"),
              )
            }
          />
        </>
      )}
      <Btn
        title={i === 3 ? "Save and open dashboard" : "Continue"}
        disabled={!!status}
        on={() => (i === 3 ? finish() : go(i + 1))}
      />
      <View style={wrap}>
        {i > 0 && (
          <Btn soft title="Previous" disabled={!!status} on={() => go(i - 1)} />
        )}
        {!s.ready && (
          <Btn soft title="Sign out" disabled={!!status} on={() => logout()} />
        )}
      </View>
    </Page>
  );
}
