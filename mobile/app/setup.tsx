import { NemoLoader } from "../src/NemoLoader";
import { useState, useEffect, useRef } from "react";
import { View, Alert } from "react-native";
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
import { spokenAmount } from "../src/spokenAmount";
const speechPreset = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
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
  ["Statement", "Want to use a bank statement?", "pdf", ""],
  ["Review", "Does this look right?", "review", ""],
];
export default function Setup() {
  const { s, token, update, logout } = useNemo();
  const firstRun = useRef(!s.ready);
  useEffect(() => {
    if (firstRun.current && s.ready) {
      firstRun.current = false;
      router.replace("/home");
    }
  }, [s.ready]);
  const [i, set] = useState(s.ready ? 0 : Math.min(s.step, steps.length - 1)),
    [p, change] = useState(s.profile),
    [key, focus] = useState(""),
    [voice, toggle] = useState(false),
    [status, mode] = useState("");
  const [section, q, k, label, ...options] = steps[i],
    numeric = label.startsWith("₹"),
    spending = k === "spending",
    review = k === "review";
  const selected = spending ? key || groups[0] : k;
  const recorder = useAudioRecorder(speechPreset);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (voice) Speech.speak(q, { language: "en-IN" });
    return () => {
      void Speech.stop();
    };
  }, [q, voice]);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  function answer(field: string, v: string) {
    change((prev) => ({ ...prev, [field]: v.slice(0, 200) }));
  }
  async function record() {
    try {
      if (status === "Recording") {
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
          const { text } = await api<{ text: string }>(
            "/voice",
            token,
            file,
            "POST",
            controller.signal,
          );
          const clean = text.replace(/[.!?]$/, "").trim();
          const value = numeric
            ? spokenAmount(clean)
            : [...options]
                .sort((a, b) => b.length - a.length)
                .find((o) => clean.toLowerCase().includes(o.toLowerCase())) ||
              clean;
          if (!value)
            throw new Error("Please say the amount in digits or type it.");
          answer(selected, value);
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
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await recorder.prepareToRecordAsync();
        recorder.record();
        mode("Recording");
      }
    } catch (e) {
      request.current = null;
      mode("");
      if (!(e instanceof Error && e.message === "Cancelled.")) problem(e);
    }
  }
  function go(next: number) {
    if (
      next > i &&
      ((k === "name" && !p.name?.trim()) ||
        (k === "frequency" && p.frequency && !options.includes(p.frequency)) ||
        (numeric &&
          (spending ? groups : [k]).some(
            (f) =>
              p[f] && (!/^\d+(\.\d{1,2})?$/.test(p[f]) || Number(p[f]) > 1e10),
          )))
    )
      return Alert.alert(
        "Check your answer",
        "Enter a name, a listed frequency or a positive amount with up to two decimal places.",
      );
    update({ profile: p, step: next }, () => {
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
  return (
    <Page back={s.ready}>
      <View style={row}>
        <View style={{ flex: 1, gap: 10 }}>
          <Label>
            {section} / {i + 1} of {steps.length}
          </Label>
          <Bar ratio={(i + 1) / steps.length} />
        </View>
        {status !== "Opening mic" && status !== "Transcribing" && (
          <Nemo saving={review} />
        )}
      </View>
      <T size={30} bold>
        {q}
      </T>
      {review ? (
        <>
          {steps.slice(0, -2).map(([, , field, title], index) => (
            <Btn
              soft
              key={field}
              title={
                (field === "spending" ? "Spending" : title) +
                "  ·  " +
                (field === "spending"
                  ? groups.reduce((a, c) => a + Number(p[c] || 0), 0)
                  : p[field] || "Add")
              }
              on={() => go(index)}
            />
          ))}
          <T color={muted}>
            Recurring pay is a forecast. Only logged deposits count toward
            received income.
          </T>
        </>
      ) : k === "pdf" ? (
        <>
          <T color={muted}>
            Optional. Review imported entries before they appear in your
            activity. You can also add transactions later.
          </T>
          <Btn soft title="Choose a PDF" on={() => router.push("/statement")} />
          <T>{s.entries.length} entries saved</T>
        </>
      ) : (
        <>
          {spending && (
            <T color={muted}>
              Select a category before speaking. Estimates stay separate from
              logged purchases.
            </T>
          )}
          {(spending ? groups : [k]).map((f) => (
            <Field
              key={f}
              label={spending ? f + " · ₹" : label}
              value={p[f] || ""}
              onFocus={() => focus(f)}
              editable={!status}
              keyboardType={numeric ? "decimal-pad" : "default"}
              onChangeText={(v) => answer(f, v)}
              maxLength={k === "source" ? 100 : 200}
              placeholder={k === "name" ? "First name" : "Optional"}
            />
          ))}
          <View style={wrap}>
            {options.map((o) => (
              <Btn
                key={o}
                soft={p[k] !== o}
                title={o}
                on={() => answer(k, o)}
              />
            ))}
          </View>
          <Btn
            soft
            disabled={!!status}
            title={voice ? "Switch to typing" : "Answer by voice"}
            on={() => toggle(!voice)}
          />
          {voice && (
            <>
              <T size={13} color={muted}>
                Audio goes to Groq. Use digits for amounts. Keep answers short
                and check the text before continuing.
              </T>
              {(status === "Opening mic" || status === "Transcribing") && (
                <NemoLoader
                  compact
                  label={
                    status === "Transcribing"
                      ? "Transcribing your answer…"
                      : "Opening microphone…"
                  }
                />
              )}
              <Btn
                soft
                icon={status ? <Square color={mint} /> : <Mic color={mint} />}
                title={
                  status === "Transcribing"
                    ? "Cancel"
                    : status === "Recording"
                      ? "Stop and transcribe"
                      : status || "Speak · " + selected
                }
                disabled={status === "Opening mic"}
                on={() =>
                  status === "Transcribing"
                    ? request.current?.abort()
                    : record()
                }
              />
            </>
          )}
        </>
      )}
      <View style={{ flex: 1 }} />
      <Btn
        disabled={!!status}
        title={
          review
            ? "Save and open dashboard"
            : k === "pdf"
              ? "Review my answers"
              : "Continue"
        }
        on={() => (review ? finish() : go(i + 1))}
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
