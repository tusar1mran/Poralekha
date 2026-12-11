# Firebase Setup Guide (Poralekha)

Ei app-e **Firebase Authentication** (Google Sign-In + Email/Password) ebong **Cloud Firestore** (user-wise weekly topics, bank modules, model test results, bookmarks, typing logs, ebong reading settings sync) integrate kora hoyeche.

---

## Step 1: Firebase Project & Web App Create Kora

1. [Firebase Console](https://console.firebase.google.com/)-e giye **Create a project** (ba existing project select) korun.
2. Project Overview page-e **Web (`</>`)** icon-e click kore ekta Web App register korun (e.g., `Poralekha Web`).
3. Registration sheshe dewa `firebaseConfig` object-er value-gulo copy kore rakhun.

---

## Step 2: Authentication Providers Enable Kora

1. Firebase Console sidebar theke **Build -> Authentication** -> **Get started** click korun.
2. **Sign-in method** tab-e giye ei duita provider enable korun:
   - **Email/Password** -> Enable kore Save korun.
   - **Google** -> Enable korun, project support email select kore Save korun.
3. Production-e deploy korle: **Authentication -> Settings -> Authorized domains**-e apnar live domain (e.g., `your-app.vercel.app`) add korun (`localhost` default-e thake).

---

## Step 3: Cloud Firestore Database & Security Rules Setup

1. Firebase Console sidebar theke **Build -> Firestore Database** -> **Create database** click korun.
2. Standard edition / Production mode select kore closest region (e.g., `asia-south1` Mumbai ba `asia-southeast1` Singapore) select korun.
3. **Rules** tab-e giye project-er [`firestore.rules`](./firestore.rules) file-er content copy kore paste korun ebong **Publish** korun:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

Ei rules confirm kore je prottek logged-in user shudhu nijer `users/{uid}` ebong `users/{uid}/study/progress` document-i read/write korte parbe.

---

## Step 4: Environment Variables Configure Kora

1. Project root-e `.env.local.example` copy kore `.env.local` banan:
   ```bash
   cp .env.local.example .env.local
   ```
2. `.env.local` file-e apnar Firebase Web App config value-gulo boshan:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
   NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
   NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
   ```
3. Dev server restart korun:
   ```bash
   npm run dev
   ```

---

## How Sync Works

- **Guest Mode (Not Logged In):** Progress browser `localStorage` (`poralekha_guest_progress`) ebong local `/api/progress`-e save hoy.
- **Logged-In Mode:** Login korle Firestore-er `users/{uid}/study/progress` document-er sathe real-time (`onSnapshot`) sync hoy.
- **Local-to-Cloud Merge:** Guest obosthay kichu progress thakle, login-er por header/banner/settings theke 1-click **"লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করুন"** button diye local progress cloud account-e merge kora jay.
