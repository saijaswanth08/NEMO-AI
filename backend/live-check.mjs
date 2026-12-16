// Explicit opt-in only. Uses synthetic data and removes its own account.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { report } from "../mobile/src/finance.ts";
if (!process.argv[2])
  throw Error("Pass a synthetic M4A file saying fifty thousand rupees");
const audio = readFileSync(process.argv[2]);
const base = "https://nemo-ai-saijaswanth08.onrender.com";
let token = "";
async function request(
  path,
  data,
  method = data ? "POST" : "GET",
  type = "application/json",
) {
  const response = await fetch(base + path, {
    method,
    signal: AbortSignal.timeout(110000),
    headers: { Authorization: "Bearer " + token, "Content-Type": type },
    body: Buffer.isBuffer(data) ? data : JSON.stringify(data),
  });
  console.log(path, response.status);
  if (!response.ok) throw Error("Failed " + path);
  return response.json();
}
await request("/health");
token = (
  await request("/signup", {
    email: crypto.randomUUID() + "@example.org",
    password: crypto.randomUUID(),
  })
).token;
try {
  const { state, rev } = await request("/me");
  state.entries = (
    await request(
      "/statement",
      readFileSync(new URL("../sample-statement.pdf", import.meta.url)),
      "POST",
      "application/pdf",
    )
  ).rows;
  state.limits.Monthly = 20000;
  const month = state.entries[0].date.slice(0, 7);
  const totals = report(state, month);
  console.log(totals);
  assert.deepEqual(
    [
      state.entries.length,
      totals.received,
      totals.spent,
      totals.recordedNet,
      totals.budgetLeft,
    ],
    [4, 50000, 14150, 35850, 5850],
  );
  const next = await request("/me", { state, rev }, "PUT");
  const question =
    "What is my largest expense category this month? Include its amount in digits.";
  const id = crypto.randomUUID();
  try {
    const reply = await request("/chat", { question, id, month });
    console.log(reply.answer);
    state.threads = [
      {
        id,
        messages: [
          { role: "user", content: question },
          { role: "assistant", content: reply.answer },
        ],
      },
    ];
    await request("/me", { state, rev: next.rev }, "PUT");
    const follow = await request("/chat", {
      id,
      month,
      question:
        "If that expense were 1000 rupees lower, how much monthly budget would remain? Give digits.",
    });
    console.log(follow.answer);
    assert.match(reply.answer.replaceAll(",", ""), /12000/);
    assert.match(follow.answer.replaceAll(",", ""), /6850/);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
  const result = await request("/voice", audio, "POST", "audio/mp4");
  console.log(result.text);
  assert.match(result.text.replaceAll(",", ""), /50000|fifty thousand/i);
} finally {
  await request("/me", undefined, "DELETE");
}
