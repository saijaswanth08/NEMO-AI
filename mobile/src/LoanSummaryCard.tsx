import { useState } from "react";
import { View } from "react-native";
import type { LoanSummary } from "./loan";
import { Btn, Card, Label, T, gold, mint, money, muted, row } from "./ui";

export function LoanSummaryCard({ data: s }: { data: LoanSummary }) {
  const [limit, show] = useState(0);
  const receipts = s.history.filter((m) => m.note === "Receipt");
  const sum = (index: number) =>
    receipts.reduce((v, m) => v + Math.round(m.columns[index] * 100), 0) / 100;
  const advances = s.history.filter(
    (m) => m.note === "Adjustment" && /adv(?:ance)?\s+emi/i.test(m.title),
  );
  const advance =
    advances.reduce((a, m) => a + Math.round(m.columns[1] * 100), 0) / 100;
  function line(label: string, v?: number | string) {
    return (
      <View key={label} style={{ ...row, justifyContent: "space-between" }}>
        <T color={muted} size={14}>
          {label}
        </T>
        <T bold>
          {v === undefined
            ? "Not listed"
            : typeof v === "number"
              ? money(v)
              : v}
        </T>
      </View>
    );
  }
  return (
    <Card glow>
      <Label>Loan summary · From PDF</Label>
      <T size={25} bold>
        {s.status ?? "Status not listed"}
      </T>
      {(s.closed || /closed/i.test(s.status ?? "")) &&
        line("Closure date", s.closed)}
      {line("Original loan", s.original)}
      {line("Outstanding", s.outstanding)}
      {line("Total loan repaid", s.reported)}
      {line("Principal received", s.principal)}
      {!!s.difference && (
        <T color={gold}>
          The lender’s figures differ by {money(Math.abs(s.difference))}. No
          payment was added for this difference.
        </T>
      )}
      {line("First instalment", s.first)}
      {line("Regular EMI", s.emi)}
      <Label>Interest and charges</Label>
      {line("Interest received", s.interest)}
      {line("Upfront customer interest", s.upfront)}
      {line("Processing fees", s.processing)}
      {line("Other receivables paid", s.other)}
      {line("Margin money", s.margin)}
      {line("Advance EMI applied", advances.length ? advance : undefined)}
      <T color={muted} size={13}>
        These figures may overlap. Advance adjustments apply earlier payments.
        None of the summary figures are added to spending.
      </T>
      <Label>Receipts · Before review</Label>
      {line("Payment credits", receipts.length ? sum(1) : undefined)}
      {line("Bounce fees paid", receipts.length ? sum(3) : undefined)}
      {line("Penalties paid", receipts.length ? sum(5) : undefined)}
      <T color={muted} size={13}>
        The first instalment may include fees. Only the entries selected below
        will be saved. This summary and ledger stay in this review.
      </T>
      {s.skipped > 0 && (
        <T color={gold}>
          {s.skipped} possible duplicate entries left out. Check saved activity
          before adding missing payments.
        </T>
      )}
      <Btn
        soft
        title={
          limit
            ? "Hide statement history"
            : "Statement history · " + s.history.length + " rows"
        }
        on={() => show(limit ? 0 : 10)}
      />
      {!!limit && (
        <>
          <T color={muted}>
            Original lender ledger, including dues, failed attempts and
            adjustments. Balances are shown after each row.
          </T>
          {s.history.slice(0, limit).map((m, i) => (
            <View
              key={i}
              style={{
                paddingVertical: 10,
                borderTopColor: "#395550",
                borderTopWidth: 1,
                gap: 6,
              }}
            >
              <T color={m.note === "Receipt" ? mint : muted} size={13}>
                {m.date} · {m.note}
              </T>
              <T bold>{m.title}</T>
              {m.columns.length === 7 && (
                <>
                  {line("Debit", m.columns[0])}
                  {line("Credit", m.columns[1])}
                  {!!(m.columns[2] || m.columns[3]) &&
                    line(
                      "Bounce due / paid",
                      money(m.columns[2]) + " / " + money(m.columns[3]),
                    )}
                  {!!(m.columns[4] || m.columns[5]) &&
                    line(
                      "Penalty due / paid",
                      money(m.columns[4]) + " / " + money(m.columns[5]),
                    )}
                  {m.days !== undefined &&
                    line("Delay in days", String(m.days))}
                  {line("Balance", m.columns[6])}
                </>
              )}
            </View>
          ))}
          {limit < s.history.length && (
            <Btn
              soft
              title="More statement history"
              on={() => show(limit + 20)}
            />
          )}
        </>
      )}
    </Card>
  );
}
