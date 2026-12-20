import { report, validDate, type State } from "./finance";

const air = "https://www.newsonair.gov.in/wp-json/wp/v2/posts?";
const feeds = {
  news: air + "categories=39&per_page=5&_fields=title,date_gmt,link,excerpt",
  sensex: air + "search=Sensex&per_page=5&_fields=title,date_gmt,link,excerpt",
  rbi: "https://www.rbi.org.in/pressreleases_rss.xml",
  gold: "https://api.gold-api.com/price/XAU",
  fx: "https://api.frankfurter.dev/v2/rate/USD/INR",
};
const hosts = [
  "www.rbi.org.in",
  "rbi.org.in",
  "www.newsonair.gov.in",
  "newsonair.gov.in",
  "nsearchives.nseindia.com",
  "api.gold-api.com",
  "api.frankfurter.dev",
  "www.bseindia.com",
  "www.nseindia.com",
];
export function trusted(url: string) {
  const match = /^https:\/\/([a-z0-9.-]+)\/[^\s\\]*$/i.exec(url);
  return !!match && hosts.includes(match[1]);
}
const dayMs = 86400000;
const ist = (at: number) => new Date(at + 19800000).toISOString();
const stamp = (at: number) => ist(at).slice(0, 16).replace("T", " ") + " IST";
const format = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
function valid(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n > 0;
}
function clean(t: string) {
  return t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, v) =>
      +v < 65536 ? String.fromCharCode(+v) : " ",
    )
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&(?:nbsp|hellip);/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const aliases: Record<string, string> = {
  reliance: "RELIANCE",
  infosys: "INFY",
  tcs: "TCS",
  "tata consultancy services": "TCS",
  "hdfc bank": "HDFCBANK",
  "icici bank": "ICICIBANK",
  sbi: "SBIN",
  "state bank of india": "SBIN",
  itc: "ITC",
  wipro: "WIPRO",
  zomato: "ETERNAL",
  airtel: "BHARTIARTL",
  "tata steel": "TATASTEEL",
  "asian paints": "ASIANPAINT",
  "axis bank": "AXISBANK",
  "bajaj finance": "BAJFINANCE",
};
export function intent(question: string) {
  const q = question.trim(),
    lower = q.toLowerCase();
  if (
    /^(?:i (?:spent|paid|earned|bought)|(?:record|log|add|update my|set my)\b)/i.test(
      q,
    )
  )
    return null;
  const brief =
    /\b(?:briefing|financial brief|daily brief|money updates?|finance updates?)\b/i.test(
      q,
    );
  const news =
    brief ||
    /\b(?:news|headlines|business updates?|economic updates?)\b/i.test(q);
  const rbi =
    brief ||
    /\b(?:rbi|reserve bank|repo rate|monetary policy|central bank|interest rate updates?)\b/i.test(
      q,
    );
  const gold = brief || /\b(?:gold|xau|24k|22k)\b/i.test(q);
  const fx =
    brief ||
    /\b(?:usd|usdinr|inrUSD|dollars?|forex|currency|exchange rates?|rupee rate|inr to)\b/i.test(
      q,
    );
  const general =
    brief ||
    /\b(?:stock markets?|share markets?|markets? today|market updates?|markets? overview|markets? wrap|indian markets?|markets? doing|stock updates?|stocks today|market news|markets? now|markets? this week)\b/i.test(
      q,
    ) ||
    /^markets?\??$/i.test(q);
  const nifty = general || /\bnifty/i.test(q),
    sensex = general || /\bsensex\b/i.test(q);
  const stock = /\b(?:stocks?|shares?|ticker|nse|bse|quote|equities)\b/i.test(
    q,
  );
  const alias = Object.keys(aliases).find((a) =>
    new RegExp("\\b" + a + "\\b", "i").test(lower),
  );
  const explicit = q.match(
    /(?:\bNSE\s*:|\$|\bticker\s+)\s*([a-z][a-z0-9&-]{0,19})\b/i,
  )?.[1];
  const words = lower
    .replace(/[^a-z0-9&-]+/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w &&
        !/^(?:what|s|tell|me|a|an|is|are|the|how|did|do|does|doing|perform|performed|performing|and|stock|stocks|share|shares|price|in|of|on|nse|bse|for|today|yesterday|now|current|live|latest|close|closing|market|update|updates|quote|show|please|value|rate|trading|my|news|buy|sell|should|i|at|give|check|get|about|india|ticker)$/.test(
          w,
        ),
    );
  const familiar =
    /^(?:infy|sbin|icicibank|hdfcbank|bhartiartl|eternal|tatasteel|axisbank|asianpaint|bajfinance)$/i.test(
      words[0],
    );
  const symbol =
    explicit?.toUpperCase() ||
    (alias &&
    (stock ||
      news ||
      words.length === 1 ||
      /\b(price|today|trading|performance|buy|sell)\b/i.test(q))
      ? aliases[alias]
      : undefined) ||
    (!nifty &&
    !sensex &&
    !fx &&
    !gold &&
    !rbi &&
    words.length === 1 &&
    (stock || familiar || /\bprice\b/i.test(q)) &&
    /^[a-z][a-z0-9&-]{0,19}$/i.test(words[0])
      ? words[0].toUpperCase()
      : undefined);
  const active =
    news || rbi || gold || fx || nifty || sensex || stock || !!symbol;
  return active
    ? {
        brief,
        news,
        rbi,
        gold,
        fx,
        nifty,
        sensex,
        symbol,
        policy: /monetary|repo|interest rate/i.test(q),
      }
    : null;
}
type Request = NonNullable<ReturnType<typeof intent>>;
type Source = { text: string; url: string };
function dated(at: number, now: number) {
  return Number.isFinite(at) && at <= now + 60000 && now - at < 30 * dayMs;
}
function headlines(
  data: string,
  now: number,
  kind: "rbi" | "news" | "sensex",
  policy: boolean,
) {
  const items: { title: string; url: string; at: number }[] = [];
  if (kind === "rbi") {
    for (const item of data.split("<item>").slice(1)) {
      const tag = (name: string) =>
        clean(
          item.split("<" + name + ">")[1]?.split("</" + name + ">")[0] || "",
        );
      const title = tag("title"),
        url = tag("link").replace(/^http:/, "https:");
      const d = tag("pubDate").match(
        /(\d{1,2}) ([a-z]{3}) (\d{4}) (\d\d:\d\d:\d\d)/i,
      );
      if (
        !d ||
        !/^https:\/\/(www\.)?rbi\.org\.in\//.test(url) ||
        (policy &&
          !/monetary policy|repo rate|policy rate|MPC\b|interest rate/i.test(
            title,
          ))
      )
        continue;
      const month =
        "jan feb mar apr may jun jul aug sep oct nov dec"
          .split(" ")
          .indexOf(d[2].toLowerCase()) + 1;
      items.push({
        title,
        url,
        at: Date.parse(
          d[3] +
            "-" +
            String(month).padStart(2, "0") +
            "-" +
            d[1].padStart(2, "0") +
            "T" +
            d[4] +
            "+05:30",
        ),
      });
    }
  } else {
    for (const p of JSON.parse(data)) {
      if (
        !/^https:\/\/(www\.)?newsonair\.gov\.in\//.test(p.link) ||
        typeof p.title?.rendered !== "string"
      )
        continue;
      let title = clean(p.title.rendered);
      if (kind === "sensex") {
        const line = clean(p.excerpt?.rendered || "").match(
          /\b(?:BSE )?Sensex\b[^.!?\n]{1,115}\b(?:close[ds]?|settle[ds]?|end[eds]*) at [\d,]+(?:\.\d+)?/i,
        )?.[0];
        if (!line && !/sensex/i.test(title)) continue;
        title = line || title;
      }
      items.push({ title, url: p.link, at: Date.parse(p.date_gmt + "Z") });
    }
  }
  return items
    .filter(
      (p) =>
        p.title && trusted(p.url) && p.url.length < 310 && dated(p.at, now),
    )
    .sort((a, b) => b.at - a.at);
}
const nse = "https://nsearchives.nseindia.com/";
export function closeCSV(csv: string, date: string, symbol?: string) {
  const [year, m, d] = date.split("-");
  const sourceDay =
    d +
    "-" +
    (symbol
      ? "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[+m - 1]
      : m) +
    "-" +
    year;
  if (!csv.startsWith(symbol ? "SYMBOL," : "Index Name,")) return;
  for (const line of csv.split("\n")) {
    const c = line.split(",").map((x) => x.trim());
    if (
      symbol
        ? c[0] !== symbol || c[1] !== "EQ" || c[2] !== sourceDay
        : c[0] !== "Nifty 50" || c[1] !== sourceDay
    )
      continue;
    const price = Number(c[symbol ? 8 : 5]),
      prev = symbol ? Number(c[3]) : price - Number(c[6]);
    if (!valid(price) || !valid(prev) || (!symbol && !c[6])) return;
    const pct = (price / prev - 1) * 100;
    return (
      (symbol || "Nifty 50") +
      " · " +
      (symbol ? "₹" : "") +
      format(price) +
      " (" +
      (pct > 0 ? "+" : "") +
      pct.toFixed(2) +
      "% vs previous close)\nDelayed · NSE close " +
      date
    );
  }
}

async function read(url: string, signal: AbortSignal) {
  if (!trusted(url)) throw Error();
  const res = await fetch(url, {
    signal,
    headers: { "Cache-Control": "no-cache" },
  });
  if (!res.ok || (res.url && !trusted(res.url))) throw Error();
  const body = await res.text();
  if (body.length > 1500000) throw Error();
  return body;
}
async function closing(
  now: number,
  signal: AbortSignal,
  symbol?: string,
): Promise<Source> {
  const time = ist(now);
  for (let i = time.slice(11, 16) < "15:30" ? 1 : 0; i < 8; i++) {
    if (signal.aborted) break;
    const date = ist(now - i * dayMs).slice(0, 10);
    if ([0, 6].includes(new Date(date + "T00:00:00Z").getUTCDay())) continue;
    const key = date.split("-").reverse().join("");
    const url =
      nse +
      (symbol
        ? "products/content/sec_bhavdata_full_"
        : "content/indices/ind_close_all_") +
      key +
      ".csv";
    const body = await read(url, signal).catch(() => "");
    if (!body.startsWith(symbol ? "SYMBOL," : "Index Name,")) continue;
    const text = closeCSV(body, date, symbol);
    if (text) return { text, url };
    break;
  }
  return {
    text:
      (symbol || "Nifty 50") +
      " · No verified NSE close. " +
      (symbol ? "Check the NSE EQ ticker, e.g. NSE:INFY." : ""),
    url: "https://www.nseindia.com/all-reports",
  };
}
export async function marketAnswer(
  req: Request,
  state: State,
  signal: AbortSignal,
  now = Date.now(),
) {
  const ctrl = new AbortController(),
    abort = () => ctrl.abort();
  if (signal.aborted) throw Error("Cancelled.");
  signal.addEventListener("abort", abort);
  const timer = setTimeout(abort, 14000);
  const jobs: Promise<Source[]>[] = [];
  const add = (name: string, url: string, work: () => Promise<Source[]>) =>
    jobs.push(
      work().catch(() => [
        { text: name + " · Update unavailable. Try again.", url },
      ]),
    );
  try {
    if (req.nifty)
      add("Nifty", "https://www.nseindia.com/all-reports", async () => [
        await closing(now, ctrl.signal),
      ]);
    if (req.symbol)
      add("Stock", "https://www.nseindia.com/all-reports", async () => [
        await closing(now, ctrl.signal, req.symbol),
      ]);
    for (const kind of ["sensex", "news", "rbi"] as const) {
      if (!req[kind]) continue;
      const name =
        kind === "sensex"
          ? "Sensex · Akashvani"
          : kind === "news"
            ? "Business · Akashvani"
            : "RBI";
      add(
        name,
        kind === "sensex"
          ? "https://www.bseindia.com/"
          : kind === "news"
            ? "https://newsonair.gov.in/category/business/"
            : "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx",
        async () => {
          const list = headlines(
            await read(feeds[kind], ctrl.signal),
            now,
            kind,
            req.policy,
          );
          if (!list.length) throw Error();
          return list
            .slice(0, req.brief || kind === "sensex" ? 1 : 3)
            .map((p) => ({
              text:
                name +
                " · " +
                (kind === "sensex" ? "Delayed report" : "Published") +
                "\n" +
                p.title.slice(0, 175) +
                "\n" +
                stamp(p.at) +
                (now - p.at > 2 * dayMs ? " · Older report" : ""),
              url: p.url,
            }));
        },
      );
    }
    const fx =
      req.fx || req.gold
        ? read(feeds.fx, ctrl.signal)
            .then((t) => {
              const v = JSON.parse(t);
              if (
                !valid(v.rate) ||
                v.base !== "USD" ||
                v.quote !== "INR" ||
                !validDate(v.date) ||
                v.date > ist(now).slice(0, 10) ||
                now - Date.parse(v.date) > 7 * dayMs
              )
                throw Error();
              return { rate: Number(v.rate), date: String(v.date) };
            })
            .catch(() => null)
        : null;
    if (req.gold)
      add("Gold", feeds.gold, async () => {
        const v = JSON.parse(await read(feeds.gold, ctrl.signal)),
          at = Date.parse(v.updatedAt);
        if (
          !valid(v.price) ||
          v.currency !== "USD" ||
          v.symbol !== "XAU" ||
          !dated(at, now) ||
          now - at > 4 * dayMs
        )
          throw Error();
        const f = await fx;
        return [
          {
            text:
              "Gold API · " +
              (now - at <= 60000 &&
              at <= now &&
              ![0, 6].includes(new Date(now).getUTCDay())
                ? "Recent spot quote"
                : "Delayed spot quote") +
              "\n$" +
              format(v.price) +
              " per troy oz · " +
              stamp(at) +
              (f
                ? "\n≈ ₹" +
                  format((v.price * f.rate) / 31.1034768) +
                  " per gram of pure gold using daily FX. Excludes local taxes and premiums."
                : ""),
            url: feeds.gold,
          },
        ];
      });
    if (fx)
      add("USD/INR", feeds.fx, async () => {
        const f = await fx;
        if (!f) throw Error();
        return [
          {
            text:
              "Frankfurter · ₹" +
              format(f.rate) +
              " per USD\nDelayed · Daily reference " +
              f.date,
            url: feeds.fx,
          },
        ];
      });
    const rows = (await Promise.all(jobs)).flat();
    if (signal.aborted) throw Error("Cancelled.");
    if (!rows.length)
      return "Which NSE stock? Type its ticker, for example NSE:RELIANCE or NSE:INFY.";
    const r = report(state);
    const tip =
      req.rbi && state.loans?.length
        ? "You have saved loan statements. A policy change may affect floating rates at reset. Check the lender’s notice before changing your EMI budget."
        : req.rbi
          ? "RBI announcements don’t automatically change your loan or deposit rate. Check your bank’s effective date."
          : req.gold
            ? "Local jewellery prices can differ from spot prices."
            : req.fx
              ? "A higher USD/INR means dollar purchases cost more in rupees before bank fees."
              : req.nifty || req.symbol || req.sensex
                ? "A market move doesn’t change your recorded cash flow. A single session cannot predict returns."
                : "Headlines provide context. Check how changes affect your actual bills before adjusting your budget.";
    const budget =
      r.budgetLeft === null
        ? ""
        : "\nYour monthly budget shows ₹" +
          format(Math.abs(r.budgetLeft)) +
          (r.budgetLeft < 0
            ? " over the limit."
            : " left based on recorded spending.");
    const sections = [
      (req.brief ? "Financial briefing" : "Market update") +
        " · " +
        stamp(now) +
        "\nSnapshot · Reports may be delayed.",
    ];
    for (const { text, url } of rows) {
      const block = text + "\n" + url;
      if (sections.join("\n\n").length + block.length < 2500)
        sections.push(block);
      else if (
        !sections.includes(
          "Some sources omitted. Ask about one topic for details.",
        )
      )
        sections.push("Some sources omitted. Ask about one topic for details.");
    }
    sections.push("For you\n" + tip + budget);
    return sections.join("\n\n");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}
