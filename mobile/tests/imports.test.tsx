import { initial, report, type Entry } from "../src/finance";
import { imports } from "../src/imports";
const base: Entry = {
  id: "old",
  category: "Debt repayment",
  description: "Loan payment",
  kind: "expense",
  period: "Once",
  date: "2020-11-01",
  amount: 100,
};
test("older app payments remain visible without inventing balances or counting forecasts", () => {
  const entries = [
    base,
    {
      ...base,
      id: "fee",
      category: "Financial charges",
      description: "Penalty paid",
      amount: 5,
    },
    { ...base, id: "pay", kind: "income" as const, period: "Monthly" },
  ];
  expect(imports(entries)).toMatchObject({
    all: true,
    cards: [{ batch: "legacy", spent: 105, count: 2 }],
  });
  expect(report({ ...initial, entries }, "").spent).toBe(105);
});
test("latest bank and loan summaries follow saved edits and exclude deleted payments", () => {
  const bank = {
    ...base,
    id: "bank.300.uuid.b",
    kind: "income" as const,
    amount: 300,
  };
  const loan = { ...base, id: "loan.200.uuid.l" };
  const old = { ...base, id: "bank.100.uuid.c" };
  expect(imports([old, bank, loan])).toMatchObject({
    latest: "bank.300.uuid",
    cards: [{ received: 300, spent: 0 }, { spent: 100 }],
  });
  expect(imports([{ ...loan, amount: 200 }, old])).toMatchObject({
    latest: "loan.200.uuid",
    cards: [{ spent: 200 }, { spent: 100 }],
  });
  expect(imports([]).cards).toHaveLength(0);
});
