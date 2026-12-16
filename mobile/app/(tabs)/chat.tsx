import { useEffect, useRef, useState } from "react";
import { View, Alert } from "react-native";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useNemo } from "../../src/store";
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
} from "../../src/ui";
import { day, type Msg } from "../../src/finance";
import { api } from "../../src/api";
type Reply = { answer: string; field: string; value: string };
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
  async function send(question: string) {
    if (waiting || !question.trim()) return;
    set(true);
    type(question);
    fail("");
    ctrl.current = new AbortController();
    try {
      const { answer, field, value } = await api<Reply>(
        "/chat",
        token,
        { id, question, month: day().slice(0, 7) },
        "POST",
        ctrl.current.signal,
      );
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
          if (field !== "none" && value)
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
      bottom
      footer={
        <View style={{ gap: 8, padding: 14, backgroundColor: bg }}>
          {!!error && <T color="#ffca90">{error}</T>}
          {waiting ? (
            <Btn
              soft
              title="Thinking…   Cancel"
              on={() => ctrl.current?.abort()}
            />
          ) : (
            <View style={row}>
              <View style={{ flex: 1 }}>
                <Field
                  label=""
                  placeholder="Ask about your money"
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
          )}
        </View>
      }
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Label>Nemo AI</Label>
        <Btn soft title="History  ↗" on={() => router.push("/history")} />
      </View>
      {!messages.length && (
        <>
          <Nemo size={108} busy={waiting} />
          <T size={30} bold>
            What’s on your mind?
          </T>
          <T color={muted}>
            I’ll use your recorded numbers and estimates. Check important
            figures against your statement.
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
          <T size={16}>{m.content}</T>
        </View>
      ))}
      {waiting && (
        <View style={row}>
          <Nemo busy />
          <T>{q}</T>
        </View>
      )}
    </Page>
  );
}
