import type { Entry } from "./finance";
import type { Row } from "./review";

export type Movement = {
  date: string;
  title: string;
  columns: number[];
  days?: number;
  note: string;
};
export function loanSummary(lines: string[]) {
  const text = lines.join("\n");
  function amount(label: RegExp, received = false, ignore?: RegExp) {
    for (const line of lines) {
      if (ignore?.test(line)) continue;
      const match = label.exec(line);
      if (!match) continue;
      const rest = line
        .slice(match.index + match[0].length)
        .replace(
          /^[\s:*–-]*(?:\(\s*(?:₹|Rs\.?|INR)\s*\)|₹|Rs\.?|INR)?[\s:*–-]*/i,
          "",
        );
      const values = rest
        .match(/^\d[\d,]*(?:\.\d{1,2})?(?:\s+\d[\d,]*(?:\.\d{1,2})?)*/)?.[0]
        .split(/\s+/);
      if (!values || values.length !== (received ? 3 : 1)) continue;
      const value = Number(values[received ? 1 : 0].replaceAll(",", ""));
      if (Number.isFinite(value)) return value;
    }
  }
  const status = text.match(
    /\bloan status\s*[:–-]?\s*(closed|active|open|foreclosed|settled|cancelled|overdue|written off)\b/i,
  )?.[1];
  const closed = text.match(
    /\b(?:loan closure date|date of closure|closed on)\s*[:–-]?\s*(\d{1,4}[-/. ](?:[a-z]{3,9}|\d{1,2})[-/. ]\d{2,4})\b/i,
  )?.[1];
  const reported = amount(/\btotal loan amount repaid\b/i);
  const principal =
    amount(/^principal component\b/i, true) ??
    amount(/^principal (?:repaid|paid)\b/i);
  return {
    original: amount(
      /\b(?:original |sanctioned )?loan amount(?!\s+(?:repaid|outstanding))\b/i,
      false,
      /(?:future|outstanding|remaining)\s+loan amount/i,
    ),
    reported,
    principal,
    status,
    closed,
    difference:
      reported !== undefined && principal !== undefined
        ? Math.round((reported - principal) * 100) / 100
        : undefined,
    emi: amount(
      /^(?:regular |monthly )?(?:instal+ment amount|emi(?: amount)?)\b/i,
    ),
    first: amount(/^first (?:instal+ment amount|emi)\b/i),
    outstanding:
      amount(/^total outstanding amount\b/i) ??
      amount(/^outstanding balance\b/i),
    upfront: amount(/upfront interest from customer/i),
    interest:
      amount(/^interest component\b/i, true) ?? amount(/^interest paid\b/i),
    other: amount(/^other receivables\b/i, true),
    processing: amount(/^processing fees(?:\/upfront charges)?/i),
    margin: amount(/^margin money amount/i),
    history: [] as Movement[],
    skipped: 0,
  };
}
export type LoanSummary = ReturnType<typeof loanSummary>;
export function movement(
  date: string,
  detail: string,
  columns: number[],
): Movement {
  const title = detail
    .split(/\d[\d,]*\.\d\d\b/)[0]
    .replace(/\s*-\s*$/, "")
    .trim()
    .slice(0, 90);
  const days = detail.match(/(?:\.\d\d)\s+(\d+)\s+[\d,]+\.\d\d\s*$/)?.[1];
  const note =
    columns.length !== 7
      ? "Unreadable"
      : /adjustment|adv(?:ance)?\s+emi/i.test(title)
        ? "Adjustment"
        : /bounc(ed|ing)|failed|dishonou?red/i.test(title)
          ? "Failed attempt"
          : /revers|refund|cancel|waiv/i.test(title)
            ? "Reversal or waiver"
            : /^(amount|payment)\s+received\b/i.test(title)
              ? "Receipt"
              : "Ledger only";
  return { date, title, columns, note, days: days ? Number(days) : undefined };
}
// Do not mix lender credits with new cash. Keep the source ledger untouched
// so users can still inspect excluded items and compare them with the PDF.
export function uniquePayments(rows: Row[], saved: Entry[]) {
  const seen = new Set<string>();
  const key = (e: Entry) =>
    [e.date, e.kind, Math.round(e.amount * 100)].join("|");
  const existing = new Set(
    saved
      .filter(
        (e) =>
          e.period === "Once" &&
          (e.category === "Debt repayment" ||
            /\b(?:emi|loan|bounce fee paid|penalty paid)\b/i.test(
              e.description,
            )),
      )
      .map(key),
  );
  const daily = new Map<string, number>();
  const distinct = rows.filter(({ entry: e }) => {
    const fingerprint = key(e) + "|" + e.description;
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    daily.set(e.date, (daily.get(e.date) ?? 0) + Math.round(e.amount * 100));
    return true;
  });
  return distinct.filter(
    ({ entry: e }) =>
      !existing.has(key(e)) &&
      !existing.has([e.date, e.kind, daily.get(e.date)].join("|")),
  );
}
