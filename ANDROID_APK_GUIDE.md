# Building a Free Android APK for 3D Cartoon Voice Animator

Because **3D Cartoon Voice Animator** is a self-contained Progressive Web App (PWA) with local Three.js rendering and browser video export, you can package it into a standalone Android `.apk` completely free using open-source tools—no paid cloud build services required.

---

## Option 1: Capacitor (Fully Offline-Capable Native Android APK)

Capacitor bundles the built `dist/` web assets directly inside an Android WebView shell so the entire app works offline right out of the box.

### Prerequisites (Free & Open Source)
- **Node.js** (v20+)
- **Android Studio** (includes Android SDK & Gradle) + **JDK 17+**

### Steps
1. Build the production PWA assets:
   ```bash
   npm install
   npm run build
   ```
2. Install Capacitor in the project:
   ```bash
   npm install @capacitor/core
   npm install -D @capacitor/cli @capacitor/android
   ```
3. Initialize Capacitor and add the Android project:
   ```bash
   npx cap init "3D Cartoon Voice Animator" "com.cartoonanimator.app" --web-dir dist
   npx cap add android
   ```
4. Sync the built `dist/` bundle into the Android project:
   ```bash
   npx cap sync android
   ```
5. Add microphone permission if you want in-app voice recording inside `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.RECORD_AUDIO" />
   ```
6. Open in Android Studio and build your signed or debug APK locally:
   ```bash
   npx cap open android
   ```
   In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed Bundle / APK** for Play Store / direct distribution).

---

## Option 2: Bubblewrap CLI (Trusted Web Activity / TWA APK)

If your app is hosted over HTTPS (for example on Cloudflare Pages, GitHub Pages, Vercel, or Netlify free tier), **Google Bubblewrap** wraps your live PWA manifest into a tiny (~2 MB) Chrome-powered Android APK:

1. Install Bubblewrap globally:
   ```bash
   npm install -g @bubblewrap/cli
   ```
2. Initialize from your deployed `manifest.json`:
   ```bash
   bubblewrap init --manifest https://your-hosted-domain.com/manifest.json
   ```
3. Build the APK locally using the free Android SDK & JDK:
   ```bash
   bubblewrap build
   ```
   This outputs `app-release-signed.apk`, which you can install directly on Android phones or publish to Google Play.
