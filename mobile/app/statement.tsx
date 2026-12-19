import { NemoLoader } from "../src/NemoLoader";
import { LoanSummaryCard } from "../src/LoanSummaryCard";
import { uniquePayments } from "../src/loan";
import { snapshot, totals } from "../src/imports";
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
    [history, toggleHistory] = useState(false),
    [opened, expand] = useState<string>(),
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
      toggleHistory(false);
      expand(undefined);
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
      if (!result.rows.length && !result.summary && !result.skipped)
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
  const visible = history ? rows : needs.slice(0, 1);
  const charges = rows.filter(
    (r) => r.entry.category === "Financial charges",
  ).length;
  const entries = rows.map((r) => r.entry);
  function change(fn: (rows: Row[]) => Row[]) {
    set((prev) => prev && { ...prev, rows: fn(prev.rows) });
  }
  const alreadySaved =
    review?.summary &&
    s.loans?.find(
      (l) =>
        JSON.stringify(l.history) === JSON.stringify(review.summary?.history) &&
        l.original === review.summary?.original &&
        l.reported === review.summary?.reported &&
        l.status === review.summary?.status &&
        l.emi === review.summary?.emi &&
        l.outstanding === review.summary?.outstanding &&
        l.closed === review.summary?.closed,
    );
  function submit() {
    if (needs.length || (!entries.length && (!review?.summary || alreadySaved)))
      return;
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
    const save = () => {
      const prior =
        review?.summary && !entries.length && review.summary.skipped
          ? s.loans?.filter(
              (l) =>
                !l.history.length &&
                l.original === review.summary?.original &&
                l.emi === review.summary?.emi &&
                l.closed === review.summary?.closed &&
                l.outstanding === review.summary?.outstanding &&
                l.reported === review.summary?.reported &&
                l.original !== undefined,
            )
          : undefined;
      const batch =
        alreadySaved?.batch ??
        (prior?.length === 1 ? prior[0].batch : undefined) ??
        (review?.loan ? "loan" : "bank") +
          "." +
          Date.now() +
          "." +
          randomUUID();
      const tagged = entries.map((e) => ({ ...e, id: batch + "." + e.id }));
      const t = totals(tagged);
      const record =
        review?.summary && !alreadySaved
          ? snapshot(batch, review.summary)
          : undefined;
      update(
        {
          entries: [...tagged, ...s.entries],
          ...(record
            ? {
                loans: [
                  record,
                  ...(s.loans ?? []).filter((l) => l.batch !== batch),
                ],
              }
            : {}),
        },
        () => {
          router.back();
          if (!tagged.length)
            return Alert.alert(
              "Loan saved",
              "Open Saved loans in Settings. No additional payments were recorded.",
            );
          Alert.alert(
            "Import successful",
            t.count +
              (t.count === 1 ? " transaction" : " transactions") +
              " saved · " +
              money(t.received) +
              " in · " +
              money(t.spent) +
              " out. Home and Activity now show all dates.",
          );
        },
      );
    };
    if (rows.some((r) => r.status !== "Confirmed" && duplicate(r.entry)))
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
                toggleHistory(false);
                expand(undefined);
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
              happens on this phone. Only generic merchant terms go to an
              external AI service for suggestions. Confirmed rows save to your
              account.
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

                <T color={muted}>
                  {review.loan
                    ? rows.length -
                      charges +
                      " payments · " +
                      charges +
                      " charges"
                    : entries.filter((e) => e.kind === "expense").length +
                      " debits · " +
                      entries.filter((e) => e.kind === "income").length +
                      " credits"}
                </T>
                {!!review.skipped && (
                  <T color={gold}>
                    {review.skipped} matching entries already saved and left
                    out.
                  </T>
                )}
                {review.loan && (
                  <T color={review.reconciled ? mint : gold}>
                    {review.reconciled
                      ? "Source columns match the ledger totals only."
                      : "Source totals unverified. Check each payment."}
                  </T>
                )}
                {!!review.unread && (
                  <T color={gold}>
                    {review.unread} dated rows could not be read. Compare the
                    PDF and add any missing payments before importing.
                  </T>
                )}
                {needs.length ? (
                  <T color={gold}>
                    {needs.length} to check · {rows.length - needs.length} ready
                  </T>
                ) : rows.length ? (
                  <Btn title="Confirm import" on={submit} />
                ) : review.summary &&
                  !alreadySaved &&
                  (review.summary.history.length > 0 ||
                    review.summary.original !== undefined) ? (
                  <Btn title="Save loan details only" on={submit} />
                ) : (
                  <T>
                    {alreadySaved
                      ? "Loan already saved. No new payments."
                      : "No new payments selected."}
                  </T>
                )}
                {!!rows.length && (
                  <Btn
                    soft
                    title={
                      history
                        ? "Hide transactions"
                        : "View transactions · " + rows.length
                    }
                    on={() => {
                      toggleHistory(!history);
                      expand(undefined);
                      more(8);
                    }}
                  />
                )}
                {ai === null ? (
                  <NemoLoader
                    compact
                    label="Checking categories… You can review now."
                  />
                ) : ai ? (
                  <T color={muted}>{ai}</T>
                ) : null}

                {(history || !!review.unread || !rows.length) && (
                  <>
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
                  </>
                )}
              </Card>
              {!history && needs.length > 0 && (
                <Label>Check this transaction</Label>
              )}
              {visible.slice(0, limit).map((r) => {
                const x = r.entry;
                return (
                  <Card key={x.id}>
                    {history && (
                      <Btn
                        soft
                        title={
                          x.date +
                          " · " +
                          x.description +
                          " · " +
                          money(x.amount) +
                          (opened === x.id ? "  ▴" : "  ▾") +
                          (pending(r) ? " · Check" : "")
                        }
                        on={() => expand(opened === x.id ? undefined : x.id)}
                      />
                    )}
                    {(!history || opened === x.id) && (
                      <>
                        <T color={pending(r) ? gold : mint}>
                          {r.status} · {r.reason}
                        </T>
                        <T bold size={19}>
                          {x.description} · {money(x.amount)}
                        </T>
                        <T>
                          {x.date} · {x.kind} · {x.category}
                        </T>
                        {r.recurring && (
                          <T color={mint}>Repeats about monthly</T>
                        )}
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
                      </>
                    )}
                  </Card>
                );
              })}
              {visible.length > limit && (
                <Btn soft title="Show more" on={() => more(limit + 8)} />
              )}
              {history && needs.length > 0 && (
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
