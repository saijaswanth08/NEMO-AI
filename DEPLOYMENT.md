# Render deployment

Use synthetic data for this prototype. The service and database are configured for free plans only. No disk or paid add-on is required.

## Blueprint

1. In the Render dashboard, select New → Blueprint. Select saijaswanth08/NEMO-AI, branch main and render.yaml in the repository root. If hidden, grant the Render GitHub app access to this private repository only.
2. Review the proposed resources. Proceed only if both plans say Free and the cost is $0. If a free database is unavailable, stop. Do not upgrade. The database name and service name must be available.
3. Enter GROQ_API_KEY in the Render secret prompt. Never put it in Git, render.yaml, logs or Expo. Render links the database automatically.
4. Check the deployment logs and open the assigned HTTPS origin plus /health. Expect {"ok":true}. Test a fictional account, redeploy and confirm login and saved data. Verify chat and voice with synthetic inputs before distributing a build.

## Manual settings equivalent

| Setting | Value |
| --- | --- |
| PostgreSQL name, database, user | nemo-ai-db, nemo, nemo_app |
| Database plan and region | Free, Singapore |
| Database external access | Disabled, empty IP allow list |
| Web service name | nemo-ai-saijaswanth08 |
| Repository and branch | saijaswanth08/NEMO-AI, main |
| Runtime, instance and region | Node, Free, Singapore |
| Root directory | Leave blank. Backend imports mobile/src/finance.ts |
| Build command | `cd backend && npm ci --omit=dev` |
| Start command | `cd backend && npm start` |
| Health check path | /health |
| Auto deploy | Off, deploy manually after review |
| NODE_VERSION | 24.13.0 |
| NODE_ENV | production |
| DATABASE_URL | Internal database URL from nemo-ai-db, secret |
| GROQ_API_KEY | Private Groq key, secret |
| PORT | Leave unset. Render supplies it. Server binds 0.0.0.0 |
| DB_PATH | Leave unset |

Free web services sleep after 15 idle minutes. Allow a cold start before recording. The app waits up to 100 seconds for requests. The free Render Postgres database expires after 30 days. Keep only disposable demo data. A workspace gets 750 free instance hours per calendar month. Check usage before deployment and do not authorize any paid upgrades. See [Render free limits](https://render.com/docs/free) and [Blueprint specification](https://render.com/docs/blueprint-spec).

## EAS Android preview

In PowerShell from mobile, run each command separately. Use your Expo account in the interactive prompt. Check your free build allowance before queueing.

```powershell
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest whoami
npx.cmd eas-cli@latest init
npx.cmd eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://YOUR-DEPLOYED-API --visibility plaintext
npx.cmd eas-cli@latest build --platform android --profile preview
```

Replace the URL with the real public origin. If the variable already exists, edit it in the Expo dashboard. Only this public address belongs in EAS. Use the existing Android signing key if one exists or let EAS generate one for a new app. The preview profile requests an internal APK. The pre-install hook checks HTTPS and /health. A successful health check does not verify the AI key.

Download the APK from the completed EAS build, transfer it to a physical Android phone and follow the device checklist in TESTING.md. Verify a clean launch on cellular with the development computer offline. Do not submit a Metro URL, an AAB or the exported JavaScript bundle.
