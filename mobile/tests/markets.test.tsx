import { intent, closeCSV, marketAnswer, trusted } from "../src/markets";
import { initial } from "../src/finance";
const now = Date.parse("2026-12-20T04:00:00Z");
const call = (q: string) =>
  marketAnswer(
    intent(q)!,
    { ...initial, limits: { Monthly: 5000 } },
    new AbortController().signal,
    now,
  );
const original = global.fetch;
const mock = jest.fn();
beforeEach(() => {
  mock.mockReset();
  global.fetch = mock;
});
afterEach(() => {
  global.fetch = original;
});
const ok = (x: unknown) => ({
  ok: true,
  text: async () => (typeof x === "string" ? x : JSON.stringify(x)),
});
const fx = { date: "2026-12-18", base: "USD", quote: "INR", rate: 90 };
const gold = {
  updatedAt: "2026-12-18T11:00:00Z",
  price: 3110.34768,
  currency: "USD",
  symbol: "XAU",
};
const eq =
  "SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE,H,L,LAST,CLOSE\nINFY, EQ, 18-Dec-2026,100,91,107,90,95,105";
const nifty =
  "Index Name,Index Date,Open,High,Low,Closing,Points Change\nNifty 50,18-12-2026,234,260,210,240,-10";
const rbi =
  "<item><title>Other report</title><link>https://www.rbi.org.in/news</link><pubDate>Sat, 19 Dec 2026 16:00:00</pubDate></item><item><title><![CDATA[Monetary Policy <b>Minutes</b>]]></title><link>https://www.rbi.org.in/minutes</link><pubDate>Fri, 18 Dec 2026 17:00:00</pubDate></item>";
const article = {
  title: { rendered: "Imports &amp; exports" },
  excerpt: {
    rendered: "Sensex fell 143 points to close at 84,460. Nifty down",
  },
  link: "https://newsonair.gov.in/test/",
  date_gmt: "2026-12-15T10:39:14",
};
test.each([
  "My budget?",
  "HELP",
  "I spent 100 USD",
  "Where did my money go?",
  "I paid my SBI loan",
  "How much is my SBI loan?",
])("preserves ordinary questions %s", (q) => expect(intent(q)).toBeNull());
test.each(["Infosys share price", "NSE:INFY", "infy", "$INFY"])(
  "ticker %s",
  (q) => expect(intent(q)?.symbol).toBe("INFY"),
);
test("NSE prices use closing columns and actual date", () => {
  expect(closeCSV(eq, "2026-12-18", "INFY")).toContain("₹105 (+5.00%");
  expect(closeCSV(eq, "2026-12-17", "INFY")).toBeUndefined();
  expect(
    closeCSV(eq.replace(" EQ", " BE"), "2026-12-18", "INFY"),
  ).toBeUndefined();
  expect(closeCSV(nifty, "2026-12-18")).toContain("-4.00%");
});
test("briefing uses six independent feeds with old reports and delayed prices labelled", async () => {
  mock.mockImplementation(async (url: string) =>
    ok(
      url.includes("gold-api")
        ? gold
        : url.includes("frankfurter")
          ? fx
          : url.includes("nseindia")
            ? nifty
            : url.includes("rbi.org")
              ? rbi
              : [article],
    ),
  );
  const t = await call("Daily briefing");
  expect(mock).toHaveBeenCalledTimes(6);
  expect(t.length).toBeLessThan(3000);
  for (const v of [
    "Delayed · NSE close 2026-12-18",
    "Sensex fell 143 points to close at 84,460",
    "Older report",
    "Imports & exports",
    "RBI",
    "₹9,000 per gram",
    "₹90 per USD",
    "₹5,000",
    "IST",
  ])
    expect(t).toContain(v);
  expect(t.match(/https:\/\//g)).toHaveLength(6);
});
test("policy search filters out unrelated items", async () => {
  mock.mockResolvedValue(ok(rbi));
  const t = await call("RBI monetary policy");
  expect(t).toContain("Monetary Policy Minutes");
  expect(t).not.toContain("Other report");
  expect(t).toContain("17:00 IST");
});
test("holiday fallback, refresh and no personal info in source queries", async () => {
  mock
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValue(ok(eq.replace("18-Dec", "17-Dec")));
  const t = await call("NSE:INFY my private details");
  expect(t).toContain("2026-12-17");
  expect(JSON.stringify(mock.mock.calls)).not.toContain("private");
  expect(mock.mock.calls[0][0]).toContain("18122026.csv");
  await call("NSE:INFY");
  expect(mock).toHaveBeenCalledTimes(3);
});
test("failure never invents FX or loses successful gold quote", async () => {
  mock.mockImplementation(async (u: string) =>
    ok(u.includes("gold-api") ? gold : { ...fx, date: "2020-01-01" }),
  );
  const t = await call("gold");
  expect(t).toContain("per troy oz");
  expect(t).not.toContain("per gram");
  expect(t).toContain("unavailable");
});
test("no spurious numbers or external links", async () => {
  mock.mockResolvedValue(ok([{ ...article, link: "https://evil.example/" }]));
  expect(await call("financial news")).toContain("unavailable");
  mock.mockRejectedValue(Error("offline"));
  expect(await call("USD/INR")).toContain("unavailable");
  for (const url of [
    "javascript:alert(1)",
    "https://www.rbi.org.in@evil.test/",
    "https://newsonair.gov.in.evil.test/",
  ])
    expect(trusted(url)).toBe(false);
});
test("cancel aborts even with partial results", async () => {
  const c = new AbortController();
  mock.mockImplementation(
    (_u, { signal }) =>
      new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(Error())),
      ),
  );
  const p = marketAnswer(intent("Daily briefing")!, initial, c.signal, now);
  c.abort();
  await expect(p).rejects.toThrow("Cancelled");
});
