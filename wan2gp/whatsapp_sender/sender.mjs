#!/usr/bin/env node
// שולח הדיווחים בוואטסאפ עבור Wan2GP Studio.
//
// מתחבר לוואטסאפ האישי שלך כ"מכשיר מקושר" (סריקת QR פעם אחת), ומאפשר לפייפליין
// הפייתון לשלוח הודעות מהמספר שלך לעצמך דרך HTTP מקומי:
//
//   POST http://127.0.0.1:4477/send   {"text": "..."}
//
// אין כאן שום ספק בתשלום, שום חשבון Meta ושום טוקן מפתח. הכל רץ מקומית.
//
// שכבת החיבור כאן מועתקת בכוונה מהמימוש שעובד ב-lamdaa (sender/bot.mjs):
// סוקט אחד שנשאר פתוח לכל אורך החיים, הברקוד נשמר ל-qr.png, ובקשת קוד התאמה
// אינה מפרקת את החיבור. פירוק/בנייה של הסוקט בכל שינוי הוא מה שמנע ברקוד ב-Windows.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(HERE, '.auth');
const QR_PATH = path.join(HERE, 'qr.png');
const LOG_PATH = path.join(HERE, 'sender.log');
const PID_PATH = path.join(HERE, 'sender.pid');
const PAIR_PHONE_FILE = path.join(HERE, 'pair-phone.txt');

function loadEnvFile() {
  const file = path.join(HERE, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvFile();

const PORT = Number(process.env.WA_SEND_PORT) || 4477;
const HOST = '127.0.0.1'; // מאזין רק למקומי — לא נגיש מהרשת
const TOKEN = String(process.env.WA_SEND_TOKEN || '').trim();

// ברירת המחדל היא ברקוד לסריקה. בקשת קוד התאמה היא אופט-אין מפורשת,
// כי היא מבטלת את הברקוד בוואטסאפ.
const AUTO_PAIR = String(process.env.WA_AUTO_PAIR || '').trim() === '1';

function log(...parts) {
  const line = `[${new Date().toLocaleString('he-IL')}] ${parts.join(' ')}`;
  console.log(line);
  try { fs.appendFileSync(LOG_PATH, `${line}\n`); } catch { /* ignore */ }
}

// מנרמל מספר לחיבור לפי קוד התאמה (כמו "קישור עם מספר טלפון" בוואטסאפ).
function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('9720') && digits.length >= 12 && digits.length <= 13) digits = `972${digits.slice(4)}`;
  if (digits.startsWith('0')) digits = `972${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('5')) digits = `972${digits}`;
  return digits.length >= 10 ? digits : '';
}

let activePairPhone = AUTO_PAIR ? normalizePhone(process.env.WA_PAIR_PHONE || '') : '';

// --- תיקון הפלטפורמה של Baileys בזמן ריצה -------------------------------------
// וואטסאפ דוחה חיבור עם פלטפורמת WEB ומחזיר 405 "Connection Failure" עוד לפני
// יצירת הברקוד. patch-baileys.mjs מתקן את זה דרך postinstall, אבל npm לא תמיד
// מריץ סקריפטים (למשל עם --ignore-scripts או כשמדיניות ה-npm חוסמת אותם).
// לכן מיישמים את אותו תיקון כאן, לפני טעינת החבילה. אם הוא כבר מיושם — מדלגים.
const VALIDATE_PATH = path.join(HERE, 'node_modules', '@whiskeysockets', 'baileys', 'lib', 'Utils', 'validate-connection.js');
let baileysPatched = null;
function ensureBaileysPatched() {
  try {
    if (!fs.existsSync(VALIDATE_PATH)) { baileysPatched = false; return; }
    const source = fs.readFileSync(VALIDATE_PATH, 'utf8');
    if (source.includes('Platform.MACOS,')) { baileysPatched = true; return; }
    const patched = source.replace('proto.ClientPayload.UserAgent.Platform.WEB,', 'proto.ClientPayload.UserAgent.Platform.MACOS,');
    if (patched === source) {
      baileysPatched = false;
      log('⚠️ לא הצלחתי ליישם את תיקון הפלטפורמה (405) — ייתכן שגרסת Baileys השתנתה.');
      return;
    }
    fs.writeFileSync(VALIDATE_PATH, patched);
    baileysPatched = true;
    log('🔧 יישמתי בזמן ריצה את תיקון הפלטפורמה של Baileys (MACOS) — מונע ניתוק 405 לפני ברקוד.');
  } catch (error) {
    baileysPatched = false;
    log(`⚠️ יישום תיקון Baileys נכשל: ${error.message}`);
  }
}
ensureBaileysPatched();

const baileys = await import('@whiskeysockets/baileys');
const makeWASocket = baileys.default?.default ?? baileys.default ?? baileys.makeWASocket;
const useMultiFileAuthState = baileys.useMultiFileAuthState ?? baileys.default?.useMultiFileAuthState;
const DisconnectReason = baileys.DisconnectReason ?? baileys.default?.DisconnectReason;
const fetchLatestBaileysVersion = baileys.fetchLatestBaileysVersion ?? baileys.default?.fetchLatestBaileysVersion;
const Browsers = baileys.Browsers ?? baileys.default?.Browsers;

if (typeof makeWASocket !== 'function') {
  console.error('לא נמצאה הפונקציה makeWASocket בחבילת Baileys — הרץ npm install בתיקיית wan2gp/whatsapp_sender.');
  process.exit(1);
}

// גרסת וואטסאפ ווב עדכנית — גרסה ישנה גורמת לניתוק 405 מיד אחרי הסריקה.
let WA_VERSION;
try {
  const latest = await fetchLatestBaileysVersion();
  if (latest?.version) {
    WA_VERSION = latest.version;
    log(`גרסת וואטסאפ ווב: ${WA_VERSION.join('.')}`);
  }
} catch (error) {
  log(`לא הצלחתי לבדוק גרסת וואטסאפ ווב (${error.message}) — ממשיך עם ברירת המחדל.`);
}

const qrcodeTerminal = (await import('qrcode-terminal')).default;
const QRCode = (await import('qrcode')).default;

// מדכא לוגים טכניים של הספרייה; רק ההודעות שלנו מודפסות.
const silentLogger = {
  level: 'silent',
  child() { return this; },
  trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {},
};

let sock = null;
let isOpen = false;
let selfJid = '';
let pairingCode = '';
let pairingPhone = '';
let pairRequestedFor = '';
let pairAttempts = 0;
let lastPairAttemptAt = 0;
// הברקוד נשמר גם בזיכרון (מוגש מיד, בלי תלות בקובץ שנכתב) וגם בקובץ qr.png.
let qrText = '';
let qrPng = null;
let qrVersion = 0;
let qrUpdatedAt = '';
let connectStartedAt = Date.now();
let lastEventAt = '';
let lastError = '';
let warnedNoQr = false;

function currentStatus() {
  return {
    status: isOpen ? 'connected' : 'waiting',
    phone: selfJid ? selfJid.split('@')[0].split(':')[0] : '',
    pairCode: pairingCode,
    pairPhone: pairingPhone,
    qrAvailable: Boolean(qrText),
    qrVersion,
    qrUpdatedAt,
    autoPair: AUTO_PAIR,
    baileysPatched,
    credsPresent: fs.existsSync(path.join(AUTH_DIR, 'creds.json')),
    lastEvent: lastEventAt,
    lastError,
    uptimeSec: Math.round(process.uptime()),
    updatedAt: new Date().toISOString(),
  };
}

// מבקש מוואטסאפ קוד התאמה בן 8 תווים. לא מפרקים את הסוקט בשביל זה —
// בדיוק כמו ב-lamdaa, בקשת קוד לא אמורה להרוג את זרימת הברקוד.
async function requestPairingCode() {
  const phone = activePairPhone;
  if (!phone || !sock || isOpen) return;
  if (pairRequestedFor === phone) return;
  // לא מציפים את וואטסאפ בבקשות קוד — ניסיון אחד ל-45 שניות, ועד 3 ניסיונות למספר.
  if (Date.now() - lastPairAttemptAt < 45_000) return;
  if (pairAttempts >= 3) {
    activePairPhone = '';
    log('⚠️ לא הצלחתי לקבל קוד התאמה למספר הזה — חוזר לברקוד. בדוק שהמספר תקין ונסה שוב מהדף.');
    return;
  }
  lastPairAttemptAt = Date.now();
  pairAttempts += 1;
  pairRequestedFor = phone;
  try {
    const code = await sock.requestPairingCode(phone);
    const pretty = String(code || '').trim();
    if (!pretty) throw new Error('וואטסאפ לא החזיר קוד');
    pairAttempts = 0;
    pairingCode = pretty;
    pairingPhone = phone;
    log(`🔢 קוד התאמה למספר ${phone}: ${pretty} — הזן אותו בוואטסאפ: הגדרות → מכשירים מקושרים → קישור עם מספר טלפון.`);
  } catch (error) {
    pairRequestedFor = '';
    log(`⚠️ בקשת קוד התאמה למספר ${phone} נכשלה (${error.message}) — מנסה שוב בסבב הבא.`);
  }
}

// "נתק וחבר מחדש": מנתקים, מוחקים את .auth ומתחברים מאפס כדי לקבל ברקוד חדש.
// זו הדרך היחידה לפרק חיבור — אף פעם לא עושים את זה אוטומטית בזמן ברקוד.
async function forceReconnect(reason) {
  log(`🔄 ${reason} — מנתק, מוחק את .auth ומתחבר מחדש כדי להציג ברקוד חדש…`);
  try { if (sock) await sock.logout(); } catch { /* ignore */ }
  try { sock?.ev?.removeAllListeners?.('connection.update'); } catch { /* ignore */ }
  try { if (sock?.ws) sock.ws.close(); } catch { /* ignore */ }
  sock = null;
  isOpen = false;
  qrText = '';
  qrPng = null;
  qrUpdatedAt = '';
  qrVersion += 1;
  pairingCode = '';
  pairingPhone = '';
  pairRequestedFor = '';
  pairAttempts = 0;
  activePairPhone = '';
  try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
  try { fs.existsSync(QR_PATH) && fs.unlinkSync(QR_PATH); } catch { /* ignore */ }
  setTimeout(() => connect().catch((error) => log('שגיאה בהתחברות מחדש:', error.message)), 1500);
}

async function connect() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  connectStartedAt = Date.now();
  warnedNoQr = false;
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  sock = makeWASocket({
    auth: state,
    ...(WA_VERSION ? { version: WA_VERSION } : {}),
    logger: silentLogger,
    printQRInTerminal: false,
    // פלטפורמת macOS נדרשת — עם WEB וואטסאפ מחזיר 405 לפני יצירת ברקוד.
    browser: Browsers.macOS('Desktop'),
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  pairRequestedFor = '';
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    lastEventAt = new Date().toISOString();

    if (qr) {
      qrText = qr;
      qrUpdatedAt = lastEventAt;
      qrVersion += 1;
      qrcodeTerminal.generate(qr, { small: true });
      try {
        const png = await QRCode.toBuffer(qr, {
          type: 'png',
          width: 640,
          margin: 4,
          errorCorrectionLevel: 'M',
        });
        qrPng = png;
        // כתיבה אטומית: קודם קובץ זמני ואז rename, כדי שאף אחד לא יקרא תמונה חצי כתובה.
        fs.writeFileSync(`${QR_PATH}.tmp`, png);
        fs.renameSync(`${QR_PATH}.tmp`, QR_PATH);
        log('📱 נוצר ברקוד חדש — פתח http://127.0.0.1:4477/ וסרוק מהטלפון: וואטסאפ → הגדרות → מכשירים מקושרים → קישור מכשיר.');
      } catch (error) {
        log(`לא הצלחתי לשמור את הברקוד לתמונה (${error.message}) — הברקוד עדיין מוצג בדף.`);
      }
      // אם ביקשו במפורש חיבור לפי מספר — מבקשים קוד התאמה (בלי לפרק את החיבור).
      if (activePairPhone) await requestPairingCode();
    }

    if (connection === 'open') {
      isOpen = true;
      selfJid = String(sock.user?.id || '');
      pairingCode = '';
      pairingPhone = '';
      pairRequestedFor = '';
      activePairPhone = '';
      qrText = '';
      qrPng = null;
      qrVersion += 1;
      log(`✅ הוואטסאפ מחובר (${selfJid}). ההודעות יישלחו מהמספר הזה אל עצמו.`);
      try { fs.existsSync(QR_PATH) && fs.unlinkSync(QR_PATH); } catch { /* ignore */ }
    }

    if (connection === 'close') {
      isOpen = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      lastError = String(lastDisconnect?.error?.message || statusCode || 'ללא הודעה');
      const loggedOut = statusCode === DisconnectReason?.loggedOut || statusCode === 401;
      if (loggedOut) {
        log('❌ החיבור בוטל מהטלפון (המכשיר הוסר מהמכשירים המקושרים). מפעיל מחדש כדי להציג QR חדש…');
        try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
        pairRequestedFor = '';
        setTimeout(() => connect().catch((error) => log('שגיאה בהתחברות:', error.message)), 3000);
      } else {
        log(`⚠️ החיבור נותק (${statusCode ?? 'ללא קוד'}) — מתחבר שוב בעוד 5 שניות…`);
        setTimeout(() => connect().catch((error) => log('שגיאה בהתחברות חוזרת:', error.message)), 5000);
      }
    }
  });
}

// שליחה למספר של עצמך — ההודעה מופיעה בצ'אט "הודעה לעצמך" (Message yourself).
async function sendToSelf(text) {
  if (!isOpen || !sock) throw new Error('not-connected');
  const target = selfJid.includes('@') ? `${selfJid.split('@')[0].split(':')[0]}@s.whatsapp.net` : '';
  if (!target) throw new Error('no-self-jid');
  // ניסיון שני קצר — מכסה את המקרה שבו החיבור נופל בדיוק בזמן השליחה.
  try {
    await sock.sendMessage(target, { text: String(text) });
  } catch (error) {
    log(`שליחה נכשלה (${error.message}) — מנסה שוב בעוד 3 שניות.`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    if (!isOpen) throw new Error('not-connected');
    await sock.sendMessage(target, { text: String(text) });
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) req.destroy();
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function readPairPhoneFile() {
  try {
    if (!fs.existsSync(PAIR_PHONE_FILE)) return '';
    const value = normalizePhone(fs.readFileSync(PAIR_PHONE_FILE, 'utf8'));
    fs.rmSync(PAIR_PHONE_FILE, { force: true });
    return value;
  } catch {
    return '';
  }
}

const FILES = {
  '/': { file: 'qr.html', type: 'text/html; charset=utf-8' },
  '/qr.html': { file: 'qr.html', type: 'text/html; charset=utf-8' },
};

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${HOST}`).pathname;

  // חיבור לפי מספר טלפון מתוך דף החיבור המקומי.
  if (pathname === '/pair' && req.method === 'POST') {
    let phone = '';
    try { phone = normalizePhone(JSON.parse((await readBody(req)) || '{}').phone || ''); } catch { /* ignore */ }
    if (!phone) {
      sendJson(res, 400, { ok: false, error: 'מספר טלפון לא תקין' });
      return;
    }
    activePairPhone = phone;
    pairRequestedFor = '';
    pairAttempts = 0;
    lastPairAttemptAt = 0;
    log(`📥 התקבלה בקשה לחבר את המספר ${phone} בקוד התאמה.`);
    await requestPairingCode();
    sendJson(res, 200, { ok: true });
    return;
  }

  // "נתק וחבר מחדש" — ברקוד חדש לגמרי (מוחק .auth). משמש גם את /use-qr הישן.
  if ((pathname === '/reset' || pathname === '/use-qr') && req.method === 'POST') {
    await forceReconnect('התקבלה בקשה מהדף להציג ברקוד חדש');
    sendJson(res, 200, { ok: true });
    return;
  }

  // תמונת הברקוד: מהזיכרון אם קיים (תמיד שלם ועדכני), אחרת מהקובץ.
  if (pathname === '/qr.png') {
    const headers = { 'Content-Type': 'image/png', 'Cache-Control': 'no-store, no-cache, must-revalidate' };
    if (qrPng) {
      res.writeHead(200, headers);
      res.end(qrPng);
      return;
    }
    if (fs.existsSync(QR_PATH)) {
      res.writeHead(200, headers);
      fs.createReadStream(QR_PATH).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('הברקוד עוד לא נוצר — השולח עדיין מתחבר. רענן בעוד כמה שניות.');
    return;
  }

  if (pathname === '/status' || pathname === '/status.json') {
    sendJson(res, 200, currentStatus());
    return;
  }

  // יומן אבחון לקריאה מהדף — מצב חיבור + 120 השורות האחרונות מהיומן.
  if (pathname === '/diag') {
    let tail = '(אין יומן עדיין)';
    try {
      const lines = fs.readFileSync(LOG_PATH, 'utf8').trimEnd().split('\n');
      tail = lines.slice(-120).join('\n');
    } catch { /* ignore */ }
    const info = [
      `node: ${process.version}`,
      `platform: ${process.platform}`,
      `port: ${PORT}`,
      `autoPair: ${AUTO_PAIR}`,
      `pairPhone: ${activePairPhone || '(לא נקבע)'}`,
      `qrAvailable: ${Boolean(qrText)}`,
      `pairCode: ${pairingCode || '(אין)'}`,
      `baileysPatched: ${baileysPatched}`,
      `credsPresent: ${fs.existsSync(path.join(AUTH_DIR, 'creds.json'))}`,
      `waVersion: ${WA_VERSION ? WA_VERSION.join('.') : '(ברירת מחדל)'}`,
      `lastEvent: ${lastEventAt || '(עוד לא)'}`,
      `lastError: ${lastError || '(אין)'}`,
      '',
      tail,
    ].join('\n');
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(info);
    return;
  }

  if (pathname === '/send' && req.method === 'POST') {
    if (TOKEN && req.headers['x-token'] !== TOKEN) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' });
      return;
    }
    let text = '';
    try {
      text = String(JSON.parse((await readBody(req)) || '{}').text || '');
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid-json' });
      return;
    }
    if (!text.trim()) {
      sendJson(res, 400, { ok: false, error: 'empty-text' });
      return;
    }
    try {
      await sendToSelf(text);
      log(`📤 נשלח דיווח בוואטסאפ (${text.length} תווים).`);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      log(`⚠️ שליחת הדיווח נכשלה: ${error.message}`);
      sendJson(res, 503, { ok: false, error: error.message });
    }
    return;
  }

  const entry = FILES[pathname];
  if (!entry) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  const filePath = path.join(HERE, entry.file);
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('השולח עדיין מתחבר — רענן בעוד כמה שניות.');
    return;
  }
  res.writeHead(200, { 'Content-Type': entry.type, 'Cache-Control': 'no-store, no-cache, must-revalidate' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  log(`דף החיבור: http://${HOST}:${PORT}/ · נקודת שליחה: POST http://${HOST}:${PORT}/send`);
});

// שומר סף: אם עוברות 45 שניות בלי ברקוד ובלי חיבור, אומרים את זה ביומן במקום להישאר שקטים.
setInterval(() => {
  if (isOpen || qrText || warnedNoQr) return;
  if (Date.now() - connectStartedAt < 45000) return;
  warnedNoQr = true;
  log('⚠️ עברו 45 שניות בלי ברקוד. בדף החיבור לחץ "אפס חיבור והצג ברקוד חדש" (POST /reset) ובדוק את /diag.');
}, 5000).unref?.();

// מספר טלפון שנכתב לקובץ pair-phone.txt (בעיקר לצורך תאימות ובדיקות).
setInterval(() => {
  const fromFile = readPairPhoneFile();
  if (!fromFile) {
    if (activePairPhone && !isOpen) requestPairingCode().catch(() => {});
    return;
  }
  activePairPhone = fromFile;
  pairRequestedFor = '';
  pairAttempts = 0;
  lastPairAttemptAt = 0;
  log(`📥 התקבל מספר לחיבור מקומי: ${fromFile}`);
  requestPairingCode().catch(() => {});
}, 5000).unref?.();

function removePidFile() {
  try {
    if (fs.existsSync(PID_PATH) && Number(fs.readFileSync(PID_PATH, 'utf8')) === process.pid) {
      fs.rmSync(PID_PATH, { force: true });
    }
  } catch { /* ignore */ }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    log('השולח נעצר.');
    removePidFile();
    process.exit(0);
  });
}

try { fs.writeFileSync(PID_PATH, `${process.pid}\n`); } catch { /* ignore */ }

log(`מתחבר לוואטסאפ… (פורט ${PORT}${activePairPhone ? `, חיבור לפי מספר ${activePairPhone}` : ''})`);
await connect();
