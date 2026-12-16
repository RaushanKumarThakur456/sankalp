# Sankalp (Final Hardened Edition) — Step-by-Step Setup & Security Guide

## Locked Rules Built Into Your App
- **Zero Fast Test Mode:** Completely removed.
- **Pomodoro:** Strict `50 min Study + 10 min Rest`, pause tracking (`≤ 5 min` combined), Emergency Cancel (discards), permanently locked accountability check-in.
- **Sleep Cycle & 5-Min Repeat Alarms:** Morning Wake-Up (`5:00–5:30 AM`) & Night Bedtime (`11:00–11:15 PM`) with oath confirmation and Calendar Sleep Dots (Electric Cyan = Disciplined, Crimson Red = Undisciplined).
- **Daily Accountability Videos (`60–90 sec`):**
  - **Morning Plan Video:** Strictly recordable only between **5:30 AM – 5:45 AM**
  - **Night Review Video:** Strictly recordable only between **11:00 PM – 11:15 PM**
  - Stored privately in your **1 TB Google Drive** (`Sankalp Videos/YYYY-MM/`).

---

## Step 1: Set Up & Lock Down Firebase (3 Minutes)
1. Open **https://console.firebase.google.com/** → **Add project** → name it `sankalp-tracker` (disable Analytics) → **Create project**.
2. **Enable Email + Password:** Left menu → **Build → Authentication → Get started** → **Email/Password** → turn **Enable** ON → **Save**.
3. **Create Firestore Database:** Left menu → **Build → Firestore Database → Create database** → choose **`asia-south1 (Mumbai)`** → **Start in production mode** → **Create**.
4. **Paste Hardened Firestore Security Rules** (replace `YOUR_EMAIL@gmail.com` with your exact login email) → click **Publish**:
   ```text
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       function isOwner(userId) {
         return request.auth != null
           && request.auth.uid == userId
           && request.auth.token.email == 'YOUR_EMAIL@gmail.com';
       }

       // Pomodoros are strictly immutable once created (cannot be altered or deleted)
       match /users/{userId}/pomodoros/{pomoId} {
         allow read: if isOwner(userId);
         allow create: if isOwner(userId)
           && request.resource.data.locked == true
           && request.resource.data.name is string
           && request.resource.data.name.size() <= 600;
         allow update, delete: if false;
       }

       // Daily sleep & video metadata
       match /users/{userId}/days/{dateKey} {
         allow read, write: if isOwner(userId)
           && dateKey.matches('^\d{4}-\d{2}-\d{2}$');
       }

       // Private profile, active session & Drive Vault (only readable/writable by YOU)
       match /users/{userId}/meta/{docId} {
         allow read, write: if isOwner(userId);
       }
     }
   }
   ```
5. Click **Gear icon → Project Settings → Your apps → `</>` (Web)** → register `Sankalp Web` → copy ONLY the 6 public project identifiers into **`www/firebase-config.js`**.
   - *(Notice: ZERO Google Drive URLs or secrets go into `www/firebase-config.js`!)*

---

## Step 2: Deploy Your Hardened Google Drive Bridge (2 Minutes)
1. Open **https://script.google.com/** (signed into your 1 TB Google account) → **New project** → name it `Sankalp Drive Bridge`.
2. Delete the default code and paste the entire **`google-drive-bridge.gs`** file.
3. Fill in the 3 constants at the top:
   - `SHARED_SECRET`: invent a strong 16+ character passphrase (save it privately)
   - `ALLOWED_EMAIL`: your exact Sankalp login email
   - `FIREBASE_WEB_API_KEY`: your Firebase `apiKey` (used to verify your live login token on every request)
4. Click **Deploy → New deployment** → Gear icon → **Web app** → **Execute as: Me**, **Who has access: Anyone** → **Deploy → Authorize access** → copy the Web App URL.
5. **Do NOT put this URL or secret in GitHub.** You will enter it privately inside Sankalp's Settings after signing in (Step 4).

---

## Step 3: Push to GitHub (Auto-Builds Website + Laptop App + Android APK)
1. Create a **Public** repository named `sankalp` on **github.com**.
2. Push the unzipped folder to `main`:
   ```bash
   git init
   git add .
   git commit -m "Sankalp final hardened release"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/sankalp.git
   git push -u origin main
   ```
3. In GitHub repo → **Settings → Pages → Source** → select **GitHub Actions**.
4. Wait ~3 minutes in the **Actions** tab for both green checkmarks:
   - **Deploy Sankalp Web & Desktop PWA**
   - **Build Sankalp Android APK**

---

## Step 4: Install, Connect Vault & Lock Out Strangers
1. **Laptop:** Open `https://YOUR_USERNAME.github.io/sankalp/` in Chrome/Edge → click **Install App** in the address bar → pin to Taskbar → click **Create Account** with your exact `ALLOWED_EMAIL` and a strong 8+ character password.
2. **Lock Out Public Sign-Ups (Important!):** Now that your single account is created, open **Firebase Console → Authentication → Settings → User actions** → uncheck **Enable create (sign-up)** → **Save**. Now NO stranger on the internet can ever create an account on your Firebase project!
3. **Connect Your Private Drive Vault:** Inside Sankalp on your Laptop, tap **Gear icon → Private Google Drive Vault → Configure** → paste your Apps Script URL and `SHARED_SECRET` → tap **Verify & Save Vault**. It syncs privately to your phone automatically when you sign in!
4. **Android Phone:** Download **`Sankalp-Android-APK`** from GitHub **Actions → Artifacts**, unzip & install `app-debug.apk`. Go to **Phone Settings → Apps → Sankalp → Battery → Unrestricted**, allow **Notifications, Alarms & reminders, Camera, and Microphone**, then Sign In with your Email + Password.
