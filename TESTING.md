# Verification report · 16 December 2026

Environment used Windows PowerShell, Node 24.13.0, npm 11.9.0, Expo SDK 54 and React Native 0.81.5. The workspace had no Android SDK, adb or Java on PATH. EAS whoami returned signed out.

## Successful checks

| Check | Evidence and scope |
| --- | --- |
| Backend and mobile TypeScript | Both npm run check commands completed without diagnostics |
| ESLint | Exit 0 for API and mobile TypeScript including test files |
| Backend tests | 3 passed using isolated in-memory SQLite and a loopback HTTP listener |
| Expo Jest | 5 passed across two suites |
| Expo Doctor | 18 of 18 checks passed |
| Android export | Metro bundled 3,237 modules with both mascot PNGs, Hermes output under mobile/dist |
| Secret checks | Git ignored backend/.env, mobile/.env and the database. No Groq key pattern or PEM private key header found in scanned source files. The exported Hermes bundle had no GROQ_API_KEY marker or matching Groq secret pattern. No signed APK was available to inspect. |

Backend cases cover valid and invalid dates, category classification, income forecasts, budget arithmetic, signup, wrong credentials, missing sessions, workspace isolation, stale writes, negative amounts, a real four-row PDF and an invalid upload, missing AI key, invalid audio, sign-out, persisted reload and deletion. Node emitted its experimental SQLite warning.

Mobile cases use a mocked session, navigation and native dependencies. They exercise welcome and password gating, dashboard navigation calls, expense editing, invalid dates, income frequency, network failure and HTTP 429 messaging. They do not establish real native navigation or rendering quality.

## Release limitations

- The mobile npm audit with dev packages omitted reported 61 moderate and 5 high advisories, including decode-uri-component, expo-router, image-size, query-string and tar. No critical findings. The backend dependency audit returned zero at the time run. Do not treat Expo Doctor as a vulnerability scan. Resolve and retest before handling real financial data.
- No Groq key was available. The API includes model calls but their successful results, latency, numeric accuracy and voice recognition remain unverified.
- The PDF fixture exercises one layout. No OCR, password support or assurance of coverage for arbitrary bank layouts. Use fictional statements only.
- No public deployment, Docker run, EAS signing, physical-device installation or recorded walkthrough has been completed.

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

Run node smoke.mjs inside backend for the dynamic port, missing database guard, health and local SQLite restart test. For an isolated PostgreSQL-compatible run, set TEST_ENGINE=postgres before npm test in backend. The PGlite tests run the schema and queries against embedded PostgreSQL. They do not verify a hosted network connection or the Render dashboard. All three API test groups passed on SQLite and PGlite. Hosted verification is pending.
