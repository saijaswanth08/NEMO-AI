import { day, sum, type Entry } from "./finance";
import type { LoanSummary } from "./loan";
export type Snapshot = Pick<
  LoanSummary,
  "original" | "outstanding" | "status" | "closed" | "emi" | "reported"
> & { batch: string };
export function snapshot(batch: string, s: LoanSummary): Snapshot {
  const { original, outstanding, status, closed, emi, reported } = s;
  return { batch, original, outstanding, status, closed, emi, reported };
}
// A batch prefix survives the existing API's entry schema and ordinary edits.
// It carries no statement amounts, customer information or document names.
export function batchOf(e: Entry) {
  return e.period === "Once"
    ? /^(bank|loan)\.\d+\.[\w-]+(?=\.)/.exec(e.id)?.[0]
    : "";
}
export function totals(entries: Entry[]) {
  const dates = entries.map((e) => e.date).sort();
  return {
    count: entries.length,
    start: dates[0],
    end: dates.at(-1),
    received: sum(entries.filter((e) => e.kind === "income")),
    spent: sum(entries.filter((e) => e.kind === "expense")),
  };
}
export function imports(entries: Entry[]) {
  const groups = new Map<string, Entry[]>();
  let current = false,
    recorded = false;
  const month = day().slice(0, 7);
  for (const e of entries) {
    if (e.period !== "Once") continue;
    recorded = true;
    if (e.date.startsWith(month)) current = true;
    const key = batchOf(e);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }
  const sorted = [...groups.keys()].sort(
    (a, b) => Number(b.split(".")[1]) - Number(a.split(".")[1]),
  );
  const latest = sorted[0];
  const cards = [...new Set(sorted.map((k) => k.split(".")[0]))].map((kind) => {
    const batch = sorted.find((k) => k.startsWith(kind + "."))!;
    return { batch, loan: kind === "loan", ...totals(groups.get(batch)!) };
  });
  const prior = entries.filter(
    (e) =>
      e.period === "Once" &&
      !batchOf(e) &&
      e.kind === "expense" &&
      ((e.description === "Loan payment" && e.category === "Debt repayment") ||
        (e.category === "Financial charges" &&
          ["Bounce fee paid", "Penalty paid"].includes(e.description))),
  );
  if (
    !cards.some((c) => c.loan) &&
    prior.some((e) => e.description === "Loan payment")
  )
    cards.push({ batch: "legacy", loan: true, ...totals(prior) });
  return { latest, cards, all: !!cards.length || (recorded && !current) };
}
