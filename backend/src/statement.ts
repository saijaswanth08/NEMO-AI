import { randomUUID } from "node:crypto";
import { validDate, type Entry } from "../../mobile/src/finance.ts";
const rules: Record<string, RegExp> = {
  Housing: /rent|mortgage/i,
  Groceries: /grocery|groceries|market/i,
  Transport: /uber|ola\b|petrol|metro/i,
  Bills: /electric|water|broadband/i,
  Shopping: /amazon|flipkart/i,
  Subscriptions: /netflix|spotify/i,
  Healthcare: /hospital|pharma/i,
  Entertainment: /cinema|movie/i,
};
export function extract(text: string) {
  const rows: Entry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line
      .trim()
      .match(
        /^(\d{1,4})[-/](\d{1,2})[-/](\d{2,4})\s+(.+?)\s+(?:(CR|DR|credit|debit)\s+)?([+-]?)₹?([\d,]+(?:\.\d{1,2})?)\s*(CR|DR|credit|debit)?(?:\s+[\d,]+\.\d\d)?$/i,
      );
    if (!m) continue;
    const [, a, b, c, description, pre, sign, num, post] = m;
    const date = (
      a.length === 4 ? [a, b, c] : [c.length === 2 ? "20" + c : c, b, a]
    )
      .map((v) => v.padStart(2, "0"))
      .join("-");
    const amount = Number(num.replaceAll(",", ""));
    if (!validDate(date) || !(amount > 0 && amount <= 1e10)) continue;
    const income =
      /^cr/i.test(post || pre || "") ||
      sign === "+" ||
      (!post &&
        !pre &&
        !sign &&
        /salary|refund|interest credited/i.test(description));
    rows.push({
      id: randomUUID(),
      date,
      amount,
      description: description.slice(0, 150),
      period: "Once",
      kind: income ? "income" : "expense",
      category: income
        ? "Deposit"
        : Object.keys(rules).find((k) => rules[k].test(description)) || "Other",
    });
  }
  return rows;
}
