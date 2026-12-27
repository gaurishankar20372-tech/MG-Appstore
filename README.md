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
