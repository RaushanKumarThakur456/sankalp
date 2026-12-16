// ============================================================================
// SANKALP — HARDENED PERSONAL GOOGLE DRIVE VIDEO BRIDGE (Google Apps Script)
// ============================================================================
// SECURITY LAYERS BUILT IN:
//  1. Constant-time SHARED_SECRET verification (never committed to GitHub!)
//  2. Live Firebase ID Token verification via Google Identity Toolkit confirming
//     the caller is logged in as your exact ALLOWED_EMAIL
//  3. Strict Folder Confinement: "fetch" ONLY serves video files stored inside
//     your "Sankalp Videos" folder — never any other file in your Google Drive
//  4. Strict Video MIME whitelist (video/webm, video/mp4) & 25 MB hard size cap
//  5. All uploaded clips stay 100% PRIVATE (never shared publicly)
//
// SETUP (2 minutes):
//  1. Open https://script.google.com -> New project -> name "Sankalp Drive Bridge"
//  2. Paste this entire file.
//  3. Fill in the 3 constants below:
//       - SHARED_SECRET: invent a strong 16+ char passphrase
//       - ALLOWED_EMAIL: the exact Email you use to sign into Sankalp Firebase Auth
//       - FIREBASE_WEB_API_KEY: your Firebase project's apiKey (for token verification)
//  4. Deploy -> New deployment -> Web app -> Execute as: "Me", Who has access: "Anyone"
//  5. Copy the Web app URL, open Sankalp on your Laptop/Phone, Sign In, and paste
//     the URL + SHARED_SECRET inside Settings -> Private Google Drive Vault.
//     (NEVER commit the URL or SHARED_SECRET to GitHub!)
// ============================================================================

const SHARED_SECRET = "CHANGE_TO_A_STRONG_16_CHAR_SECRET";
const ALLOWED_EMAIL = "YOUR_SANKALP_LOGIN_EMAIL@example.com";
const FIREBASE_WEB_API_KEY = "PASTE_YOUR_FIREBASE_API_KEY_HERE";

const ROOT_FOLDER_NAME = "Sankalp Videos";
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB hard cap for 90s clip

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Constant-time string comparison to resist timing attacks
function safeEqual_(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (a.length !== b.length || a.length === 0) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Verify caller's live Firebase ID Token against Google Identity Toolkit
function verifyFirebaseToken_(idToken) {
  if (!FIREBASE_WEB_API_KEY || FIREBASE_WEB_API_KEY === "PASTE_YOUR_FIREBASE_API_KEY_HERE") {
    return { ok: false, error: "Server misconfigured: set FIREBASE_WEB_API_KEY in Apps Script." };
  }
  if (!ALLOWED_EMAIL || ALLOWED_EMAIL === "YOUR_SANKALP_LOGIN_EMAIL@example.com") {
    return { ok: false, error: "Server misconfigured: set ALLOWED_EMAIL in Apps Script." };
  }
  if (!idToken || typeof idToken !== "string" || idToken.length < 50) {
    return { ok: false, error: "Missing Firebase authentication token." };
  }

  var url = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_WEB_API_KEY);
  var resp = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ idToken: idToken }),
    muteHttpExceptions: true
  });

  if (resp.getResponseCode() !== 200) {
    return { ok: false, error: "Invalid or expired Firebase session token." };
  }
  var data = JSON.parse(resp.getContentText());
  if (!data || !data.users || !data.users.length) {
    return { ok: false, error: "Firebase user not found." };
  }
  var email = String(data.users[0].email || "").toLowerCase();
  if (email !== String(ALLOWED_EMAIL).toLowerCase()) {
    return { ok: false, error: "Forbidden: account not authorized for this Drive vault." };
  }
  return { ok: true, uid: data.users[0].localId, email: email };
}

function getOrCreateFolder_(parent, name) {
  var iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

// Strictly ensure fileId lives inside "Sankalp Videos" (blocks arbitrary Drive access)
function isInsideSankalpRoot_(file) {
  var rootIter = DriveApp.getRootFolder().getFoldersByName(ROOT_FOLDER_NAME);
  if (!rootIter.hasNext()) return false;
  var sankalpRootId = rootIter.next().getId();

  var parents = file.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (parent.getId() === sankalpRootId) return true;
    var grandParents = parent.getParents();
    while (grandParents.hasNext()) {
      if (grandParents.next().getId() === sankalpRootId) return true;
    }
  }
  return false;
}

function doGet() {
  return jsonOutput_({ ok: true, service: "Sankalp Hardened Drive Bridge", status: "online" });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOutput_({ ok: false, error: "Empty request body" });
    }
    if (!SHARED_SECRET || SHARED_SECRET === "CHANGE_TO_A_STRONG_16_CHAR_SECRET" || SHARED_SECRET.length < 12) {
      return jsonOutput_({ ok: false, error: "Server misconfigured: set a 12+ char SHARED_SECRET." });
    }

    var payload = JSON.parse(e.postData.contents);
    if (!payload || !safeEqual_(payload.secret, SHARED_SECRET)) {
      return jsonOutput_({ ok: false, error: "Unauthorized" });
    }

    // Layer 2: Verify live Firebase ID Token belongs to ALLOWED_EMAIL
    var authCheck = verifyFirebaseToken_(payload.idToken);
    if (!authCheck.ok) {
      return jsonOutput_({ ok: false, error: authCheck.error });
    }

    var action = String(payload.action || "");

    // ACTION 0: PING / VERIFY VAULT CONNECTION
    if (action === "ping") {
      return jsonOutput_({ ok: true, verifiedEmail: authCheck.email });
    }

    // ACTION 1: UPLOAD VIDEO PRIVATELY INTO "Sankalp Videos/YYYY-MM/"
    if (action === "upload") {
      var dateKey = String(payload.dateKey || "");
      var slot = String(payload.slot || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return jsonOutput_({ ok: false, error: "Invalid dateKey format" });
      }
      if (slot !== "morning" && slot !== "night") {
        return jsonOutput_({ ok: false, error: "Invalid video slot" });
      }

      var rawMime = String(payload.mimeType || "video/webm").toLowerCase();
      var baseMime = rawMime.split(";")[0].trim();
      if (baseMime !== "video/webm" && baseMime !== "video/mp4") {
        return jsonOutput_({ ok: false, error: "Only video/webm or video/mp4 allowed" });
      }
      if (!payload.base64 || typeof payload.base64 !== "string") {
        return jsonOutput_({ ok: false, error: "Missing video payload" });
      }
      if (payload.base64.length > MAX_UPLOAD_BYTES * 1.4) {
        return jsonOutput_({ ok: false, error: "Video exceeds 25 MB limit" });
      }

      var bytes = Utilities.base64Decode(payload.base64);
      if (bytes.length > MAX_UPLOAD_BYTES) {
        return jsonOutput_({ ok: false, error: "Decoded video exceeds 25 MB limit" });
      }

      var ext = baseMime === "video/mp4" ? "mp4" : "webm";
      var fileName = "Sankalp_" + dateKey + "_" + slot + "." + ext;
      var blob = Utilities.newBlob(bytes, baseMime, fileName);

      var rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
      var monthFolder = getOrCreateFolder_(rootFolder, dateKey.substring(0, 7));

      // Prevent silent overwrite of an already-locked clip for the same date+slot
      var existing = monthFolder.getFilesByName(fileName);
      if (existing.hasNext()) {
        var existingFile = existing.next();
        return jsonOutput_({
          ok: true,
          fileId: existingFile.getId(),
          fileName: existingFile.getName(),
          sizeBytes: existingFile.getSize(),
          viewUrl: "https://drive.google.com/file/d/" + existingFile.getId() + "/view"
        });
      }

      var file = monthFolder.createFile(blob);
      var fileId = file.getId();

      return jsonOutput_({
        ok: true,
        fileId: fileId,
        fileName: file.getName(),
        sizeBytes: file.getSize(),
        viewUrl: "https://drive.google.com/file/d/" + fileId + "/view"
      });
    }

    // ACTION 2: CONFINED PRIVATE FETCH (ONLY FILES INSIDE "Sankalp Videos")
    if (action === "fetch") {
      var reqFileId = String(payload.fileId || "").trim();
      if (!/^[a-zA-Z0-9_-]{10,120}$/.test(reqFileId)) {
        return jsonOutput_({ ok: false, error: "Invalid fileId" });
      }
      var targetFile = DriveApp.getFileById(reqFileId);
      if (!isInsideSankalpRoot_(targetFile)) {
        return jsonOutput_({ ok: false, error: "Access denied: file outside Sankalp Videos" });
      }
      var fMime = String(targetFile.getMimeType() || "").toLowerCase();
      if (fMime.indexOf("video/") !== 0) {
        return jsonOutput_({ ok: false, error: "Access denied: non-video file" });
      }
      var targetBlob = targetFile.getBlob();
      return jsonOutput_({
        ok: true,
        fileId: reqFileId,
        mimeType: fMime,
        base64: Utilities.base64Encode(targetBlob.getBytes())
      });
    }

    return jsonOutput_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOutput_({ ok: false, error: "Bridge error: " + String(err.message || err) });
  }
}
