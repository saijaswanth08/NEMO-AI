import { useState, useRef, useEffect } from "react";
import { View, Alert, Platform } from "react-native";
import { router } from "expo-router";
import * as Picker from "expo-document-picker";
import { File } from "expo-file-system";
import { getContentUriAsync } from "expo-file-system/legacy";
import { startActivityAsync } from "expo-intent-launcher";
import { shareAsync } from "expo-sharing";
import { Page, T, Label, Btn, Card, Nemo, muted, wrap, money } from "../src/ui";
import { EntryForm, valid } from "../src/EntryForm";
import { useNemo, problem } from "../src/store";
import { api, warmServer } from "../src/api";
import { sum, type Entry } from "../src/finance";
export default function Statement() {
  const { s, token, update } = useNemo();
  const [file, choose] = useState<Picker.DocumentPickerAsset>(),
    [rows, set] = useState<Entry[]>([]),
    [edit, select] = useState<Entry>(),
    [busy, wait] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      ctrl.current?.abort();
      if (file) {
        const cached = new File(file.uri);
        if (cached.exists) cached.delete();
      }
    },
    [file],
  );
  async function pick() {
    try {
      warmServer();
      const r = await Picker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (!r.canceled) {
        if ((r.assets[0].size ?? 0) > 6 * 1024 * 1024)
          throw new Error("Choose a PDF under 6 MB.");
        choose(r.assets[0]);
        set([]);
        select(undefined);
      }
    } catch (e) {
      problem(e);
    }
  }
  async function preview() {
    if (!file) return;
    try {
      if (Platform.OS === "android")
        await startActivityAsync("android.intent.action.VIEW", {
          data: await getContentUriAsync(file.uri),
          flags: 1,
          type: "application/pdf",
        });
      else await shareAsync(file.uri);
    } catch {
      Alert.alert(
        "Preview unavailable",
        "Install a PDF reader to preview this document.",
      );
    }
  }
  async function parse() {
    if (!file) return;
    wait(true);
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const result = await api<{ rows: Entry[] }>(
        "/statement",
        token,
        new File(file.uri),
        "POST",
        controller.signal,
      );
      if (!controller.signal.aborted) set(result.rows);
    } catch (e) {
      if (!controller.signal.aborted) problem(e);
    } finally {
      ctrl.current = null;
      wait(false);
    }
  }
  const duplicate = (x: Entry) =>
    s.entries.some(
      (y) =>
        x.date === y.date &&
        x.description === y.description &&
        x.amount === y.amount &&
        x.kind === y.kind,
    );
  function submit() {
    update({ entries: [...rows, ...s.entries] }, () => router.back());
  }
  return (
    <Page back>
      <Label>Activity / Import</Label>
      <T size={31} bold>
        Bank statement
      </T>
      <T color={muted}>
        Use an unlocked, text-based PDF under 6 MB. Nemo reads it on the server
        without saving the document. Only approved rows are stored.
      </T>
      {edit ? (
        <Card>
          <EntryForm x={edit} set={select} />
          <Btn
            title="Apply correction"
            disabled={!valid(edit)}
            on={() => {
              set(rows.map((x) => (x.id === edit.id ? edit : x)));
              select(undefined);
            }}
          />
          <Btn soft title="Cancel" on={() => select(undefined)} />
        </Card>
      ) : (
        <>
          <Btn
            soft
            title={file ? "Replace PDF" : "Select PDF"}
            disabled={busy}
            on={pick}
          />
          {file && (
            <Card>
              <T bold>{file.name}</T>
              <Btn soft title="Preview document" on={preview} />
              {busy ? (
                <>
                  <Nemo busy />
                  <T>Uploading and reading transactions…</T>
                  <Btn soft title="Cancel" on={() => ctrl.current?.abort()} />
                </>
              ) : (
                !rows.length && <Btn title="Extract transactions" on={parse} />
              )}
            </Card>
          )}
          {!!rows.length && (
            <>
              <Card glow>
                <Label>{rows.length} rows to review</Label>
                <T>
                  In {money(sum(rows.filter((x) => x.kind === "income")))} / Out{" "}
                  {money(sum(rows.filter((x) => x.kind === "expense")))}
                </T>
                <T color={muted}>
                  Check against the PDF. Missing signs default to spending. Some
                  lines may be skipped.
                </T>
              </Card>
              {rows.map((x) => (
                <Card key={x.id}>
                  <T bold>
                    {x.description} · {money(x.amount)}
                  </T>
                  <T>
                    {x.date} · {x.kind} · {x.category}
                  </T>
                  {duplicate(x) && <T color="#ffcc88">Possible duplicate</T>}
                  <View style={wrap}>
                    <Btn soft title="Correct" on={() => select(x)} />
                    <Btn
                      soft
                      title="Exclude"
                      on={() => set(rows.filter((r) => r.id !== x.id))}
                    />
                  </View>
                </Card>
              ))}
              <Btn
                title="Confirm import"
                on={() =>
                  rows.some(duplicate)
                    ? Alert.alert(
                        "Possible duplicates",
                        "Import these rows anyway?",
                        [
                          { text: "Review" },
                          { text: "Import", onPress: submit },
                        ],
                      )
                    : submit()
                }
              />
            </>
          )}
        </>
      )}
    </Page>
  );
}
