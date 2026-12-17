# Verification report · 16 December 2026

Environment used Windows PowerShell, Node 24.13.0, npm 11.9.0, Expo SDK 54 and React Native 0.81.5. The workspace had no Android SDK, adb or Java on PATH. Expo CLI authentication succeeded.

## Successful checks

| Check | Evidence and scope |
| --- | --- |
| Backend and mobile TypeScript | Both npm run check commands completed without diagnostics |
| ESLint | Exit 0 for API and mobile TypeScript including test files |
| Backend tests | 3 passed using isolated in-memory SQLite and a loopback HTTP listener |
| Expo Jest | 15 passed across four suites |
| Expo Doctor | 18 of 18 checks passed |
| Android export | Metro bundled the Android app with both mascot PNGs, Hermes output under mobile/dist |
| Secret checks | Git ignored backend/.env, mobile/.env and the database. No Groq key pattern or PEM private key header found in scanned source files. The exported Hermes bundle had no GROQ_API_KEY marker or matching Groq secret pattern. |

Backend cases cover valid and invalid dates, category classification, income forecasts, budget arithmetic, signup, wrong credentials, missing sessions, workspace isolation, stale writes, negative amounts, a real four-row PDF and an invalid upload, missing AI key, invalid audio, sign-out, persisted reload and deletion. Node emitted its experimental SQLite warning.

Mobile cases include an Expo Router integration test with native dependencies mocked, tab navigation, back navigation, mascot poses and delayed loading feedback. They exercise welcome and password gating, dashboard navigation calls, expense editing, invalid dates, income frequency, network failure and HTTP 429 messaging. They do not establish real native navigation or rendering quality.

## Release limitations

- On 17 December the mobile audit reported 62 moderate findings and one high finding in tar, a build tool used by Expo CLI. SDK 54 failed prebuild with tar 8.0.2. A clean install and Android prebuild passed with 7.5.24. Review the advisory before processing untrusted archives. Backend audit returned zero. Review the remaining transitive dependencies before real financial use.
- Live backend/live-check.mjs used a temporary synthetic account and deleted it. The four-row PDF yielded INR 50,000 received, 14,150 spent, 35,850 net and 5,850 left of 20,000. Groq identified Housing at 12,000 and answered the follow-up with 6,850 after a hypothetical 1,000 reduction. Whisper transcribed the synthetic M4A as 50000 rupees. Phone microphone input remains unverified.
- The PDF fixture exercises one layout. No OCR, password support or assurance of coverage for arbitrary bank layouts. Use fictional statements only.
- Physical installation, native interaction quality and a recorded walkthrough remain outstanding.

## Physical Android checklist

- [ ] Install the preview APK on a clean device without Expo Go. Cold launch over cellular. Confirm no dependency on Metro.
- [ ] Sign up, quit during setup, resume, edit previous answers and complete manually without uploading.
- [ ] On another account grant and deny microphone permission. Speak an amount, review the text, cancel, retry and switch to typing.
- [ ] Preview the sample statement, correct a row, exclude another, check import totals and repeat to verify duplicate warnings. Test locked, scanned and malformed PDFs.
- [ ] Confirm dashboard, income, categories, date filters, budget limits, goals and saved edits after relaunch.
- [ ] Compare live AI answers with ledger totals. Test follow-ups, ambiguous questions, profile confirmation and refusal, cancellation, rate limits, history deletion and fresh threads.
- [ ] Turn on reminders, cross a limit, close the app, verify scheduled delivery and tap destinations. Check revoked permission and sign-out.
- [ ] Check short and tall phones, increased text size, keyboard visibility, reduced motion, loading, empty and error states. Test a dropped connection while saving.
- [ ] Confirm account deletion revokes sessions. Inspect final APK and verify HTTPS endpoint and absence of credentials.

## Render preparation

Run node smoke.mjs inside backend for the dynamic port, missing database guard, health and local SQLite restart test. For an isolated PostgreSQL-compatible run, set TEST_ENGINE=postgres before npm test in backend. The PGlite tests run the schema and queries against embedded PostgreSQL. They do not verify a hosted network connection or the Render dashboard. All three API test groups passed on SQLite and PGlite. The live Render API passed the hosted smoke test with Supabase.

## Android 1.1.0 statement review

- The mobile reader bundles PDF.js at install time and reconstructs text rows in a network-restricted WebView. It accepts unlocked text documents up to 6 MB and 30 pages, with a maximum of 500 extracted entries. A release export and Android prebuild succeeded after a clean install.
- In a local desktop browser the bundled reader extracted the four-row fictional sample in about 0.33 seconds. A separate Node run using the same reader and review code extracted the supplied five-page loan PDF in about 1.1 seconds, including PDF.js startup. All six source ledger totals matched. Neither timing measures Android rendering. Test the first usable row on the target phone with a stopwatch.
- Loan support covers the tested layout with debit, credit, bounce and penalty due/paid columns, days and balance. Only actual receipts and paid fees become proposed expenses. Other loan layouts, password-protected documents, scans and multiline rows may need manual entry. Check the original before saving. The original PDF is excluded from the project.
- On the live free service, three generic merchant hints classified correctly in a single batch in about 1.13 seconds. A fictional loan entry retained its category memory flag after reloading. The disposable account was deleted.
- Review uses local merchant rules, monthly repeats and personal estimates. A previously confirmed expense in saved activity teaches future imports with a matching normalized description. Deleting that activity removes that example. Check matching for similar names. Groq receives up to 40 distinct allowlisted business hints for categorization, never raw statement rows through that endpoint. Separately, saving imports stores approved rows on the server and opening chat can share recent activity with Groq.
- Android WebView startup, real file selection, review latency and full signed APK behavior still require a phone test. Also test offline extraction, reselecting a PDF, duplicate warnings, corrections on a second import and reconnecting before saving.
