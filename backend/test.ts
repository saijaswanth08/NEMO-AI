import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { initial, report, validDate } from "../mobile/src/finance.ts";
import { extract } from "./src/statement.ts";
import { checkedAnswer, onboardingField } from "./src/onboarding.ts";
import { groups } from "../mobile/src/finance.ts";
test("onboarding extracts only supported values from the current answer", () => {
  for (const field of [
    "age",
    "occupation",
    "employment",
    "pay",
    "source",
    "frequency",
    "extra",
    "debt",
    "repayment",
    "savings",
    "commitments",
    "challenge",
    "goal",
    ...groups.filter((g) => g !== "Debt repayment"),
  ])
    assert.ok(onboardingField(field), field);
  const text = "I earn 50,000 monthly and pay 12,000 for rent";
  assert.equal(checkedAnswer("Housing", text, "12000", "12,000"), "12000");
  assert.equal(checkedAnswer("pay", text, "50000", "50,000"), "50000");
  assert.equal(checkedAnswer("pay", text, "500", "50,000"), "");
  assert.equal(checkedAnswer("debt", "No debt", "0", "No debt"), "0");
  assert.equal(checkedAnswer("savings", "saved 2 lakh", "2", "2"), "");
  assert.equal(
    checkedAnswer("savings", "saved 2 lakh", "200000", "2 lakh"),
    "200000",
  );
  assert.equal(checkedAnswer("pay", "My salary is 50,000", "50", "50"), "");
  assert.equal(
    checkedAnswer("frequency", "every 2 weeks", "Fortnightly", "every 2 weeks"),
    "Fortnightly",
  );
  assert.equal(
    checkedAnswer("frequency", "sometimes", "Daily", "sometimes"),
    "",
  );
  assert.equal(
    checkedAnswer("age", "I'm 22 and my dad is 50", "22", "22"),
    "22",
  );
  assert.equal(checkedAnswer("age", "I am 22", "42", "22"), "");
  assert.equal(
    checkedAnswer("occupation", "I'm a designer", "designer", "designer"),
    "designer",
  );
  assert.equal(
    checkedAnswer("extra", "tutoring 500", "tutoring 5000", "tutoring 500"),
    "",
  );
});
import { checkedName } from "./src/ai.ts";
test("voice names must occur in the original answer and exclude sentence text", () => {
  assert.equal(
    checkedName(
      "Well, everyone at college calls me Chinni, actually.",
      "Chinni",
    ),
    "Chinni",
  );
  assert.equal(
    checkedName("My friends call me Sai Kumar after class", "Sai Kumar"),
    "Sai Kumar",
  );
  assert.equal(checkedName("My name was Chinni", "My name was Chinni"), "");
  assert.equal(checkedName("Call me Saeed", "Sai"), "");
  assert.equal(checkedName("Sai Kumar", "Kum"), "");
  assert.equal(checkedName("Just call me O’Connor.", "O'Connor"), "O'Connor");
});
process.env.NODE_ENV = "test";
process.env.DB_PATH = ":memory:";
process.env.GROQ_API_KEY = "";
const rows = extract(
  "01/12/2026 Salary 40,000.00 CR\n02/12/2026 Uber 500.00 DR\n31/02/2026 Shop 100.00 DR",
);
test("dates, direction and category", () => {
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].category, "Transport");
  assert.equal(rows[0].amount, 40000);
});
test("recurring pay is only counted in forecast", () => {
  const r = report(
    {
      ...initial,
      limits: { Monthly: 2000 },
      entries: [...rows, { ...rows[0], period: "Annual" }],
    },
    "2026-12",
  );
  assert.equal(r.received, 40000);
  assert.equal(r.spent, 500);
  assert.equal(r.budgetLeft, 1500);
  assert.equal(r.expected, 3333.33);
  assert.equal(r.recordedNet, 39500);
});
test("API lifecycle with isolated database and no upstream key", async (t) => {
  const { default: app, db } = await import("./src/server.ts");
  t.after(() => db.close());
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error();
  const base = "http://127.0.0.1:" + addr.port;
  for (const path of ["/", "/privacy", "/terms"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/html/);
    const html = await response.text();
    assert.equal(
      html.includes('name="google-site-verification"'),
      path === "/",
    );
    assert.match(html, /href="\/privacy"/);
    assert.match(html, /href="\/terms"/);
    assert.match(html, /mailto:/);
    assert.ok(!html.includes("<script"));
    if (path === "/privacy") assert.match(html, /Delete account/);
    if (path === "/terms") assert.match(html, /Terms and Conditions/);
  }
  assert.equal(
    (await fetch(base + "/nemo.png")).headers.get("content-type"),
    "image/png",
  );
  assert.equal((await fetch(base + "/site.css")).status, 200);
  async function request(
    path: string,
    status: number,
    token = "",
    data?: unknown,
    method = data ? "POST" : "GET",
    type = "application/json",
  ) {
    const r = await fetch(base + path, {
      method,
      headers: { Authorization: "Bearer " + token, "Content-Type": type },
      body: Buffer.isBuffer(data) ? new Uint8Array(data) : JSON.stringify(data),
    });
    assert.equal(r.status, status, path);
    return r.json();
  }
  const credentials = { email: "one@example.org", password: "test-only-123" };
  await request("/health", 200);
  for (const file of [
    "Nemo-bank.pdf",
    "Nemo-loan.pdf",
    ...Array.from(
      { length: 20 },
      (_, i) => "loan-" + String(i + 1).padStart(2, "0") + ".pdf",
    ),
  ]) {
    const response = await fetch(base + "/samples/" + file);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/pdf");
    assert.match(response.headers.get("content-disposition")!, /^attachment/);
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      readFileSync("src/" + file),
    );
  }
  await request("/samples/server.ts", 401);
  await request("/me", 401);
  await request("/signup", 400, "", { ...credentials, password: "abc" });
  const { token } = await request("/signup", 200, "", credentials);
  await request("/signup", 409, "", credentials);
  await request("/login", 401, "", { ...credentials, password: "test-wrong" });
  const loan = {
    batch: "loan.123.test",
    original: 1000,
    outstanding: 0,
    emi: 100,
    status: "Closed",
    skipped: 0,
    history: [
      {
        date: "2026-01-01",
        title: "Payment",
        columns: [0, 100, 0, 0, 0, 0, 0],
        note: "Receipt",
      },
    ],
  };
  const state = { ...initial, entries: rows, loans: [loan] };
  await request(
    "/me",
    400,
    token,
    { state: { ...state, entries: [{ ...rows[0], amount: -3 }] }, rev: 0 },
    "PUT",
  );
  await request("/me", 200, token, { state, rev: 0 }, "PUT");
  await request("/me", 409, token, { state, rev: 0 }, "PUT");
  const other = await request("/signup", 200, "", {
    ...credentials,
    email: "other@example.org",
  });
  assert.deepEqual((await request("/me", 200, other.token)).state, initial);
  await request(
    "/statement",
    400,
    token,
    Buffer.from("no"),
    "POST",
    "application/pdf",
  );
  const pdf = readFileSync("../sample-statement.pdf");
  const parsed = await request(
    "/statement",
    200,
    token,
    pdf,
    "POST",
    "application/pdf",
  );
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.rows[0].kind, "income");
  assert.equal(parsed.rows[1].amount, 12000);
  await request("/categories", 400, token, { hints: ["name@upi 423"] });
  await request("/categories", 503, token, { hints: ["bakery cafe"] });
  await request("/chat", 503, token, {
    question: "hi",
    id: "a",
    month: "2026-12",
  });
  await request(
    "/voice",
    400,
    token,
    Buffer.from("invalid"),
    "POST",
    "audio/mp4",
  );
  delete process.env.GOOGLE_WEB_CLIENT_ID;
  const data = { idToken: "test-identifier-not-a-real-id-token" };
  await request("/google", 503, "", data);
  const { OAuth2Client } = await import("google-auth-library");
  const aud = "123456789-test.apps.googleusercontent.com";
  process.env.GOOGLE_WEB_CLIENT_ID = aud;
  let payload = {
    sub: "synthetic-sub",
    email: "new@example.org",
    email_verified: false,
    aud,
  };
  const verifier = t.mock.method(
    OAuth2Client.prototype,
    "verifyIdToken",
    async (input: { audience: string }) => {
      assert.equal(input.audience, aud);
      return { getPayload: () => payload };
    },
  );
  await request("/google", 403, "", data);
  payload.email_verified = true;
  const google = await request("/google", 200, "", data);
  assert.equal((await request("/me", 200, google.token)).email, payload.email);
  assert.equal((await request("/me", 200, google.token)).googleLinked, true);
  await request("/google/link", 403, token, data);
  await request("/me", 200, google.token, undefined, "DELETE");
  payload = { ...payload, sub: "existing", email: credentials.email };
  await request("/google", 409, "", data);
  assert.equal((await request("/me", 200, token)).googleLinked, false);
  await request("/google/link", 200, token, data);
  assert.equal((await request("/me", 200, token)).googleLinked, true);
  const linked = await request("/google", 200, "", data);
  assert.deepEqual((await request("/me", 200, linked.token)).state, state);
  payload.aud = "wrong";
  await request("/google", 403, "", data);
  verifier.mock.restore();
  delete process.env.GOOGLE_WEB_CLIENT_ID;
  // Expo Android represents a bodyless POST as a single NUL byte.
  const androidBody = Buffer.from([0]);
  await request("/logout", 200, linked.token, androidBody);
  await request("/me", 401, linked.token);
  await request("/logout", 401, "", androidBody);
  await request("/me", 200, token);
  await request("/login", 400, "", androidBody);
  await request("/logout", 200, token, undefined, "POST");
  await request("/me", 401, token);
  const fresh = await request("/login", 200, "", credentials);
  assert.deepEqual((await request("/me", 200, fresh.token)).state, state);
  assert.equal((await request("/me", 200, fresh.token)).googleLinked, true);
  await request(
    "/me",
    200,
    fresh.token,
    { state: { ...state, loans: undefined }, rev: 1 },
    "PUT",
  );
  assert.deepEqual((await request("/me", 200, fresh.token)).state.loans, [
    loan,
  ]);
  await request(
    "/me",
    200,
    fresh.token,
    { state: { ...state, loans: [] }, rev: 2 },
    "PUT",
  );
  assert.deepEqual((await request("/me", 200, fresh.token)).state.loans, []);
  await request("/me", 200, fresh.token, undefined, "DELETE");
  await request("/me", 401, fresh.token);
});
