// Run from mobile with ../backend/node_modules/.bin/tsx scripts/check-statements.ts
import { PDFDocument } from "@napi-rs/canvas";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { reviewStatement } from "../src/review";
import { initial } from "../src/finance";
import { readPages } from "./read-pages.mjs";
type Page = string[];
type Case = [string, Page[] | null, number[], boolean?];
const page = (...lines: string[]) => [lines];
const h = "Date|Description|Debit|Credit|Balance";
const loan = "Loan Statement - Principal and instalment history";
const batch: Case[] = [
  ["bank", null, [-12000, 50000, -12000, -1800, -350, -210, -500]],
  ["loan", null, [-5000, -100], true],
  [
    "signed",
    page("01/12/2026 Rent -12000.00", "02/12/2026 Transfer +5000.00"),
    [-12000, 5000],
  ],
  [
    "split-columns",
    page(
      h,
      "03/12/26|Uber|350.00||19,650.00",
      "04/12/26|NEFT Alex||450.00|20,100.00",
    ),
    [-350, 450],
  ],
  [
    "reversed",
    page(
      "Date|Narration|Credit|Debit|Balance",
      "05/12/26|NEFT John|500.00||800.00",
      "06/12/26|Rent||350.00|450.00",
    ),
    [500, -350],
  ],
  [
    "zeros",
    page(
      h,
      "07-Dec-2026|Netflix|199.00|0.00|400.00",
      "08-Dec-2026|NEFT|0.00|20.00|420.00",
    ),
    [-199, 20],
  ],
  [
    "dashes",
    page(
      "Date|Details|Withdrawal|Deposit|Balance",
      "09-Dec-26|Uber|220.00|-|500.00",
      "10-Dec-26|IMPS|-|1,000.00|1,500.00",
    ),
    [-220, 1000],
  ],
  [
    "indian",
    page(
      "11/12/2026 Salary INR 1,25,000.50 CR",
      "12/12/2026 Rent Rs. 9,800.00 DR",
    ),
    [125000.5, -9800],
  ],
  [
    "dotted-date",
    page("13.12.2026 Uber 14.50 Dr.", "14.12.2026 IMPS 200.00 Cr."),
    [-14.5, 200],
  ],
  [
    "precision",
    page("15/12/2026 Metro 1.5 DR", "16/12/2026 Salary 99 CR"),
    [-1.5, 99],
  ],
  ["multiline", page(h, "17/12/2026|UPI/", "|Zomato|250.00||900.00"), [-250]],
  [
    "value-date",
    page("18/12/2026 19/12/2026 UPI/DR/Uber/12345678 300.00 1,200.00"),
    [-300],
  ],
  [
    "opening-closing",
    page(
      "19/12/2026 Opening Balance 10000.00",
      "19/12/2026 Uber 100.00 DR 9900.00",
      "19/12/2026 Closing Balance 9900.00",
    ),
    [-100],
  ],
  [
    "multipage",
    [
      [h, "20/12/2026|Rent|100.00||900.00"],
      ["21/12/2026|IMPS||600.00|1,500.00"],
    ],
    [-100, 600],
  ],
  [
    "long-month",
    page(
      "22 December 2026 Salary 1000 CR",
      "23 December 2026 UPI/DR/Cafe 201.50",
    ),
    [1000, -201.5],
  ],
  [
    "serial",
    page("1 24-12-2026 Uber 90 DR", "2. 25-12-2026 IMPS 400 CR"),
    [-90, 400],
  ],
  [
    "time",
    page(
      "26/12/2026 12:04:25 NEFT 375.00 CREDIT",
      "27/12/2026 09:30 UPI/Blinkit 499.00 DEBIT",
    ),
    [375, -499],
  ],
  [
    "loan-fees",
    page(
      loan,
      "28-Dec-26 Payment Received 0.00 240.00 0.00 0.00 0.00 5.00 0 0.00",
      "- Total - 0.00 240.00 0.00 0.00 0.00 5.00",
    ),
    [-240, -5],
    true,
  ],
  [
    "loan-reversal",
    page(
      loan,
      "29-Dec-26 Amount Received for Bounced 0.00 300.00 0.00 0.00 0.00 0.00 1 0.00",
      "30-Dec-26 Amount Received for Cleared 0.00 250.00 0.00 0.00 0.00 0.00 0 0.00",
    ),
    [-250],
    true,
  ],
  [
    "large",
    Array.from({ length: 10 }, () => [
      h,
      ...Array.from(
        { length: 40 },
        (_, i) => "31/12/2026|Metro " + (i + 1) + "|25.00||1,000.00",
      ),
    ]),
    Array(400).fill(-25),
  ],
  ["blank", page("No transactions"), []],
  [
    "no-balance",
    page(
      "Date|Description|Debit|Credit",
      "15/12/26|NEFT||250.00",
      "16/12/26|Uber|50.00",
    ),
    [250, -50],
  ],
  [
    "balance-suffix",
    page(
      "Date|Description|Amount||Balance",
      "15/12/26|Uber|-250.00||15,000.00 CR",
      "16/12/26|NEFT|+450.00||15,450.00 CR",
    ),
    [-250, 450],
  ],
  [
    "balance-empty-payment",
    page(
      "Date|Description|Amount||Balance",
      "02/12/26|Balance check|||400.00 CR",
    ),
    [],
  ],
  [
    "right-aligned",
    page(
      h,
      "15/12/26|NEFT||2,500.00|12,000.00",
      "16/12/26|Uber|10.99||11,989.01",
    ),
    [2500, -10.99],
  ],
  ["bad-date", page("31/02/2026 Salary 400 CR"), []],
  ["balance-only", page(h, "01/12/2026|Carry forward|||1,234.00"), []],
  ["conflicting", page(h, "01/12/2026|Transfer|120.00|80.00|800.00"), []],
];
const summaries = new Map<string, Record<string, unknown>>();
for (let i = 0; i < 20; i++) {
  const name = "loan-case-" + i;
  const emi = 800 + i * 25,
    fee = i % 3 === 0 ? 50 : 0,
    penalty = i % 4 === 0 ? 2.25 : 0;
  const advance = i % 2 === 0 ? emi : 0,
    closed = i % 5 < 2;
  const balance = closed ? 0 : 3 * emi,
    principal = emi + advance;
  const status = closed ? "Closed" : "Active";
  const fmt = (n: number) => n.toFixed(2);
  const header = [
    loan,
    "Loan Amount " + fmt(principal + balance),
    "Loan Status " + status,
    ...(closed ? ["Date of closure 03-Nov-2026"] : []),
    (i % 2 ? "Monthly EMI " : "Instalment Amount ") + fmt(emi),
    "Principal Component " + fmt(principal) + " " + fmt(principal) + " 0.00",
    "Total Loan Amount Repaid " + fmt(principal),
    "Interest Component 0.00 0.00 0.00",
    "Outstanding balance " + fmt(balance),
  ];
  const ledger = [
    "01-Nov-2026 Instalment due " +
      fmt(principal) +
      " 0.00 0.00 0.00 0.00 0.00 0 " +
      fmt(principal + balance),
    ...(fee
      ? [
          "02-Nov-2026 Bounced 0.00 0.00 50.00 0.00 0.00 0.00 1 " +
            fmt(principal + balance),
        ]
      : []),
    (i % 2 ? "03/11/2026 Payment Received " : "2026-11-03 Amount Received ") +
      "0.00 " +
      fmt(emi) +
      " 0.00 " +
      fmt(fee) +
      " " +
      fmt(penalty) +
      " " +
      fmt(penalty) +
      " 2 " +
      fmt(balance + advance),
    ...(advance
      ? [
          "03-Nov-2026 Adjustment of Adv EMI 0.00 " +
            fmt(advance) +
            " 0.00 0.00 0.00 0.00 0 " +
            fmt(balance),
        ]
      : []),
    "- Total - " +
      [principal, principal, fee, fee, penalty, penalty].map(fmt).join(" "),
  ];
  batch.push([
    name,
    i % 3 ? [header, ledger] : [[...header, ...ledger]],
    [-emi, ...(fee ? [-fee] : []), ...(penalty ? [-penalty] : [])],
    true,
  ]);
  summaries.set(name, {
    original: principal + balance,
    principal,
    reported: principal,
    emi,
    status,
    outstanding: balance,
    interest: 0,
    closed: closed ? "03-Nov-2026" : undefined,
    history: ledger.length - 1,
  });
}
function generate(name: string, pages: Page[]) {
  const doc = new PDFDocument();
  for (const lines of pages) {
    const ctx = doc.beginPage(660, 850);
    ctx.fillStyle = "#12423d";
    ctx.font = "bold 16px Arial";
    ctx.fillText("NEMO.AI   /   SYNTHETIC   /   " + name, 26, 32);
    ctx.fillStyle = "#192832";
    ctx.font = "11px Arial";
    lines.forEach((row, y) =>
      row.split("|").forEach((cell, i) => {
        const right = name === "right-aligned" && i >= 2;
        ctx.textAlign = right ? "right" : "left";
        if (cell)
          ctx.fillText(
            cell,
            [26, 130, 316, 430, 540][i] + (right ? 80 : 0),
            65 + y * 18,
          );
      }),
    );
    doc.endPage();
  }
  return doc.close();
}
async function main() {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const folder = ".expo/statement-tests";
  mkdirSync(folder, { recursive: true });
  let passed = 0;
  const cases = [];
  for (const [name, pages, expected, isLoan = false] of batch) {
    const pdf = pages
      ? generate(name, pages)
      : readFileSync("../backend/src/Nemo-" + name + ".pdf");
    writeFileSync(folder + "/" + name + ".pdf", pdf);
    const text: string[] = [];
    const started = performance.now();
    await readPages(lib, new Uint8Array(pdf), ({ text: t }: { text: string }) =>
      text.push(t),
    );
    let i = 0;
    const result = reviewStatement(text.join("\n"), initial, () => String(++i));
    const amounts = result.rows.map(
      ({ entry: e }) => e.amount * (e.kind === "income" ? 1 : -1),
    );
    try {
      assert.deepEqual(amounts, expected);
      assert.equal(result.loan, isLoan);
      if (summaries.has(name)) {
        assert.equal(result.reconciled, true);
        const s = result.summary!;
        for (const [field, value] of Object.entries(summaries.get(name)!))
          assert.equal(
            field === "history" ? s.history.length : s[field as keyof typeof s],
            value,
            field,
          );
        const again = reviewStatement(
          text.join("\n"),
          { ...initial, entries: result.rows.map((r) => r.entry) },
          () => String(++i),
        );
        assert.equal(again.rows.length, 0);
        assert.equal(again.summary?.skipped, expected.length);
      }
      if (expected.length) assert.equal(result.unread, 0);
      cases.push({ name, text: text.join("\n"), expected, isLoan });
      if (name === "split-columns" || name === "reversed")
        assert(result.rows.every((r) => r.status === "Automatic"));
      console.log(
        "PASS",
        name,
        amounts.length,
        Math.round(performance.now() - started) + "ms",
      );
      passed++;
    } catch (error) {
      console.log(String(error));
      console.log("FAIL", name, amounts.slice(0, 4), text[0].slice(0, 145));
      process.exitCode = 1;
    }
  }
  console.log(passed, "of", batch.length);
  if (passed === batch.length)
    writeFileSync(folder + "/review.json", JSON.stringify(cases));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
