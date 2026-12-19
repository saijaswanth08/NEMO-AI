import {
  groups,
  merchantTerms,
  validDate,
  type Entry,
  type State,
} from "./finance";
import {
  loanSummary,
  movement,
  uniquePayments,
  type LoanSummary,
} from "./loan";
type Status = "Automatic" | "Suggested" | "Check" | "Confirmed";
export type Row = {
  entry: Entry;
  status: Status;
  reason: string;
  recurring?: boolean;
  hint?: string;
};
export type Review = {
  loan: boolean;
  summary?: LoanSummary;
  skipped?: number;
  rows: Row[];
  unread: number;
  outstanding?: number;
  reconciled?: boolean;
};
const merchants: [string, RegExp][] = [
  ["Housing", /\b(rent|mortgage|house rent)\b/i],
  [
    "Groceries",
    /\b(grocery|groceries|market|blinkit|zepto|bigbasket|dmart|instamart)\b/i,
  ],
  ["Dining", /\b(zomato|swiggy|dominos|kfc|mcdonalds)\b/i],
  ["Transport", /\b(uber|ola|petrol|metro|hpcl|iocl|rapido|irctc)\b/i],
  ["Bills", /\b(electricity|electric|water|broadband|airtel|jio)\b/i],
  ["Shopping", /\b(amazon|flipkart|myntra|meesho)\b/i],
  ["Subscriptions", /\b(netflix|spotify|hotstar)\b/i],
  ["Healthcare", /\b(hospital|pharma|pharmacy)\b/i],
  ["Entertainment", /\b(cinema|movie|pvr|inox)\b/i],
  ["Debt repayment", /\b(emi|loan repayment|bajajfinance)\b/i],
  ["Financial charges", /\b(bank fee|bank charges|penal charges)\b/i],
];
function key(desc: string) {
  const name = desc
    .toLowerCase()
    .replace(
      /\b(upi|imps|neft|rtgs|pos|dr|cr|ref|txn|payment|transfer|to|from|ach)\b/g,
      " ",
    )
    .replace(/[^a-z]+/g, " ")
    .trim();
  return name.length > 2 ? name : "";
}
function hint(desc: string) {
  return [
    ...new Set(
      desc
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((w) => merchantTerms.includes(w)),
    ),
  ]
    .slice(0, 4)
    .join(" ");
}
function iso(a: string, b: string, c: string) {
  const index = "jan feb mar apr may jun jul aug sep oct nov dec"
    .split(" ")
    .indexOf(b.slice(0, 3).toLowerCase());
  const month = index < 0 ? b : String(index + 1);
  const date = (
    a.length === 4 ? [a, month, c] : [c.length === 2 ? "20" + c : c, month, a]
  )
    .map((s) => s.padStart(2, "0"))
    .join("-");
  return validDate(date) ? date : "";
}
function money(raw: string) {
  return Number(raw.replaceAll(",", ""));
}
function decimals(line: string) {
  return (line.match(/\d[\d,]*\.\d\d\b/g) ?? []).map(money);
}
function rawEntry(
  id: string,
  date: string,
  description: string,
  amount: number,
  category: string,
): Entry {
  return {
    id,
    date,
    description,
    amount,
    category,
    kind: "expense",
    period: "Once",
  };
}
export function reviewStatement(
  text: string,
  state: State,
  id: () => string,
): Review {
  const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, " "));
  const loan =
    /\bloan\b/i.test(text) &&
    /instal+ment|principal|repayment/i.test(text) &&
    /outstanding|penal charges|loan statement/i.test(text);
  const summary = loan ? loanSummary(lines) : undefined;
  const review: Review = {
    rows: [],
    loan,
    unread: 0,
    summary,
    outstanding: summary?.outstanding,
  };
  const totals = [0, 0, 0, 0, 0, 0];
  let expected: number[] | undefined;
  const known = new Map<string, string>();
  const dates = new Map<string, Set<number>>();
  function remember(e: Entry) {
    const name = key(e.description);
    if (!name || e.period !== "Once" || e.kind !== "expense") return;
    if (e.learned && !known.has(name)) known.set(name, e.category);
    const group = name + "|" + e.amount;
    if (!dates.has(group)) dates.set(group, new Set());
    dates.get(group)!.add(Date.parse(e.date) / 86400000);
  }
  state.entries.forEach(remember);
  for (const line of lines) {
    if (loan && /^-?\s*total\s+-/i.test(line)) expected = decimals(line);
    const m = line.match(
      /^(?:\d+[.)]?\s+)?(\d{1,4})[-/. ](\d{1,2}|[a-z]{3,9})[-/. ](\d{2}|\d{4})\s+(.+)$/i,
    );
    if (!m) continue;
    const date = iso(m[1], m[2], m[3]);
    if (!date) {
      review.unread++;
      continue;
    }
    const detail = m[4]
      .replace(/^\d{1,2}[:]\d{2}(?::\d{2})?\s+/, "")
      .replace(/^(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\s+/, "")
      .replace(/\b(CR|DR)\.(?=\s|$)/gi, "$1")
      .replace(/\b(?:INR|Rs\.?)\s*(?=\d)/gi, "");
    if (
      /^(?:(?:opening|closing|starting|ending) balance|balance (?:b\/f|c\/f|brought|carried)|carry forward)\b/i.test(
        detail,
      )
    )
      continue;
    if (summary) {
      // Lender ledger: debit, credit, bounce due/paid, penalty due/paid, days, balance.
      const cols = decimals(detail);
      const item = movement(date, detail, cols);
      summary.history.push(item);
      if (cols.length !== 7) {
        review.unread++;
        continue;
      }
      totals.forEach((_, i) => (totals[i] += Math.round(cols[i] * 100)));
      if (item.note !== "Receipt") {
        if (item.note !== "Ledger only") continue;
        if (cols[1] || cols[3] || cols[5]) review.unread++;
        continue;
      }
      for (const [index, title] of [
        [1, "Loan payment"],
        [3, "Bounce fee paid"],
        [5, "Penalty paid"],
      ] as const) {
        if (cols[index] > 0 && cols[index] <= 1e10)
          review.rows.push({
            entry: rawEntry(
              id(),
              date,
              title,
              cols[index],
              index === 1 ? "Debt repayment" : "Financial charges",
            ),
            status: "Automatic",
            reason: "Paid column",
          });
      }
      continue;
    }
    const p = detail.match(
      /^(.+?)\s+(?:(cr|dr|credit|debit)\s+)?([+-]?)₹?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(cr|dr|credit|debit)?(?:\s+[\d,]+\.\d\d)?$/i,
    );
    if (
      !p ||
      !(money(p[4]) > 0 && money(p[4]) <= 1e10) ||
      /\b(opening|closing) balance\b/i.test(p[1]) ||
      /\d\.\d\d\s*$/.test(p[1])
    ) {
      review.unread++;
      continue;
    }
    const desc = p[1].slice(0, 150),
      direction = p[5] || p[2] || p[3] || /\bUPI[/-](CR|DR)\b/i.exec(desc)?.[1];
    const entry = rawEntry(id(), date, desc, money(p[4]), "Other");
    const status = direction ? "Automatic" : "Check";
    if (
      /^cr/i.test(direction || "") ||
      direction === "+" ||
      (!direction && /\b(salary|refund|interest credited)\b/i.test(desc))
    ) {
      entry.kind = "income";
      entry.category = "Deposit";
      review.rows.push({
        entry,
        status,
        reason: direction ? "Credit" : "Check income or expense",
      });
      continue;
    }
    const learned = known.get(key(desc));
    const match = merchants.find(([, re]) => re.test(desc))?.[0];
    entry.category = learned || match || "Other";
    const reason = !direction
      ? "Check income or expense"
      : learned
        ? "Your previous choice"
        : match
          ? "Merchant match"
          : "Unknown payee";
    review.rows.push({
      entry,
      status: learned || match ? status : "Check",
      reason,
      hint: direction && !match && !learned ? hint(desc) : undefined,
    });
    remember(entry);
  }
  if (summary) {
    review.reconciled =
      !review.unread &&
      !!expected &&
      expected.length === 6 &&
      totals.every((v, i) => Math.round(expected![i] * 100) === v);
    const count = review.rows.length;
    review.rows = uniquePayments(review.rows, state.entries);
    summary.skipped = count - review.rows.length;
    const reversal = summary.history.some(
      (m) => m.note === "Reversal or waiver",
    );
    if (!review.reconciled || reversal)
      for (const r of review.rows) {
        r.status = "Check";
        r.reason = reversal
          ? "Check for reversed payments"
          : "Check paid column against PDF";
      }
  } else
    for (const r of review.rows) {
      const e = r.entry;
      if (e.kind !== "expense") continue;
      const set = dates.get(key(e.description) + "|" + e.amount);
      const d = Date.parse(e.date) / 86400000;
      r.recurring =
        !!set &&
        [26, 27, 28, 29, 30, 31, 32, 33, 34, 35].some(
          (n) => set.has(d - n) || set.has(d + n),
        );
      if (!r.recurring || r.reason !== "Unknown payee") continue;
      const matches = groups.filter(
        (g) =>
          Number(state.profile[g === "Debt repayment" ? "repayment" : g]) ===
          e.amount,
      );
      if (matches.length === 1) {
        e.category = matches[0];
        r.reason = "Matches your monthly estimate";
        r.status = "Suggested";
        r.hint = undefined;
      }
    }
  if (!summary) {
    // Consume saved matches once. Two identical purchases can be legitimate.
    const fingerprint = (e: Entry) =>
      JSON.stringify([
        e.date,
        e.kind,
        Math.round(e.amount * 100),
        e.description.trim().toLowerCase(),
      ]);
    const saved = new Map<string, number>();
    for (const e of state.entries)
      if (e.period === "Once") {
        const k = fingerprint(e);
        saved.set(k, (saved.get(k) ?? 0) + 1);
      }
    const seen = new Set<string>();
    const count = review.rows.length;
    review.rows = review.rows.filter((r) => {
      const k = fingerprint(r.entry);
      const matches = saved.get(k) ?? 0;
      const repeated = seen.has(k);
      seen.add(k);
      if (matches) {
        saved.set(k, matches - 1);
        return false;
      }
      if (repeated) {
        r.status = "Check";
        r.reason = "Possible repeat payment";
        r.hint = undefined;
      }
      return true;
    });
    review.skipped = count - review.rows.length;
  }
  if (review.rows.length > 500)
    throw Error("Choose a shorter statement with at most 500 payments.");
  return review;
}
export function applySuggestions(
  rows: Row[],
  hints: string[],
  categories: string[],
) {
  return rows.map((r) => {
    const category = r.hint && categories[hints.indexOf(r.hint)];
    if (
      !category ||
      category === "Other" ||
      !groups.includes(category) ||
      r.status !== "Check"
    )
      return r;
    return {
      ...r,
      entry: { ...r.entry, category },
      status: "Suggested" as const,
      reason: "AI suggestion",
    };
  });
}
export function confirmRow(row: Row, entry: Entry): Row {
  return {
    ...row,
    entry: {
      ...entry,
      period: "Once",
      learned:
        entry.kind === "expense" &&
        !!key(entry.description) &&
        row.reason !== "Paid column",
    },
    hint: undefined,
    status: "Confirmed",
    reason: "Your choice",
  };
}
