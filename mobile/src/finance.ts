export const groups = [
  "Housing",
  "Groceries",
  "Transport",
  "Bills",
  "Shopping",
  "Entertainment",
  "Subscriptions",
  "Healthcare",
  "Dining",
  "Debt repayment",
  "Financial charges",
  "Other",
];
export const periods = ["Monthly", "Weekly", "Fortnightly", "Annual", "Once"];
export type Entry = {
  id: string;
  kind: "income" | "expense";
  amount: number;
  date: string;
  category: string;
  description: string;
  period: string;
  learned?: boolean;
};
export type Goal = { id: string; name: string; target: number; saved: number };
export type Msg = { role: "user" | "assistant"; content: string };
export type Thread = { id: string; messages: Msg[] };
export type State = {
  loans?: import("./imports").Snapshot[];
  profile: Record<string, string>;
  step: number;
  ready: boolean;
  entries: Entry[];
  limits: Record<string, number>;
  goals: Goal[];
  threads: Thread[];
  prefs: Record<string, boolean>;
};
export const initial: State = {
  profile: {},
  step: 0,
  ready: false,
  entries: [],
  limits: {},
  goals: [],
  threads: [],
  prefs: {},
};
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function validDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    !isNaN(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export const round = (n: number) => Math.round(n * 100) / 100;
export function sum(list: Entry[]) {
  return round(list.reduce((n, x) => n + x.amount, 0));
}
export function report(s: State, month = day().slice(0, 7)) {
  const rows = s.entries.filter(
    (x) => x.period === "Once" && x.date.startsWith(month),
  );
  const expenses = rows.filter((x) => x.kind === "expense"),
    spent = sum(expenses),
    received = sum(rows.filter((x) => x.kind === "income"));
  const factors: Record<string, number> = {
    Monthly: 1,
    Annual: 1 / 12,
    Weekly: 52 / 12,
    Fortnightly: 26 / 12,
  };
  const expected = round(
    s.entries
      .filter(
        (x) =>
          x.kind === "income" &&
          x.period !== "Once" &&
          x.date.slice(0, 7) <= month,
      )
      .reduce((n, x) => n + x.amount * factors[x.period], 0),
  );
  const breakdown = groups
    .map((category) => ({
      category,
      total: sum(expenses.filter((x) => x.category === category)),
    }))
    .sort((a, b) => b.total - a.total);
  return {
    month,
    spent,
    received,
    recordedNet: round(received - spent),
    expected,
    breakdown,
    budgetLeft: s.limits.Monthly ? round(s.limits.Monthly - spent) : null,
  };
}

// Only these generic business terms may leave the device for categorization.
export const merchantTerms =
  "bakery cafe kitchen dining restaurant dhaba canteen foods pizza burger tea coffee sweets supermarket mart produce vegetables fruits dairy provision retail textiles apparel fashion footwear electronics books stationery broadband telecom mobile recharge gas power utility pharmacy clinic medical diagnostics dental optical fitness gym bus taxi toll parking rail fuel airlines travel ticket theatre streaming membership music internet cable hostel apartment maintenance courier hotel laundry insurance lender finance credit instalment installment service store outlet services centre online".split(
    " ",
  );
