# Architecture and API

## Components

- mobile/app holds Expo Router protected screens and five tabs. Registration, setup and signed-in routes depend on server state. The React context in mobile/src/store.tsx serializes writes. SecureStore holds the session token. The workspace is reloaded after restart.
- mobile/src/finance.ts is the shared calculation module imported by both runtimes. Ledger entries marked Once affect recorded totals. Repeating income is a forecast starting in its specified month. Weekly and fortnightly pay use 52/12 and 26/12. Expenses entered during setup are estimates. Extra income notes are context only. INR and device-local calendar months are design choices.
- The home screen shows recorded net, excluding opening balances. Remaining budget divided by remaining calendar days gives the daily figure. Goals are user-maintained amounts, separate from the ledger. The dashboard uses deterministic insights. The chat uses Groq.
- The design uses custom React Native components, mint gradients, Lucide icons, animated official artwork, haptics and reduced-motion support. No Reacticx source was copied. Skia was unnecessary.
- backend/src/server.ts handles validation, sessions, request limits and persistence. Render uses Supabase PostgreSQL through the TLS session pooler with DATABASE_URL and PGPASSWORD. User records and sessions live in nemo_private. Local development defaults to SQLite with one versioned JSON workspace per user. Passwords use salted scrypt. Only hashes of 30-day session tokens are stored. Use encrypted storage and TLS. The database is not application-encrypted. Render startup requires DATABASE_URL. Tests use isolated SQLite or PGlite.
- backend/src/statement.ts handles text extraction results. Supported rows begin with DD/MM/YYYY or YYYY-MM-DD, followed by description and amount with optional CR/DR or sign. Classification is heuristic. Scans, multi-column balances, unusual date formats, decimal conventions or wrapped lines may produce omissions or errors. Review every row. PDFs are processed in memory, with a 6 MB, 30-page and 500-row cap.
- backend/src/ai.ts sends audio to Whisper Large V3 Turbo and structured chat to openai/gpt-oss-120b. Chat includes profile, goals, limits, calculated monthly totals, up to 80 entries and 12 recent messages. Results are validated, with one retry for server failures. Profile edits are limited to name, occupation, goal or challenge and require confirmation. The model can make mistakes. Responses are delivered as complete structured objects. No streaming or fallback answers.
- Local reminders run on the device. Weekly goals use Sunday, budget reviews use the first of each month and summaries use the 28th, all at 09:00 local time. Spending threshold alerts are evaluated on app writes. Reminders need device permission.

## HTTP contract

Use JSON unless otherwise specified. Protected routes require Authorization with Bearer and the token. Errors normally return an error string. Clients should handle 400, 401, 409, 413, 422, 429 and 5xx responses.

| Method and path | Input | Result |
| --- | --- | --- |
| GET /health | Public | ok |
| POST /signup or /login | email, password of 8–128 characters | token |
| GET /me | Session | email, state, rev |
| PUT /me | state and matching rev | incremented rev, stale writes get 409 |
| DELETE /me | Session | delete user and sessions |
| POST /logout | Session | revoke current token |
| POST /statement | Raw application/pdf | rows for client-side review |
| POST /voice | Raw audio/mp4 up to 5 MB | text |
| POST /chat | question up to 1,000 characters, thread id, month YYYY-MM | answer, field, value |

Full state types are in mobile/src/finance.ts. The mobile client persists accepted imports and conversation turns with PUT /me. Maximum JSON size is 2 MB. A workspace supports up to 4,000 entries, 100 goals, 100 conversations and 300 messages per conversation within that byte limit. Use a fresh session to recover from revision conflicts.

## Before handling real customer data

Resolve dependency advisories, isolate PDF parsing with resource limits, review proxy-aware rate limits and data retention, add verified email and recovery, review AI data sharing and secure backups, enforce server-side authorization for any future AI actions, and validate amounts with fixed-precision accounting. Current calculations use JS numbers and rounding. No live bank linking.
