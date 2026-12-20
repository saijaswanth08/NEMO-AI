import { NemoLoader } from "../src/NemoLoader";
import { useEffect, useRef, useState } from "react";
import { View, Alert, Linking, Pressable, ScrollView } from "react-native";
import { intent, marketAnswer, trusted } from "../src/markets";
import {
  facts,
  reviewPrompt,
  snapshotRE,
  scenario,
  wantsReview,
  commentary,
  personalTip,
} from "../src/impact";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useNemo } from "../src/store";
import {
  Page,
  T,
  Btn,
  Label,
  Nemo,
  Field,
  mint,
  muted,
  bg,
  row,
} from "../src/ui";
import { day, type Msg } from "../src/finance";
import { api } from "../src/api";
type Reply = { answer: string; field: string; value: string };
function WhatIf() {
  const { s } = useNemo();
  const [kind, choose] = useState<"EMI" | "Groceries" | null>(null);
  const [amount, change] = useState("");
  if (!kind)
    return <Btn soft title="What if my costs rise?" on={() => choose("EMI")} />;
  const result = scenario(s, amount, kind);
  return (
    <View
      style={{
        gap: 10,
        borderTopWidth: 1,
        borderColor: "#36514f",
        paddingTop: 14,
      }}
    >
      <Label>What if?</Label>
      <View style={{ ...row, flexWrap: "wrap" }}>
        {(["EMI", "Groceries"] as const).map((k) => (
          <Btn key={k} soft={kind !== k} title={k} on={() => choose(k)} />
        ))}
      </View>
      <Field
        label="Extra cost this month (₹)"
        keyboardType="decimal-pad"
        maxLength={14}
        value={amount}
        onChangeText={change}
        placeholder="Increase only, e.g. 500"
        error={
          amount && !result
            ? "Enter a positive amount with up to 2 decimal places."
            : undefined
        }
      />
      {!!result && <T>{result}</T>}
      <T color={muted} size={13}>
        This preview adds only the increase to recorded spending. It won’t
        change your records.
      </T>
      <Btn
        soft
        title="Close preview"
        on={() => {
          choose(null);
          change("");
        }}
      />
    </View>
  );
}
export default function Chat() {
  const { s, update, token } = useNemo();
  const latest = useRef(s);
  latest.current = s;
  const { id: chosen } = useLocalSearchParams<{ id?: string }>();
  const [fresh] = useState(randomUUID),
    id = chosen || fresh;
  const [q, type] = useState(""),
    [waiting, set] = useState(false),
    [error, fail] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const messages = s.threads.find((t) => t.id === id)?.messages || [];
  useEffect(() => {
    type("");
    fail("");
    return () => ctrl.current?.abort();
  }, [id]);
  async function send(question: string, explain = false) {
    if (waiting || !question.trim()) return;
    set(true);
    type(question);
    fail("");
    ctrl.current = new AbortController();
    try {
      const signal = ctrl.current.signal;
      const month = day().slice(0, 7);
      const prior = messages.at(-1);
      const follow =
        prior?.role === "assistant" &&
        snapshotRE.test(prior.content) &&
        (explain ||
          /^(?:how (?:does|will|would) (?:this|that|it)|what does (?:this|that|it)|explain (?:this|that)|what about my)/i.test(
            question.trim(),
          ));
      const review = !!follow || wantsReview(question);
      const request = follow ? null : intent(question);
      const state = latest.current;
      const snapshot = request
        ? await marketAnswer(request, state, signal)
        : "";
      const ask = (prompt: string) =>
        api<Reply>(
          "/chat",
          token,
          {
            id,
            question: prompt,
            month,
          },
          "POST",
          signal,
        );
      let reply: Reply = { answer: snapshot, field: "none", value: "" };
      if (review) {
        const topic = follow
          ? (messages.at(-2)?.content ?? "") + " " + question
          : question;
        const source = follow ? prior!.content : snapshot;
        const { lines } = facts(state, topic, month);
        const fallback = personalTip(state, topic, source);
        let guidance = "";
        try {
          const response = await ask(
            reviewPrompt(
              state,
              topic,
              !!follow,
              month,
              snapshot ? fallback : "",
            ),
          );
          guidance = commentary(response.answer);
        } catch (err) {
          if (signal.aborted || (err as { status?: number })?.status === 401)
            throw err;
        }
        const heading = "Your money check · " + month;
        const analysis = [
          heading + "\n" + lines.slice(0, 2).join("\n"),
          "Loans & savings\n" + lines.slice(2).join("\n"),
          "Next step\n" +
            [
              ...(!snapshot ? [fallback] : []),
              guidance
                ? "AI perspective · " + guidance
                : "Based on recorded figures only.",
            ].join("\n"),
        ].join("\n\n");
        reply.answer = snapshot ? snapshot + "\n\n" + analysis : analysis;
        if (reply.answer.length > 3000)
          reply.answer =
            snapshot +
            "\n\n" +
            heading +
            "\n" +
            lines.slice(0, 2).join("\n") +
            "\nTap Explain for my budget for the full review.";
      } else if (!request) reply = await ask(question);
      const { answer, field, value } = reply;
      if (signal.aborted) throw Error("Cancelled.");
      const next: Msg[] = [
        ...messages,
        { role: "user", content: question },
        { role: "assistant", content: answer },
      ];
      update(
        {
          threads: [
            { id, messages: next },
            ...latest.current.threads.filter((t) => t.id !== id),
          ],
        },
        () => {
          type("");
          if (!review && field !== "none" && value)
            Alert.alert("Update " + field + "?", value, [
              { text: "Skip" },
              {
                text: "Confirm",
                onPress: () =>
                  update({
                    profile: { ...latest.current.profile, [field]: value },
                  }),
              },
            ]);
        },
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <Page
      back
      bottom
      footer={
        <View style={{ gap: 8, padding: 14, backgroundColor: bg }}>
          {!!error && <T color="#ffca90">{error}</T>}
          {waiting ? (
            <Btn soft title="Cancel" on={() => ctrl.current?.abort()} />
          ) : (
            <>
              <ScrollView
                horizontal
                style={{ flexGrow: 0 }}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 8 }}
              >
                {[
                  "My money check",
                  "Daily briefing",
                  "Nifty & Sensex",
                  "Financial news",
                  "Gold price",
                  "USD/INR",
                  "RBI updates",
                  "Stocks",
                ].map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    onPress={() => send(item)}
                    style={({ pressed }) => ({
                      backgroundColor: pressed ? "#285149" : "#152c2c",
                      paddingHorizontal: 14,
                      minHeight: 42,
                      justifyContent: "center",
                      borderRadius: 22,
                    })}
                  >
                    <T color={mint} size={14} bold>
                      {item}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={row}>
                <View style={{ flex: 1 }}>
                  <Field
                    label=""
                    placeholder="Ask about money or NSE:TCS"
                    accessibilityLabel="Message Nemo"
                    value={q}
                    maxLength={1000}
                    onChangeText={type}
                    onSubmitEditing={() => send(q)}
                  />
                </View>
                <Btn
                  title={error ? "Retry" : "Send"}
                  on={() => send(q)}
                  disabled={!q.trim()}
                />
              </View>
            </>
          )}
        </View>
      }
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Label>Nemo AI</Label>
        <Btn soft title="History  ↗" on={() => router.push("/history")} />
      </View>
      {!messages.length && !waiting && (
        <>
          <Nemo size={108} />
          <T size={30} bold>
            What’s on your mind?
          </T>
          <T color={muted}>
            Ask about your budget or tap Daily briefing for market news. Prices
            can be delayed. Check the source and date before acting.
          </T>
          {[
            "Where did most of my money go?",
            "How much of my budget is left?",
            "What could I save this month?",
          ].map((v) => (
            <Btn key={v} title={v} soft on={() => send(v)} />
          ))}
        </>
      )}
      {messages.map((m, i) => (
        <View
          key={i}
          style={{
            alignSelf: m.role === "user" ? "flex-end" : "flex-start",
            maxWidth: "92%",
            borderRadius: 21,
            padding: 16,
            gap: 8,
            backgroundColor: m.role === "user" ? "#20534c" : "#1a252e",
          }}
        >
          {m.role === "assistant" && (
            <T color={mint} bold>
              Nemo
            </T>
          )}
          {m.role === "assistant" &&
          (snapshotRE.test(m.content) ||
            m.content.startsWith("Your money check · ")) ? (
            <>
              {m.content.split("\n\n").map((part, k) => {
                const lines = part.split("\n"),
                  url = lines[lines.length - 1];
                const link = trusted(url);
                return (
                  <View
                    key={k}
                    style={{
                      gap: 6,
                      borderTopWidth: k ? 1 : 0,
                      borderColor: "#30414a",
                      paddingTop: k ? 12 : 0,
                    }}
                  >
                    <T bold color={k ? mint : muted} size={14}>
                      {lines[0]}
                    </T>
                    {lines.slice(1, link ? -1 : undefined).map((line, j) => (
                      <T key={j} size={15}>
                        {line}
                      </T>
                    ))}
                    {link && (
                      <Pressable
                        accessibilityRole="link"
                        style={{ minHeight: 40, justifyContent: "center" }}
                        onPress={() =>
                          Linking.openURL(url).catch(() =>
                            Alert.alert("Unable to open source"),
                          )
                        }
                      >
                        <T color={mint} size={14}>
                          Source · {url.split("/")[2]} ↗
                        </T>
                      </Pressable>
                    )}
                  </View>
                );
              })}
              {i === messages.length - 1 && !waiting && i > 0 && (
                <>
                  <Btn
                    soft
                    title={
                      snapshotRE.test(m.content)
                        ? "Refresh data"
                        : "Review latest figures"
                    }
                    on={() =>
                      send(
                        snapshotRE.test(m.content)
                          ? messages[i - 1].content
                          : "My money check",
                      )
                    }
                  />
                  {snapshotRE.test(m.content) && (
                    <Btn
                      soft
                      title="Explain for my budget"
                      on={() => send("Explain this update for my budget", true)}
                    />
                  )}
                  <WhatIf />
                </>
              )}
            </>
          ) : (
            <T size={16}>{m.content}</T>
          )}
        </View>
      ))}
      {waiting && (
        <>
          <T>{q}</T>
          <NemoLoader label="Nemo is thinking…" />
        </>
      )}
    </Page>
  );
}
