#!/usr/bin/env node
// תיקון ל-Baileys: וואטסאפ דוחה חיבור עם פלטפורמת WEB ומחזיר 405 "Connection Failure"
// עוד לפני יצירת ה-QR. הפתרון הוא להציג את הפלטפורמה כ-MACOS.
// הסקריפט רץ אוטומטית אחרי npm install (postinstall).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(HERE, 'node_modules', '@whiskeysockets', 'baileys', 'lib', 'Utils', 'validate-connection.js');

if (!fs.existsSync(target)) {
  console.log('patch-baileys: לא נמצאה חבילת Baileys — מדלג.');
  process.exit(0);
}

const source = fs.readFileSync(target, 'utf8');
const patched = source.replace(
  'proto.ClientPayload.UserAgent.Platform.WEB,',
  'proto.ClientPayload.UserAgent.Platform.MACOS,'
);

if (source === patched) {
  console.log('patch-baileys: התיקון כבר מיושם.');
  process.exit(0);
}

fs.writeFileSync(target, patched);
console.log('patch-baileys: הפלטפורמה שונתה ל-MACOS (תיקון 405).');
