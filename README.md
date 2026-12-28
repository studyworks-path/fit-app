# First Responder Fit for Android

The Google Play version of [First Responder Fit](https://github.com/studyworks-path/fit). It's a separate copy, so changes here never touch the web version.

| Folder | What's in it |
|---|---|
| `app/` | The app itself. `index.html` is the file to edit |
| `src/` | The bridge to phone features: GPS while locked, spoken updates, sharing, saving |
| `android/` | The Android project |
| `firebase/` | Database rules for friends and cheers, and their tests |
| `docs/` | Privacy policy, terms and account deletion pages (GitHub Pages) |
| `store/` | Play Store icon, banner and screenshots |
| `test/` | Automatic checks |

## Getting a build
Every change to `main` builds the app. When the **Actions** tab shows a green tick, open **Releases**:
- `FirstResponderFit-test-N.apk` installs on your own phone, beside the Play version.
- `FirstResponderFit-play-N.aab` is the file for Google Play. It appears once the signing secrets are set.

The study apps are copied in fresh from their own repos on each build. After updating one, go to **Actions**, **Build the Android app**, **Run workflow**.

## Before going public
Read the pages in `docs/`, then turn on Pages: **Settings**, **Pages**, branch `main`, folder `/docs`.

## Signing (once)
In [Google Cloud Shell](https://shell.cloud.google.com), which runs in the browser:

```
keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=First Responder Fit"
base64 -w0 upload.jks > upload.txt && cat upload.txt
cloudshell download upload.jks
```

In this repo, go to **Settings**, **Secrets and variables**, **Actions**, and add:
- `UPLOAD_KEY_BASE64`: the long text the second command printed
- `UPLOAD_KEY_PASSWORD`: the password you chose

Keep `upload.jks` and the password somewhere safe. Never add them to the repo.

## Checks
`npm ci`, clone the six study repos into `study/`, then `npm test`. It needs Python with Playwright.

Uses Capacitor (MIT), capacitor-community plugins (MIT), Leaflet (BSD-2-Clause), and fonts under the SIL Open Font License. Maps © OpenStreetMap contributors.
