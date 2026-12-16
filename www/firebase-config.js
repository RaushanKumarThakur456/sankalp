// ============================================================================
// SANKALP — PUBLIC FIREBASE PROJECT IDENTIFIERS ONLY
// ============================================================================
// SECURITY DESIGN:
// 1. Firebase Web config below contains public project identifiers (designed by
//    Google to be public). Real security is strictly enforced by Firebase Auth
//    and your Firestore Security Rules (locked to your exact email + UID).
// 2. NEVER put your Google Drive Bridge URL or Secret Key in this file!
//    Instead, enter them once inside Sankalp -> Settings -> Private Drive Vault
//    after signing in. They are stored privately in your protected Firestore
//    account (users/{uid}/meta/vault) and never exposed in your GitHub repo.
// ============================================================================

window.SANKALP_FIREBASE_CONFIG = {
  apiKey: "AIzaSyA9YDJzuxKE6LgrtQdIVqORrYEsTOgUMPI",
  authDomain: "sankalp-tracker-dcc29.firebaseapp.com",
  projectId: "sankalp-tracker-dcc29",
  storageBucket: "sankalp-tracker-dcc29.firebasestorage.app",
  messagingSenderId: "361893589001",
  appId: "1:361893589001:web:1eeb9ddf6b8832ec8188d8"
};
