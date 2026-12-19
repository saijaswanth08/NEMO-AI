import { Router } from "express";
import { fileURLToPath } from "node:url";

export const publicPages = Router();
const email = "saijaswanthnallamaru@gmail.com";
const contact = `<a href="mailto:${email}">${email}</a>`;
const privacy = [
  [
    "Account and sign-in",
    "We use your email address to identify your workspace. For password accounts we store a salted password hash. If you choose Google, we verify your ID token and store your verified email and Google account identifier to sign you in or link your account. We do not request your Gmail messages, Drive files or Google password.",
    "Your phone keeps a session token in secure storage. Sessions expire after 30 days. Sign out on shared devices. You can also remove NEMO.AI from your <a href='https://myaccount.google.com/connections'>Google connections</a>. Removing access leaves your NEMO.AI workspace intact.",
  ],
  [
    "Your financial workspace",
    "NEMO.AI saves your onboarding answers, income, expenses, transaction details, budgets, goals, preferences and conversation history so you can return to them. Render runs the server and Supabase hosts the database. Hosting services may process IP addresses and request metadata to deliver and protect the service.",
  ],
  [
    "Statements and categories",
    "The Android app reads bank and loan PDFs on your phone. For category suggestions, it can send selected business keywords through our server to Groq. Approved entries become part of your workspace and may later be included in chat. Saving a loan stores its extracted summary and lender ledger, including rows excluded from spending, in your Supabase account workspace until you delete the record or account. The original PDF stays on your device. Deleting a record alone leaves confirmed payments in Activity.",
    "Older versions may upload the PDF to our server for extraction. The server processes it in memory without saving the document to the database. Your original file stays on your device.",
  ],
  [
    "AI chat and voice",
    "When you ask a question, our server sends Groq your question, profile, goals, monthly summary, up to 80 recent entries and up to 12 previous messages from that conversation. This gives the assistant context for its answer.",
    "If you choose voice input, your recording goes through our server to Groq for transcription. We do not store raw audio in your workspace. A saved answer may contain transcribed text. You can type instead and revoke microphone access in Android settings. See <a href='https://console.groq.com/docs/your-data'>how Groq handles data</a>.",
  ],
  [
    "Your choices and deletion",
    "Edit your financial answers and entries in Settings. You can turn off reminders there or disable notifications in Android. Your workspace stays in the active database until you delete it. Uninstalling or signing out leaves it in place.",
    "To remove your account, open <strong>Settings → Delete account → Delete permanently</strong>. This removes your account and workspace from the active database. Provider logs and backups may remain subject to the providers’ retention schedules.",
  ],
  [
    "Privacy requests and updates",
    `For help accessing, correcting or deleting your information, email ${contact} from your account address. We may need to verify ownership. Never email passwords, codes or statements. We’ll post changes here with a revised date.`,
  ],
];
const terms = [
  [
    "Using the prototype",
    "These terms apply when you use NEMO.AI. Please read the <a href='/privacy'>Privacy Policy</a> before continuing. If you disagree with these terms, stop using the service. Use fictional examples for testing and keep your own copy of important records.",
  ],
  [
    "Your account",
    "Use an email or Google account you control. Keep passwords and verification codes private. Sign out on shared devices and contact us if you suspect unauthorized access. Only enter information and documents you have permission to use.",
  ],
  [
    "Check the numbers",
    "NEMO.AI helps organize a budget. It cannot move money, verify your bank balance or approve a loan. AI responses, forecasts, PDF imports, categories and voice transcripts may contain errors. Check dates, signs, amounts and duplicates against the original records before saving.",
    "Treat suggestions as general educational information. For financial, investment, tax or legal decisions, consult a qualified professional.",
  ],
  [
    "Acceptable use",
    "Do not attempt to access another person’s workspace, bypass usage limits, disrupt the service or upload harmful files. We may restrict access to protect users or respond to abuse.",
  ],
  [
    "Availability and changes",
    "The prototype depends on hosting, Google sign-in and AI services. Starts may be slow and features may change or become unavailable. We cannot guarantee uninterrupted access or recovery of lost records. These terms do not limit rights that applicable law protects. We’ll post revisions here with a new date.",
  ],
  [
    "Leaving or getting help",
    `You can stop using NEMO.AI at any time. To remove your workspace, choose <strong>Settings → Delete account → Delete permanently</strong>. For account help or questions about these terms, contact ${contact}.`,
  ],
];

function page(title: string, intro: string, sections: string[][] = []) {
  const home = !sections.length;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${home ? '<meta name="google-site-verification" content="oVccb7iRmxjCtU326N4ovL3yQ7MmOdCNcBgPvXeWYXU" />' : ""}
<title>${title} · NEMO.AI</title><link rel="stylesheet" href="/site.css"><link rel="icon" href="/nemo.png"></head>
<body><header><a class="brand" href="/">NEMO.AI</a><nav><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></header>
<main><div class="hero"><div><small>${home ? "Personal finance prototype" : "Updated 18 December 2026"}</small><h1>${title}</h1><p>${intro}</p></div><img src="/nemo.png" alt="Nemo waving" width="128" height="128"></div>
${
  home
    ? `<section><h2>From a statement to a budget</h2><p>Import a bank or loan PDF on Android. Check the extracted amounts and choose categories for uncertain payments. Track your spending against a monthly budget, set savings goals and ask Nemo questions about your entries.</p><p>Sign in with email or Google. Use sample data while testing. Never share a bank password, PIN or one-time code.</p></section>`
    : `<div class="layout"><aside><small>On this page</small>${sections.map(([heading], i) => `<a href="#s${i}">${heading}</a>`).join("")}</aside><article>${sections.map(([heading, ...body], i) => `<section id="s${i}"><h2>${heading}</h2>${body.map((p) => `<p>${p}</p>`).join("")}</section>`).join("")}</article></div>`
}
</main><footer><nav><a href="/privacy">Privacy Policy</a><a href="/terms">Terms and Conditions</a></nav><div>Support · ${contact}</div></footer></body></html>`;
}
publicPages.get("/", (_, r) =>
  r.send(
    page(
      "Where did my money go?",
      "NEMO.AI is a budgeting companion for Android. Review spending, plan savings and talk through your monthly numbers.",
    ),
  ),
);
publicPages.get("/privacy", (_, r) =>
  r.send(
    page(
      "Privacy Policy",
      "Learn what stays on your phone, what we save and what goes to AI services. Use sample data during testing.",
      privacy,
    ),
  ),
);
publicPages.get("/terms", (_, r) =>
  r.send(
    page(
      "Terms and Conditions",
      "Use Nemo to explore your budget. Check important figures against your own records before acting on them.",
      terms,
    ),
  ),
);
publicPages.get("/nemo.png", (_, r) =>
  r.sendFile(
    fileURLToPath(new URL("../../mobile/assets/nemo1.png", import.meta.url)),
  ),
);
publicPages.get("/site.css", (_, r) =>
  r.type("css").send(`
*{box-sizing:border-box}
body{margin:auto;padding:0 5%;max-width:1160px;background:#0a1216;color:#c5d3d5;font:17px/1.65 system-ui,sans-serif;overflow-wrap:anywhere}
a,small{color:#8eefcf}a{text-underline-offset:4px}a:hover{color:white}
header,footer,nav,.hero{display:flex;align-items:center;justify-content:space-between;gap:1.3rem;flex-wrap:wrap}
header,footer{padding:1.5rem 0;font-size:15px}
header a,aside a{text-decoration:none}
.brand,small{letter-spacing:.13em;font-weight:750}
.brand{font-size:19px}small{font-size:12px;text-transform:uppercase}
.hero{background:linear-gradient(115deg,#183f3b,#102129);border:1px solid #294b47;border-radius:28px;padding:clamp(22px,4vw,50px);margin:1rem 0 3rem}
.hero div{flex:1;min-width:0}.hero p{margin:0}
img{border-radius:50%;object-fit:cover;border:5px solid #76cbb5}
h1,h2,strong{color:#f5fcfb;line-height:1.16}
h1{font-size:clamp(34px,5vw,58px);letter-spacing:-.045em;margin:.5rem 0 1rem}
h2{margin:0;font-size:26px;letter-spacing:-.025em}
.layout{display:grid;grid-template-columns:25% 1fr;gap:6%}
aside{align-self:start;position:sticky;top:1rem;font-size:15px}
aside a{display:block;margin:.85rem 0;color:#cadada}
section{max-width:68ch;scroll-margin:2rem;padding-bottom:1.5rem}
section+section,footer{border-top:1px solid #263638;padding-top:2rem}
footer{padding-bottom:3rem}
@media(max-width:760px){.layout{display:block}aside{position:static;margin-bottom:2rem}.hero{flex-direction:column-reverse;align-items:start;margin-bottom:2rem}img{width:78px;height:78px}nav{gap:1rem}body{font-size:16px}}
`),
);
