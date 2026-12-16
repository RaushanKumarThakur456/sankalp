const fs = require('fs');
const path = require('path');

const androidRoot = path.join(__dirname, '..', 'android');
const resDir = path.join(androidRoot, 'app', 'src', 'main', 'res');
const rawDir = path.join(resDir, 'raw');
const drawableDir = path.join(resDir, 'drawable');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(androidRoot)) {
  console.error('Android project not found. Run "npx cap add android" first.');
  process.exit(1);
}

fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(drawableDir, { recursive: true });

// -------------------------------------------------------------------------
// 1. Monochrome white-on-transparent status bar notification icon (avoids grey square on Android 8+)
// -------------------------------------------------------------------------
const statIconXml = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,2L18,12L12,22L6,12L12,2ZM12,6.2L8.6,12L12,17.8L15.4,12L12,6.2Z" />
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,10.2A1.8,1.8 0 1,0 12,13.8A1.8,1.8 0 1,0 12,10.2Z" />
</vector>
`;
fs.writeFileSync(path.join(drawableDir, 'ic_stat_sankalp.xml'), statIconXml, 'utf8');

// -------------------------------------------------------------------------
// 2. Synthesize 4 distinct 10-second WAV alarm ringtones
// -------------------------------------------------------------------------
function writeWav(filePath, sampleRate, samplesFloat) {
  const numSamples = samplesFloat.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samplesFloat[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buffer);
}

function generateStudyDoneWav(filePath) {
  const sr = 22050, duration = 10.0, total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < total; i++) {
    const t = i / sr, cycle = t % 2.0;
    let val = 0;
    for (let n = 0; n < notes.length; n++) {
      const start = n * 0.28;
      if (cycle >= start) {
        const dt = cycle - start;
        const env = Math.min(1, dt / 0.015) * Math.exp(-dt * 2.8);
        const f = notes[n];
        val += env * (0.55 * Math.sin(2 * Math.PI * f * dt) + 0.25 * Math.sin(2 * Math.PI * f * 2 * dt));
      }
    }
    const tail = t > 9.4 ? (10.0 - t) / 0.6 : 1.0;
    out[i] = val * 0.45 * tail;
  }
  writeWav(filePath, sr, out);
}

function generateRestDoneWav(filePath) {
  const sr = 22050, duration = 10.0, total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / sr, cycle = t % 1.25;
    let val = 0;
    if (cycle < 0.28) {
      const env = Math.min(1, cycle / 0.01) * Math.exp(-cycle * 6.5);
      val += env * (0.6 * Math.sin(2 * Math.PI * 880 * cycle) + 0.35 * Math.sin(2 * Math.PI * 1318.51 * cycle));
    }
    if (cycle >= 0.30 && cycle < 0.68) {
      const dt = cycle - 0.30;
      const env = Math.min(1, dt / 0.01) * Math.exp(-dt * 5.2);
      val += env * (0.6 * Math.sin(2 * Math.PI * 1174.66 * dt) + 0.32 * Math.sin(2 * Math.PI * 1760 * dt));
    }
    const tail = t > 9.5 ? (10.0 - t) / 0.5 : 1.0;
    out[i] = val * 0.54 * tail;
  }
  writeWav(filePath, sr, out);
}

function generateSleepAlarmWav(filePath) {
  const sr = 22050, duration = 10.0, total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  const notes = [392.0, 329.63, 261.63];
  for (let i = 0; i < total; i++) {
    const t = i / sr, cycle = t % 2.5;
    let val = 0;
    for (let n = 0; n < notes.length; n++) {
      const start = n * 0.48;
      if (cycle >= start) {
        const dt = cycle - start;
        const env = Math.min(1, dt / 0.025) * Math.exp(-dt * 2.1);
        const f = notes[n];
        val += env * (0.65 * Math.sin(2 * Math.PI * f * dt) + 0.22 * Math.sin(2 * Math.PI * f * 1.5 * dt));
      }
    }
    const tail = t > 9.3 ? (10.0 - t) / 0.7 : 1.0;
    out[i] = val * 0.48 * tail;
  }
  writeWav(filePath, sr, out);
}

function generateWakeAlarmWav(filePath) {
  const sr = 22050, duration = 10.0, total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / sr, cycle = t % 1.0;
    let val = 0;
    const pulses = [[0.0, 0.16, 1046.5], [0.20, 0.36, 1318.51], [0.40, 0.62, 1567.98]];
    for (const [s, e, f] of pulses) {
      if (cycle >= s && cycle < e) {
        const dt = cycle - s;
        const env = Math.min(1, dt / 0.008) * Math.exp(-dt * 4.0);
        val += env * (0.62 * Math.sin(2 * Math.PI * f * dt) + 0.30 * Math.sin(2 * Math.PI * f * 2 * dt));
      }
    }
    const tail = t > 9.6 ? (10.0 - t) / 0.4 : 1.0;
    out[i] = val * 0.64 * tail;
  }
  writeWav(filePath, sr, out);
}

generateStudyDoneWav(path.join(rawDir, 'study_done.wav'));
generateRestDoneWav(path.join(rawDir, 'rest_done.wav'));
generateSleepAlarmWav(path.join(rawDir, 'sleep_alarm.wav'));
generateWakeAlarmWav(path.join(rawDir, 'wake_alarm.wav'));

// -------------------------------------------------------------------------
// 3. Security-harden AndroidManifest.xml (HTTPS-only, allowBackup=false, exact alarms + camera/mic)
// -------------------------------------------------------------------------
let manifest = fs.readFileSync(manifestPath, 'utf8');
const requiredPermissions = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.WAKE_LOCK',
  'android.permission.VIBRATE',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.CAMERA',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS'
];

let insertBlock = '';
for (const perm of requiredPermissions) {
  if (!manifest.includes(perm)) {
    insertBlock += `    <uses-permission android:name="${perm}" />\n`;
  }
}
if (insertBlock) {
  manifest = manifest.replace('<application', `${insertBlock}\n    <application`);
}

// Enforce allowBackup="false" (blocks ADB extraction of local auth/data)
if (manifest.includes('android:allowBackup="true"')) {
  manifest = manifest.replace('android:allowBackup="true"', 'android:allowBackup="false"');
} else if (!manifest.includes('android:allowBackup=')) {
  manifest = manifest.replace('<application', '<application\n        android:allowBackup="false"');
}

// Enforce usesCleartextTraffic="false" (strict HTTPS-only; prevents MITM downgrade)
if (manifest.includes('android:usesCleartextTraffic="true"')) {
  manifest = manifest.replace('android:usesCleartextTraffic="true"', 'android:usesCleartextTraffic="false"');
} else if (!manifest.includes('android:usesCleartextTraffic=')) {
  manifest = manifest.replace('<application', '<application\n        android:usesCleartextTraffic="false"');
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Hardened AndroidManifest.xml (allowBackup=false, usesCleartextTraffic=false, exact alarms, camera/mic).');

// -------------------------------------------------------------------------
// 4. Copy custom golden launcher icons
// -------------------------------------------------------------------------
const iconSrc = path.join(__dirname, '..', 'www', 'icon-512.png');
const iconSmallSrc = path.join(__dirname, '..', 'www', 'icon-192.png');
const mipmapFolders = [
  { dir: 'mipmap-mdpi', src: iconSmallSrc },
  { dir: 'mipmap-hdpi', src: iconSmallSrc },
  { dir: 'mipmap-xhdpi', src: iconSmallSrc },
  { dir: 'mipmap-xxhdpi', src: iconSrc },
  { dir: 'mipmap-xxxhdpi', src: iconSrc }
];
for (const item of mipmapFolders) {
  const targetDir = path.join(resDir, item.dir);
  if (fs.existsSync(targetDir) && fs.existsSync(item.src)) {
    fs.copyFileSync(item.src, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(item.src, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(item.src, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}
const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
if (fs.existsSync(anydpiDir)) fs.rmSync(anydpiDir, { recursive: true, force: true });
console.log('Updated Android icons & monochrome notification drawable.');
