# Build Rust Reader as an Android APK

This project is pre-configured with **Capacitor Android**, a complete **PWA manifest + icons**, and a free **GitHub Actions workflow** so you can get an installable `app-debug.apk` in minutes.

> **Note:** Cloud preview containers do not include the Android SDK/Java compiler, so the final `.apk` binary is compiled either automatically on GitHub Actions or locally in Android Studio.

---

## Option 1 — Easiest (Free, No Android Studio needed): GitHub Actions

1. Push / sync this project to a GitHub repository.
2. *(Optional, for live book search & URL import inside the APK)* Go to **Repo Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_API_BASE_URL` = your published HTTPS app URL (no trailing slash).
3. Open the **Actions** tab → select **Build Android APK** → click **Run workflow**.
4. After ~3 minutes, download **`rust-reader-debug-apk`** from the workflow run's **Artifacts**, unzip `app-debug.apk`, and install it on your Android phone.

---

## Option 2 — Local Build in Android Studio

Requirements: **Node.js 22+**, **Java 21**, and **Android Studio** (with Android SDK).

```bash
npm install
npm run build
npx cap sync android
npx cap open android
```

In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
The output APK is saved to:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## Option 3 — One-Click TWA APK via PWABuilder

1. Publish/deploy this app to an HTTPS URL.
2. Open **https://www.pwabuilder.com/** and paste your live HTTPS URL.
3. Click **Package for stores → Android → Download APK** (uses the included `manifest.webmanifest`, `sw.js`, and 192×192 / 512×512 PNG icons).
