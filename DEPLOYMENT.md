# NEMO.AI deployment

## Current service

Use the existing [Render service](https://nemo-ai-saijaswanth08.onrender.com/health) and Supabase database. The alternate render.yaml blueprint would provision separate resources. Skip it for this deployment.

| Render setting | Value |
| --- | --- |
| Web service | nemo-ai-saijaswanth08 |
| Repository and branch | saijaswanth08/NEMO-AI, main |
| Runtime, instance and region | Docker, Free, Oregon |
| Root directory | Leave blank so the backend can import mobile/src/finance.ts |
| Dockerfile and build context | ./Dockerfile and repository root |
| Build and start | Use Dockerfile defaults, npm ci --omit=dev and npm start |
| Health check | /health |
| Auto deploy | Off, deploy manually after review |
| NODE_ENV | production |
| DATABASE_URL | Supabase session pooler URI with username, host, port 5432 and database postgres. Remove the password and its placeholder. |
| PGPASSWORD | Supabase database password |
| GROQ_API_KEY | Private Groq key |
| PORT | Let Render supply it. The server listens on 0.0.0.0 |
| Disk | None |

Enter secrets only under Render → web service → Environment. Keep them out of Expo, Git and screenshots. Supabase connections use certificate verification and the nemo_private schema. After a deploy, check /health and verify persistence with a fictional account. Allow the free service to wake up. The client waits up to 100 seconds for ordinary requests and 135 seconds for voice and chat.

## Android preview

The Expo project @nemoais-team/nemoai is linked to the mobile directory. The preview profile in mobile/eas.json includes only the public HTTPS API address. Confirm a free Android build remains before running these commands from mobile.

```powershell
npx.cmd eas-cli@latest whoami
npx.cmd eas-cli@latest build --platform android --profile preview
```

Use the existing EAS-managed Android signing key for updates. Download the APK from the completed build and follow [the device checklist](TESTING.md). Use synthetic data only.

## Google sign-in on Android

The NEMO Android OAuth client must match package com.saii.nemofinance and the EAS signing certificate used for the installed APK. Register a Web client in the same Google Cloud project as the Android client. Set GOOGLE_WEB_CLIENT_ID on Render to the public Web client ID. No client secret or service account file is needed. GET /google/config returns only this public ID. Without it the app keeps password sign-in available and hides Google actions.

Google sign-in requires a new native APK for the first installation of this feature. To test, use a new Google identity, finish setup, sign out and return. For an existing password-based account, sign in first and choose Connect Google in Settings with the matching email. Verify that choosing a different identity is rejected. Google ID tokens are verified on the backend, and returning accounts are identified by the Google subject ID.
