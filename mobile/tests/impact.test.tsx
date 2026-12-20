import {
  facts,
  personalTip,
  reviewPrompt,
  scenario,
  wantsReview,
  commentary,
} from "../src/impact";
import { initial, day, type State } from "../src/finance";
import { intent } from "../src/markets";
const month = day().slice(0, 7);
const state: State = {
  ...initial,
  limits: { Monthly: 5000 },
  profile: { debt: "47000", repayment: "2000", savings: "12000" },
  entries: [
    {
      id: "1",
      kind: "expense",
      amount: 2000,
      period: "Once",
      category: "Debt repayment",
      description: "Payment",
      date: month + "-01",
    },
    {
      id: "2",
      kind: "expense",
      amount: 2100.25,
      period: "Once",
      category: "Groceries",
      description: "Food",
      date: month + "-01",
    },
    {
      id: "3",
      kind: "expense",
      amount: 990,
      period: "Once",
      category: "Other",
      description: "Prior",
      date: "2020-04-01",
    },
    {
      id: "4",
      kind: "income",
      amount: 9000,
      period: "Once",
      category: "Salary",
      description: "Pay",
      date: month + "-01",
    },
    {
      id: "5",
      kind: "income",
      amount: 9000,
      period: "Monthly",
      category: "Salary",
      description: "Forecast",
      date: month + "-01",
    },
  ],
  goals: [
    { id: "a", name: "Trip", saved: 700, target: 700 },
    { id: "b", name: "Bike", saved: 1000, target: 8000 },
    { id: "c", name: "Gold ring", saved: 9000, target: 16000 },
  ],
  loans: [
    {
      batch: "loan.1.demo",
      history: [],
      skipped: 0,
      emi: 2000,
      outstanding: 40000,
    },
    {
      batch: "loan.2.demo",
      history: [],
      skipped: 0,
      emi: 2000,
      outstanding: 45000,
    },
  ],
};
test("budget excludes forecasts and prior months, paid EMI counted once", () => {
  const f = facts(state);
  expect(f.room).toBe(899.75);
  expect(f.paid).toBe(2000);
  expect(f.r.recordedNet).toBe(4899.75);
  expect(f.saved).toBe(12000);
  expect(f.gap).toBe(7000);
  expect(f.lines.join(" ")).not.toMatch(/85,000|1,32,000|22,700/);
});
test("closed, settled and zero-balance statements do not project EMIs", () => {
  for (const patch of [
    { closed: "04-03-2025" },
    { status: "Settled" },
    { outstanding: 0 },
    { status: "CLOSED" },
  ]) {
    const s = { ...initial, loans: [{ ...state.loans![0], ...patch }] };
    expect(facts(s).loan).toBeUndefined();
    expect(personalTip(s, "rbi", "")).not.toContain("2,000");
  }
});
test("personalises rate, inflation and market context without implying exposure", () => {
  expect(personalTip(state, "RBI", "")).toContain("₹2,000");
  expect(personalTip(state, "inflation", "")).toContain("₹2,100.25");
  expect(personalTip(state, "nifty", "")).toContain("₹12,000");
  expect(intent("How does inflation affect my budget?")?.news).toBe(true);
  expect(wantsReview("How does inflation affect my budget?")).toBe(true);
  expect(wantsReview("My money check")).toBe(true);
  expect(wantsReview("Daily briefing")).toBe(false);
});
test("uses only the gold goal for the indicative amount", () => {
  const line = personalTip(state, "Gold price", "≈ ₹9,000 per gram");
  expect(line).toContain("1.00 g");
  expect(line).toContain("Gold ring");
  expect(personalTip(state, "gold", "Unavailable")).not.toContain(" g ");
});
test("preview crosses budget limit, reduces net by delta only, never writes", () => {
  const copy = JSON.stringify(state);
  const result = scenario(state, "1000", "EMI");
  expect(result).toContain("₹100.25 over");
  expect(result).toContain("₹3,899.75");
  expect(result).toContain("₹2,000 to ₹3,000");
  expect(scenario(state, "100", "Groceries")).toContain("₹2,200.25");
  expect(JSON.stringify(state)).toBe(copy);
});
test.each(["", "0", "-1", "1.234", "Infinity", "10000000001"])(
  "rejects invalid preview %s",
  (v) => expect(scenario(state, v, "EMI")).toBe(""),
);
test("missing data stays unknown and zero is explicit", () => {
  expect(facts(initial).lines.join(" ")).toContain("Savings not provided");
  expect(facts({ ...initial, profile: { savings: "0" } }).saved).toBe(0);
  expect(scenario(initial, "500", "EMI")).toContain("No limit");
  expect(facts({ ...state, limits: { Monthly: 3000 } }).lines[0]).toContain(
    "over budget",
  );
});
test("AI gets only loan summary and cannot add new figures", () => {
  const prompt = reviewPrompt(state, "RBI", true);
  expect(prompt).toContain("40000");
  expect(prompt).not.toContain("loan.1.demo");
  expect(prompt.length).toBeLessThan(1000);
  expect(commentary("Buy now")).toBe("");
  expect(commentary("Your new EMI is ₹900")).toBe("");
  expect(commentary("Check your loan reset date.")).toBeTruthy();
});
