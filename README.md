# Nemo AI

An Android-first personal finance prototype built with Expo Router and Express. Keep this repository private. The organizers request a narrated demo and installable build only.

## Local setup

Use Node 24 and npm. From the repository root in PowerShell, run the following.

```powershell
Set-Location backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item config.example .env }
npm.cmd start
```

Add GROQ_API_KEY to backend/.env privately and restart the API for voice and chat. Never put it in mobile. This workspace lives inside OneDrive, so check sync settings before saving credentials. You can instead inject the key as a backend process environment variable. The API defaults to port 3000. GET /health checks reachability only.

In a second terminal use a public or development HTTPS endpoint pointing to your running server.

```powershell
Set-Location mobile
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item config.example .env }
```

Set EXPO_PUBLIC_API_URL in mobile/.env to the HTTPS origin without a trailing slash. Run `npm.cmd start` with an SDK 54 compatible development client. The target is native Android. Do not use Expo Go as submission evidence.

## Try the demo

Copy [sample-statement.pdf](sample-statement.pdf) to the test phone. Use fictional information only. Create an account and enter a monthly salary forecast of ₹50,000. Import the PDF once during setup. It contains a ₹50,000 deposit and ₹14,150 of expenses in December 2026. Recorded net should be ₹35,850. Switch Activity to 2026-12 if demoing later, or run `node sample.mjs` inside backend to generate a new current-month fixture before transferring.

## Verification

Run `npm.cmd run check` and `npm.cmd test` in each directory. Run the following from the repository root for lint.

```powershell
backend/node_modules/.bin/eslint.cmd --config backend/eslint.config.mjs backend/src backend/test.ts mobile/app mobile/src mobile/tests
```

See [requirements](ASSIGNMENT_REQUIREMENTS.md), [architecture and API](ARCHITECTURE.md), [deployment](DEPLOYMENT.md), [test report](TESTING.md) and [demo and submission](DEMO.md). Use synthetic data only. The preview connects to the live Render backend and Supabase. Distribute APKs separately from source.
