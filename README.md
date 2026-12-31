# MG AppStore

**MG AppStore** is the official web application store and developer/admin portal for **MG Shankar Tech**, built with React, TypeScript, Vite, Tailwind CSS, and Firebase (Authentication & Cloud Firestore).

## Features
- **Storefront & Discovery**: Browse approved Android apps, view store statistics, search by name/developer/package, and filter across categories.
- **Categories**: Explore apps grouped by category (Education, Games, AI & Technology, Tools, Business, Music, Video, Development, Fitness, Photography).
- **Downloads & History**: Download APK packages and track personal download history in Firestore.
- **User Profile**: View account details, role, and quick shortcuts for downloads and dashboards.
- **Developer Dashboard**: Submit new apps, upload `.apk` packages (up to 200 MB), track approval status (`pending`, `approved`, `rejected`), and inspect full app details.
- **Admin Control Panel**: Approve or reject pending app submissions, promote users to verified developers, and optionally load a sample catalog.

## Development

```bash
npm install
npm run dev
```

The app runs on `http://0.0.0.0:3000`.

## Build Android APK via GitHub Actions

This repository includes `.github/workflows/build-apk.yml`, `capacitor.config.json`, and `scripts/configure-android-apk.mjs` to build installable `.apk` files automatically on GitHub Actions:

1. Push your code to GitHub (on `main` or `master`, or run **Actions → Build Android APK → Run workflow** manually).
2. Download `MG-AppStore-APK` from the workflow run's **Artifacts** section (`MG-AppStore-debug.apk`).
3. *(Optional)* Set a repository variable `APP_URL` (e.g. your deployed HTTPS URL) to wrap your live hosted store in the APK, or leave it blank to bundle `dist/` offline inside the APK.
4. *(Optional)* Add secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` to produce signed release APKs (`MG-AppStore-release.apk`) and tag releases (`v*`).

