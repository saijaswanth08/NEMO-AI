import "dotenv/config";
import express from "express";
import { fileURLToPath } from "node:url";
import { openDatabase } from "./db.ts";
import { randomBytes, scrypt, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import { PDFParse } from "pdf-parse";
import {
  initial,
  validDate,
  groups,
  merchantTerms,
} from "../../mobile/src/finance.ts";
import { chat, listen, Failure, categorize } from "./ai.ts";
import { extract } from "./statement.ts";
import { googleClientId, verifyGoogle } from "./google.ts";
import { publicPages } from "./pages.ts";
export const db = await openDatabase();
const app = express();
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet(), rateLimit({ windowMs: 60000, limit: 150 }));
// Logout only needs the authenticated session. Expo Android sends a NUL
// byte for empty POSTs in older APKs, so only parse JSON on routes using it.
app.post(
  ["/signup", "/login", "/google", "/google/link", "/categories", "/chat"],
  express.json({ limit: "2mb" }),
);
app.put("/me", express.json({ limit: "2mb" }));
app.use(publicPages);
// Only explicitly named synthetic fixtures are public. Never serve user uploads.
const loans = Array.from(
  { length: 20 },
  (_, i) => "loan-" + String(i + 1).padStart(2, "0") + ".pdf",
);
for (const file of ["Nemo-bank.pdf", "Nemo-loan.pdf", ...loans, "loans.zip"]) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  app.get("/samples/" + file, (_, res) => {
    res.download(path, file);
  });
}
app.get("/samples/loans", (_, res) => {
  res
    .type("html")
    .send(
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nemo loan samples</title><body><h1>Nemo loan samples</h1><p>Fictional data for testing. Use a test account.</p><p><a href="/samples/loans.zip">Download all 20 PDFs (ZIP)</a></p>${loans.map((file) => '<p><a href="/samples/' + file + '">' + file + "</a></p>").join("")}</body></html>`,
    );
});
app.get("/health", async (_, r) => {
  await db.get("SELECT 1");
  r.json({ ok: true, loanRecords: true });
});
app.get("/google/config", (_, r) => {
  r.json({ clientId: googleClientId() || null });
});
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const auth = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
});
app.post(
  ["/signup", "/login"],
  rateLimit({ windowMs: 60000, limit: 12 }),
  async (req, res) => {
    const { email, password } = auth.parse(req.body);
    const row = await db.get(
      "SELECT salt,hash FROM nemo_private.users WHERE email=$1",
      email,
    );
    const salt = String(row?.salt || randomBytes(16).toString("hex"));
    const hash = (await promisify(scrypt)(password, salt, 64)) as Buffer;
    if (req.path === "/signup") {
      if (
        !(await db.run(
          "INSERT INTO nemo_private.users(email,salt,hash,state) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
          email,
          salt,
          hash,
          JSON.stringify(initial),
        ))
      )
        throw new Failure(409, "Unable to register. Try signing in.");
    } else if (!row || !timingSafeEqual(hash, row.hash as Uint8Array))
      throw new Failure(401, "Check your email and password.");
    res.json(await createSession(email));
  },
);
async function createSession(email: string) {
  const token = randomBytes(32).toString("hex");
  await db.run(
    "DELETE FROM nemo_private.sessions WHERE expires<=$1",
    Date.now(),
  );
  await db.run(
    "INSERT INTO nemo_private.sessions VALUES($1,$2,$3)",
    digest(token),
    email,
    Date.now() + 30 * 86400000,
  );
  return { token };
}
const googleLimit = rateLimit({ windowMs: 60000, limit: 12 });
const googleInput = z
  .object({ idToken: z.string().min(20).max(8192) })
  .strict();
app.post("/google", googleLimit, async (req, res) => {
  const { sub, email } = await verifyGoogle(
    googleInput.parse(req.body).idToken,
  );
  // A matching email alone never grants access to an existing workspace.
  const existing = await db.get(
    "SELECT email FROM nemo_private.users WHERE google_sub=$1",
    sub,
  );
  if (existing) {
    res.json(await createSession(String(existing.email)));
    return;
  }
  const created = await db.run(
    "INSERT INTO nemo_private.users(email,salt,hash,state,google_sub) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
    email,
    randomBytes(16).toString("hex"),
    randomBytes(64),
    JSON.stringify(initial),
    sub,
  );
  if (!created)
    throw new Failure(
      409,
      "Sign in with your Nemo password first. Then choose Connect Google in Settings.",
    );
  res.json(await createSession(email));
});
app.use(async (req, res, next) => {
  const id = digest(req.headers.authorization?.replace(/^Bearer /, "") || "");
  const user = await db.get(
    "SELECT email,state,rev,google_sub IS NOT NULL AS linked FROM nemo_private.sessions JOIN nemo_private.users USING(email) WHERE id=$1 AND expires>$2",
    id,
    Date.now(),
  );
  if (!user) throw new Failure(401, "Session expired. Sign in again.");
  res.locals = {
    id,
    email: user.email,
    googleLinked: Boolean(user.linked),
    state: JSON.parse(String(user.state)),
    rev: user.rev,
  };
  next();
});
app.get("/me", (_, res) => {
  const { email, state, rev, googleLinked } = res.locals;
  res.json({ email, state, rev, googleLinked });
});
app.post("/google/link", googleLimit, async (req, res) => {
  const { email, sub } = await verifyGoogle(
    googleInput.parse(req.body).idToken,
  );
  if (email !== res.locals.email)
    throw new Failure(403, "Choose the Google account with your Nemo email.");
  const existing = await db.get(
    "SELECT email FROM nemo_private.users WHERE google_sub=$1",
    sub,
  );
  if (existing?.email === email) {
    res.json({ ok: true });
    return;
  }
  if (
    existing ||
    !(await db.run(
      "UPDATE nemo_private.users SET google_sub=$1 WHERE email=$2 AND google_sub IS NULL",
      sub,
      email,
    ))
  )
    throw new Failure(409, "A different Google account is already linked.");
  res.json({ ok: true });
});
app.delete("/me", async (_, res) => {
  await db.run(
    "DELETE FROM nemo_private.users WHERE email=$1",
    res.locals.email,
  );
  res.json({ ok: true });
});
app.post("/logout", async (_, res) => {
  await db.run("DELETE FROM nemo_private.sessions WHERE id=$1", res.locals.id);
  res.json({ ok: true });
});
const short = z.string().trim().min(1).max(150);
const amount = z.number().positive().max(1e10);
const entry = z
  .object({
    id: short,
    learned: z.boolean().optional(),
    date: z.string().refine(validDate),
    description: short,
    category: short,
    period: z.enum(["Once", "Monthly", "Annual", "Weekly", "Fortnightly"]),
    kind: z.enum(["income", "expense"]),
    amount,
  })
  .refine(
    (x) =>
      x.kind === "income" ||
      (groups.includes(x.category) && x.period === "Once"),
  );
const mapKey = z.string().regex(/^[A-Za-z ]{1,32}$/);
const figure = z.number().finite().optional();
const loanRecord = z.object({
  batch: z
    .string()
    .regex(/^loan\.\d+\.[\w-]+$/)
    .max(120),
  original: figure,
  reported: figure,
  principal: figure,
  difference: figure,
  emi: figure,
  first: figure,
  outstanding: figure,
  upfront: figure,
  interest: figure,
  other: figure,
  processing: figure,
  margin: figure,
  status: z.string().max(40).optional(),
  closed: z.string().max(40).optional(),
  skipped: z.number().int().nonnegative(),
  history: z
    .array(
      z.object({
        date: z.string().refine(validDate),
        title: z.string().max(90),
        columns: z.array(z.number().finite()).max(50),
        days: figure,
        note: z.string().max(50),
      }),
    )
    .max(5000),
});
const state = z.object({
  loans: z.array(loanRecord).max(500).optional(),
  ready: z.boolean(),
  step: z.number().int().min(0).max(40),
  profile: z.record(mapKey, z.string().max(200)),
  prefs: z.record(mapKey, z.boolean()),
  limits: z.record(mapKey, amount),
  entries: z.array(entry).max(4000),
  goals: z
    .array(
      z.object({
        id: short,
        name: short,
        target: amount,
        saved: z.number().min(0).max(1e10),
      }),
    )
    .max(100),
  threads: z
    .array(
      z.object({
        id: short,
        messages: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string().min(1).max(3000),
            }),
          )
          .max(300),
      }),
    )
    .max(100),
});
app.put("/me", async (req, res) => {
  const input = z.object({ rev: z.number().int(), state }).parse(req.body);
  // A client predating statement storage may omit the field during another edit.
  if (input.state.loans === undefined && res.locals.state.loans)
    input.state.loans = res.locals.state.loans;
  if (
    !(await db.run(
      "UPDATE nemo_private.users SET state=$1,rev=rev+1 WHERE email=$2 AND rev=$3",
      JSON.stringify(input.state),
      res.locals.email,
      input.rev,
    ))
  )
    throw new Failure(
      409,
      "Changes on another device. Reopen the app before editing.",
    );
  res.json({ rev: input.rev + 1, loanRecords: true });
});
app.use(
  rateLimit({
    windowMs: 60000,
    limit: 16,
    keyGenerator: (_, res) => res.locals.email,
  }),
);
app.post("/categories", async (req, res) => {
  const hint = z
    .string()
    .min(2)
    .max(64)
    .refine((s) => s.split(" ").every((t) => merchantTerms.includes(t)));
  const { hints } = z
    .object({ hints: z.array(hint).min(1).max(40) })
    .strict()
    .parse(req.body);
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  res.json(await categorize(hints, controller.signal));
});
app.post(
  "/statement",
  express.raw({ type: "application/pdf", limit: "6mb" }),
  async (req, res) => {
    if (
      !Buffer.isBuffer(req.body) ||
      req.body.toString("ascii", 0, 5) !== "%PDF-"
    )
      throw new Failure(400, "Select a PDF statement.");
    const pdf = new PDFParse({ data: req.body });
    try {
      const info = await pdf.getInfo();
      if (info.total > 30) throw new Error();
      const rows = extract((await pdf.getText()).text);
      if (!rows.length || rows.length > 500) throw new Error();
      res.json({ rows });
    } catch {
      throw new Failure(
        422,
        "Use an unlocked text PDF with dated transactions, up to 30 pages and 500 rows. You can also enter amounts manually.",
      );
    } finally {
      await pdf.destroy().catch(() => {});
    }
  },
);
app.post(
  ["/voice", "/chat"],
  express.raw({ type: "audio/mp4", limit: "5mb" }),
  async (req, res) => {
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    if (req.path === "/voice") {
      if (
        !Buffer.isBuffer(req.body) ||
        req.body.toString("ascii", 4, 8) !== "ftyp"
      )
        throw new Failure(400, "Record a fresh audio answer.");
      res.json(
        await listen(
          req.body,
          controller.signal,
          typeof req.query.field === "string" ? req.query.field : "",
        ),
      );
      return;
    }
    const { question, id, month } = z
      .object({
        question: z.string().trim().min(1).max(1000),
        id: short,
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      })
      .parse(req.body);
    res.json(
      await chat(res.locals.state, question, id, month, controller.signal),
    );
  },
);
const handle: express.ErrorRequestHandler = (e, req, res, next) => {
  if (res.headersSent) return next(e);
  if (e instanceof Failure) {
    res.status(e.status).json({ error: e.message });
    return;
  }
  const status =
    e instanceof z.ZodError || e.status === 400
      ? 400
      : e.status === 413
        ? 413
        : 500;
  res.status(status).json({
    error:
      status === 400
        ? "Check your values and try again."
        : status === 413
          ? "File or workspace too large."
          : "Request failed. Please retry.",
  });
};
app.use(handle);
export default app;
if (process.env.NODE_ENV !== "test")
  app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
