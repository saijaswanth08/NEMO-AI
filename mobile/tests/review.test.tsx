import { reviewStatement, applySuggestions, confirmRow } from "../src/review";
import { initial, report, type State } from "../src/finance";
let n = 0;
test("bank reimport skips saved matches once and checks extra identical rows", () => {
  const line = "01/12/2026 Uber 120 DR";
  const saved = { ...initial, entries: [parse(line).rows[0].entry] };
  expect(parse(line, saved)).toMatchObject({ rows: [], skipped: 1 });
  expect(parse(line + "\n" + line, saved)).toMatchObject({
    rows: [{ status: "Check" }],
    skipped: 1,
  });
});
test("loan summary keeps conflicting figures separate and never creates a payment from them", () => {
  const result = parse(
    "Loan statement\nFuture Outstanding Loan Amount 140.00\nTotal loan amount repaid 310.00\nPrincipal component 310.00 300.00 10.00\nInstalment Amount 310.00 300.00 10.00",
  );
  expect(result.summary).toMatchObject({
    original: undefined,
    emi: undefined,
    reported: 310,
    principal: 300,
    difference: 10,
  });
  expect(result.rows).toHaveLength(0);
});
test("duplicate loan lines and a saved combined debit don't inflate spending", () => {
  const line =
    "03-Nov-2026 Payment Received 0.00 125.00 0.00 5.00 0.00 0.00 0 0.00";
  const text = "Loan statement\nPrincipal\n" + line;
  const result = parse(text + "\n" + line);
  expect(result.rows.map((r) => r.entry.amount)).toEqual([125, 5]);
  expect(result.summary?.history).toHaveLength(2);
  expect(
    parse(text, {
      ...initial,
      entries: [
        { ...result.rows[0].entry, description: "Shop", category: "Groceries" },
      ],
    }).rows,
  ).toHaveLength(2);
  expect(
    parse(text, {
      ...initial,
      entries: [{ ...result.rows[0].entry, amount: 130 }],
    }).rows,
  ).toHaveLength(0);
});
const parse = (s: string, state: State = initial) =>
  reviewStatement(s, state, () => String(++n));
test("statement totals, signed transfers and date validation", () => {
  const result = parse(
    "01/12/2026 Salary 50000.00 CR\n02/12/2026 Rent 12000.00 DR\n03/12/2026 Uber 350.00 DR\n04/12/2026 Groceries 1800.00 DR\n32/12/2026 Invalid 10 DR",
  );
  expect(result.unread).toBe(1);
  expect(result.rows.map((r) => r.entry.category)).toEqual([
    "Deposit",
    "Housing",
    "Transport",
    "Groceries",
  ]);
  expect(
    report({ ...initial, entries: result.rows.map((r) => r.entry) }, "2026-12")
      .recordedNet,
  ).toBe(35850);
});
test("repeat payee with changing reference suggests a unique onboarding amount", () => {
  const text =
    "01-Nov-2026 UPI/Alex/2345 12000 DR\n01-Dec-2026 UPI/Alex/2983 12000 DR";
  const r = parse(text, { ...initial, profile: { Housing: "12000" } });
  expect(r.rows[0]).toMatchObject({
    status: "Suggested",
    recurring: true,
    entry: { category: "Housing" },
  });
  expect(
    parse(text, {
      ...initial,
      profile: { Housing: "12000", repayment: "12000" },
    }).rows[0].status,
  ).toBe("Check");
  expect(
    parse("01-Nov-2026 UPI/Alex/2345 12000 DR", {
      ...initial,
      profile: { Housing: "12000" },
    }).rows[0].status,
  ).toBe("Check");
});
test("a personal preference only applies to that account and merchant", () => {
  const x = parse("01/12/2026 UPI/Blinkit/923 120 DR").rows[0];
  const learned = confirmRow(x, { ...x.entry, category: "Shopping" }).entry;
  const next = "12/12/2026 UPI/Blinkit/563 142 DR";
  expect(
    parse(next, { ...initial, entries: [learned] }).rows[0].entry.category,
  ).toBe("Shopping");
  expect(parse(next).rows[0].entry.category).toBe("Groceries");
});
test("only business terms go to AI, and late answers cannot replace accepted choices", () => {
  const list = parse(
    "2026-12-05 UPI/Somebody/CAFE/1234567890 120 DR\n2026-12-06 UPI/Sam/8393 500 DR",
  ).rows;
  expect(list.map((x) => x.hint)).toEqual(["cafe", ""]);
  expect(applySuggestions(list, ["cafe"], ["Dining"])[0].status).toBe(
    "Suggested",
  );
  const approved = confirmRow(list[0], list[0].entry);
  expect(applySuggestions([approved], ["cafe"], ["Dining"])[0]).toEqual(
    approved,
  );
  expect(applySuggestions(list, ["cafe"], ["invalid"])).toEqual(list);
});
test("loan ledger only includes settled payments and paid fees", () => {
  const loan =
    "Loan Statement\nTotal Outstanding Amount (₹)* 1,000.00\nInstalment\n01-Nov-2026 Due for Installment 100.00 0.00 0.00 0.00 0.00 0.00 0 100.00\n02-Nov-2026 Amount Received for Bounced 0.00 100.00 10.00 0.00 0.00 0.00 0 10.00\n03-Nov-2026 Payment Received 0.00 100.00 0.00 10.00 0.00 0.00 0 0.00\n- Total - 100.00 200.00 10.00 10.00 0.00 0.00";
  const r = parse(loan);
  expect(r).toMatchObject({ loan: true, outstanding: 1000, reconciled: true });
  expect(r.rows.map((x) => x.entry.amount)).toEqual([100, 10]);
  expect(
    parse(loan.replace("200.00", "210.00")).rows.every(
      (x) => x.status === "Check",
    ),
  ).toBe(true);
});
test("malformed, empty and excessive statements fail safely", () => {
  expect(parse("not a bank statement").rows).toHaveLength(0);
  expect(() => parse("01/12/2026 Uber 100 DR\n".repeat(501))).toThrow(
    "shorter",
  );
});
