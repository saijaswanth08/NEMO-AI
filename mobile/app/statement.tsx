import { NemoLoader } from "../src/NemoLoader";
import { LoanSummaryCard } from "../src/LoanSummaryCard";
import { uniquePayments } from "../src/loan";
import { useState, useRef, useEffect } from "react";
import { View, Alert, Platform } from "react-native";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import * as Picker from "expo-document-picker";
import { File } from "expo-file-system";
import { getContentUriAsync } from "expo-file-system/legacy";
import { startActivityAsync } from "expo-intent-launcher";
import { shareAsync } from "expo-sharing";
import {
  Page,
  T,
  Label,
  Btn,
  Card,
  muted,
  wrap,
  money,
  gold,
  mint,
} from "../src/ui";
import { EntryForm, valid } from "../src/EntryForm";
import { useNemo, problem } from "../src/store";
import { api } from "../src/api";
import { day, sum, type Entry } from "../src/finance";
import { LocalReader } from "../src/LocalReader";
import {
  applySuggestions,
  confirmRow,
  reviewStatement,
  type Review,
  type Row,
} from "../src/review";

export default function Statement() {
  const { s, token, update } = useNemo();
  const [file, choose] = useState<Picker.DocumentPickerAsset>(),
    [review, set] = useState<Review>(),
    [edit, select] = useState<Entry>(),
    [status, show] = useState(""),
    [ai, note] = useState<string | null>(""),
    [only, filter] = useState(false),
    [limit, more] = useState(8),
    [error, fail] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      ctrl.current?.abort();
      if (file) {
        try {
          const f = new File(file.uri);
          if (f.exists) f.delete();
        } catch {
          /* Android may have reclaimed its cache. */
        }
      }
    },
    [file],
  );
  async function pick() {
    try {
      const r = await Picker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (r.canceled) return;
      const asset = r.assets[0];
      if ((asset.size ?? 0) > 6 * 1024 * 1024) {
        throw Error("Choose a PDF under 6 MB.");
      }
      ctrl.current?.abort();
      choose(asset);
      set(undefined);
      select(undefined);
      show("");
      note("");
      fail("");
      filter(false);
      more(8);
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
  function stop(msg: string) {
    show("");
    fail(msg);
  }
  function read(text: string) {
    try {
      const result = reviewStatement(text, s, randomUUID);
      if (!result.rows.length && !result.summary)
        return stop(
          result.loan
            ? "No supported paid loan entries found. Scheduled amounts are excluded."
            : "No readable transactions. Use a text PDF with dated rows and amounts.",
        );
      set(result);
      stop("");
      const hints = [
        ...new Set(result.rows.flatMap((r) => (r.hint ? [r.hint] : []))),
      ].slice(0, 40);
      if (!hints.length) return;
      const c = new AbortController();
      ctrl.current = c;
      note(null);
      const timer = setTimeout(() => c.abort(), 15000);
      void api<{ categories: string[] }>(
        "/categories",
        token,
        { hints },
        "POST",
        c.signal,
      )
        .then(({ categories }) => {
          if (c.signal.aborted) {
            if (ctrl.current === c)
              note("Review locally suggested categories.");
            return;
          }
          set(
            (prev) =>
              prev && {
                ...prev,
                rows: applySuggestions(prev.rows, hints, categories),
              },
          );
          note("AI suggestions are ready. Check them before saving.");
        })
        .catch(() => {
          if (ctrl.current === c)
            note(
              "AI unavailable. Review locally suggested categories instead.",
            );
        })
        .finally(() => clearTimeout(timer));
    } catch (e) {
      stop(e instanceof Error ? e.message : "Unable to read this statement.");
    }
  }
  const rows = review?.rows ?? [];
  const adding = !!edit && !rows.some((r) => r.entry.id === edit.id);
  const duplicate = (x: Entry) =>
    s.entries.some(
      (y) =>
        x.date === y.date &&
        x.amount === y.amount &&
        x.kind === y.kind &&
        (x.description === y.description || x.category === "Debt repayment"),
    );
  const pending = (r: Row) => r.status === "Check" || r.status === "Suggested";
  const needs = rows.filter(pending);
  const visible = only && needs.length ? needs : rows;
  const entries = rows.map((r) => r.entry);
  function change(fn: (rows: Row[]) => Row[]) {
    set((prev) => prev && { ...prev, rows: fn(prev.rows) });
  }
  function submit() {
    if (needs.length || !entries.length) return;
    if (
      review?.loan &&
      uniquePayments(rows, s.entries).length !== entries.length
    ) {
      Alert.alert(
        "Check duplicate payments",
        "A payment matches saved activity or another entry. Correct or exclude the duplicate before importing.",
      );
      return;
    }
    const save = () =>
      update({ entries: [...entries, ...s.entries] }, () => router.back());
    if (entries.some(duplicate))
      Alert.alert(
        "Possible duplicates",
        "Check these payments against your existing activity.",
        [{ text: "Review" }, { text: "Import anyway", onPress: save }],
      );
    else save();
  }
  return (
    <Page back key={edit ? "edit" : review ? "review" : "file"}>
      <Label>Activity / Import</Label>
      <T size={30} bold>
        {edit
          ? adding
            ? "Missing payment"
            : "Check details"
          : review || status
            ? "Statement review"
            : "Bank statement"}
      </T>
      {edit ? (
        <Card>
          <EntryForm statement x={edit} set={select} />
          {adding ? (
            <T color={muted}>
              Use the date and amount shown on your statement. Only add settled
              payments.
            </T>
          ) : (
            <T color={muted}>
              For expenses, Nemo remembers this choice from saved activity.
              Remove the entry to forget it.
            </T>
          )}
          <Btn
            title={adding ? "Add to review" : "Apply correction"}
            disabled={!valid(edit) || edit.period !== "Once"}
            on={() => {
              if (adding) {
                change((list) => [
                  {
                    entry: edit,
                    status: "Confirmed",
                    reason: "Added manually",
                  },
                  ...list,
                ]);
                filter(false);
              } else
                change((list) =>
                  list.map((r) =>
                    r.entry.id === edit.id ? confirmRow(r, edit) : r,
                  ),
                );
              select(undefined);
            }}
          />
          <Btn soft title="Cancel" on={() => select(undefined)} />
        </Card>
      ) : (
        <>
          {!review && !status && (
            <T color={muted}>
              Choose an unlocked text PDF up to 6 MB and 30 pages. Reading
              happens on this phone. Only generic merchant terms go to Groq for
              suggestions. Confirmed rows save to your account.
            </T>
          )}
          {!status && (
            <Btn soft title={file ? "Replace PDF" : "Select PDF"} on={pick} />
          )}
          {file && !review && (
            <Card>
              <T bold>{file.name}</T>
              {status ? (
                <>
                  <LocalReader
                    uri={file.uri}
                    done={read}
                    fail={stop}
                    progress={show}
                  />
                  <NemoLoader label={status} />
                  <Btn soft title="Cancel" on={() => stop("")} />
                </>
              ) : (
                <>
                  <Btn soft title="Preview document" on={preview} />
                  {!!error && <T color={gold}>{error}</T>}
                  <Btn
                    title="Extract transactions"
                    on={() => {
                      fail("");
                      show("Reading on this phone…");
                    }}
                  />
                </>
              )}
            </Card>
          )}
          {review && (
            <>
              {review.summary && <LoanSummaryCard data={review.summary} />}
              <Card glow>
                <Label>
                  {review.loan ? "Selected for import" : "Bank statement"} ·{" "}
                  {rows.length} entries
                </Label>
                <T bold size={24}>
                  {money(sum(entries.filter((e) => e.kind === "expense")))} out
                </T>
                {!review.loan && (
                  <T>
                    {money(sum(entries.filter((e) => e.kind === "income")))} in
                  </T>
                )}
                <T>
                  {rows.filter((r) => r.status === "Automatic").length}{" "}
                  automatic ·{" "}
                  {rows.filter((r) => r.status === "Suggested").length}{" "}
                  suggested · {rows.filter((r) => r.status === "Check").length}{" "}
                  uncertain ·{" "}
                  {rows.filter((r) => r.status === "Confirmed").length}{" "}
                  confirmed
                </T>
                {review.loan && (
                  <>
                    <T color={review.reconciled ? mint : gold}>
                      {review.reconciled
                        ? "Source columns match the ledger totals only."
                        : "Source totals unverified. Check each payment."}
                    </T>
                    <T color={muted}>
                      Payments and paid fees only. Dues, bounced attempts,
                      adjustments and principal or interest breakdowns stay out.
                      Outstanding is for reference.
                    </T>
                  </>
                )}
                {!!review.unread && (
                  <T color={gold}>
                    {review.unread} dated rows could not be read. Compare the
                    PDF and add any missing payments before importing.
                  </T>
                )}
                {ai === null ? (
                  <NemoLoader
                    compact
                    label="Checking categories… You can review now."
                  />
                ) : ai ? (
                  <T color={muted}>{ai}</T>
                ) : null}
                <Btn soft title="Compare with PDF" on={preview} />
                <Btn
                  soft
                  title="Add missing payment"
                  disabled={rows.length >= 500}
                  on={() =>
                    select({
                      id: randomUUID(),
                      date: day(),
                      amount: 0,
                      description: "",
                      category: review.loan ? "Debt repayment" : "Other",
                      kind: "expense",
                      period: "Once",
                    })
                  }
                />
                {needs.length > 0 ? (
                  <Btn
                    title={
                      only
                        ? "Show all"
                        : "Review " + needs.length + " uncertain or suggested"
                    }
                    on={() => {
                      filter(!only);
                      more(8);
                    }}
                  />
                ) : rows.length ? (
                  <Btn title="Confirm import" on={submit} />
                ) : (
                  <T>No payments selected.</T>
                )}
              </Card>
              <T color={muted}>
                Check amounts and direction. Exclude transfers between your
                accounts. Only import payments once.
              </T>
              {visible.slice(0, limit).map((r) => {
                const x = r.entry;
                return (
                  <Card key={x.id}>
                    <T color={pending(r) ? gold : mint}>
                      {r.status} · {r.reason}
                    </T>
                    <T bold size={19}>
                      {x.description} · {money(x.amount)}
                    </T>
                    <T>
                      {x.date} · {x.kind} · {x.category}
                    </T>
                    {r.recurring && <T color={mint}>Repeats about monthly</T>}
                    {duplicate(x) && <T color={gold}>Possible duplicate</T>}
                    <View style={wrap}>
                      {pending(r) && (
                        <Btn
                          title="Accept"
                          on={() =>
                            change((list) =>
                              list.map((a) =>
                                a.entry.id === x.id ? confirmRow(a, x) : a,
                              ),
                            )
                          }
                        />
                      )}
                      <Btn soft title="Correct" on={() => select(x)} />
                      <Btn
                        soft
                        title="Exclude"
                        on={() =>
                          change((list) =>
                            list.filter((a) => a.entry.id !== x.id),
                          )
                        }
                      />
                    </View>
                  </Card>
                );
              })}
              {visible.length > limit && (
                <Btn soft title="Show more" on={() => more(limit + 8)} />
              )}
              {needs.length > 0 && (
                <T color={gold}>
                  Accept, correct or exclude {needs.length} remaining before
                  importing.
                </T>
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}
