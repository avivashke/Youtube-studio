#!/usr/bin/env node
// שולח הדיווחים בוואטסאפ עבור Wan2GP Studio.
//
// מתחבר לוואטסאפ האישי שלך כ"מכשיר מקושר" (סריקת QR פעם אחת, או קוד התאמה),
// ומאפשר לפייפליין הפייתון לשלוח הודעות מהמספר שלך לעצמך דרך HTTP מקומי:
//
//   POST http://127.0.0.1:4477/send   {"text": "..."}
//
// אין כאן שום ספק בתשלום, שום חשבון Meta ושום טוקן מפתח. הכל רץ מקומית.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(HERE, '.auth');
const QR_PATH = path.join(HERE, 'qr.png');
const LOG_PATH = path.join(HERE, 'sender.log');
const PID_PATH = path.join(HERE, 'sender.pid');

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
// ברירת המחדל היא ברקוד לסריקה. בקשת קוד התאמה גורמת לוואטסאפ להפסיק לשלוח ברקודים,
// ולכן היא נשלחת רק אם מבקשים אותה מפורשות מדף החיבור (/pair) או עם WA_AUTO_PAIR=1.
const AUTO_PAIR = String(process.env.WA_AUTO_PAIR || '').trim() === '1';
let activePairPhone = AUTO_PAIR ? normalizePhone(process.env.WA_PAIR_PHONE || '') : '';

function log(...parts) {
  const line = `[${new Date().toLocaleString('he-IL')}] ${parts.join(' ')}`;
  console.log(line);
  try { fs.appendFileSync(LOG_PATH, `${line}\n`); } catch { /* ignore */ }
}

function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('9720') && digits.length >= 12 && digits.length <= 13) digits = `972${digits.slice(4)}`;
  if (digits.startsWith('0') && digits.length >= 9 && digits.length <= 10) return `972${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('5')) return `972${digits}`;
  return digits;
}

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
let pairingCode = '';
let pairingPhone = '';
let pairAttempted = false;
let pairFailures = 0;
let selfJid = '';
// הברקוד נשמר בזיכרון ומוגש משם — כך אין מרוץ קבצים והתמונה תמיד שלמה.
let qrText = '';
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
    credsPresent: fs.existsSync(path.join(AUTH_DIR, 'creds.json')),
    lastEvent: lastEventAt,
    lastError,
    uptimeSec: Math.round(process.uptime()),
    updatedAt: new Date().toISOString(),
  };
}

async function requestPairingCode() {
  if (!activePairPhone || !sock || isOpen || pairAttempted) return;
  pairAttempted = true;
  try {
    const code = await sock.requestPairingCode(activePairPhone);
    pairingCode = String(code || '').trim();
    pairingPhone = activePairPhone;
    // מרגע בקשת הקוד וואטסאפ מבטל את הברקוד — לא משאירים בדף ברקוד מת שסריקתו תיכשל.
    qrText = '';
    qrUpdatedAt = '';
    qrVersion += 1;
    log(`🔢 קוד התאמה למספר ${activePairPhone}: ${pairingCode} — הזן אותו בוואטסאפ: הגדרות → מכשירים מקושרים → קישור עם מספר טלפון.`);
  } catch (error) {
    pairAttempted = false;
    pairFailures += 1;
    log(`⚠️ בקשת קוד התאמה למספר ${activePairPhone} נכשלה (${error.message}).`);
    // ברגע שביקשנו קוד התאמה וואטסאפ מפסיק לשלוח ברקודים. אם הקוד לא נוצר,
    // חוזרים למסלול הסריקה כדי שלא ניתקע בלי שום דרך להתחבר.
    if (!qrText && pairFailures >= 2) {
      log('עובר לברקוד לסריקה (בלי קוד התאמה)…');
      await restart(false);
    }
  }
}

// מפעיל חיבור מחדש. withPair=false מנקה את מספר הטלפון כדי שוואטסאפ יחזיר ברקוד סריקה.
async function restart(withPair) {
  pairAttempted = false;
  pairingCode = '';
  pairingPhone = '';
  if (!withPair) activePairPhone = '';
  isOpen = false;
  qrText = '';
  qrVersion += 1;
  try {
    if (sock) {
      sock.ev.removeAllListeners('connection.update');
      try { sock.end(undefined); } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  sock = null;
  await connect();
}

// מוחק את תיקיית .auth ומתחבר מאפס. משתמשים בזה כשוואטסאפ לא מחזיר ברקוד בכלל
// (למשל אחרי ניסיונות חיבור קודמים שהותירו קרדנציאלס מקולקלים).
async function hardReset() {
  isOpen = false;
  qrText = '';
  qrUpdatedAt = '';
  qrVersion += 1;
  pairAttempted = false;
  pairingCode = '';
  pairingPhone = '';
  try {
    if (sock) {
      sock.ev.removeAllListeners('connection.update');
      try { sock.end(undefined); } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  sock = null;
  await new Promise((resolve) => setTimeout(resolve, 500));
  try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
  try { fs.existsSync(QR_PATH) && fs.unlinkSync(QR_PATH); } catch { /* ignore */ }
  await connect();
}

async function connect() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  connectStartedAt = Date.now();
  warnedNoQr = false;
  // חיבור חדש = אפשר לבקש קוד התאמה חדש (הקוד הקודם כבר פג תוקף).
  pairAttempted = false;
  pairingCode = '';
  pairingPhone = '';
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

  sock.ev.on('creds.update', saveCreds);
  // בקשת קוד התאמה נשלחת רק אחרי שוואטסאפ סיים את החיבור (ב־handle של הברקוד).
  // בקשה מוקדמת מדי נדחה עם Connection Closed — ואז גם אין ברקוד לסריקה.

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    lastEventAt = new Date().toISOString();
    if (qr) {
      qrText = qr;
      qrVersion += 1;
      qrUpdatedAt = new Date().toISOString();
      qrcodeTerminal.generate(qr, { small: true });
      log('📱 נוצר ברקוד חדש — פתח http://127.0.0.1:4477/ וסרוק מהטלפון: וואטסאפ → הגדרות → מכשירים מקושרים → קישור מכשיר.');
      await requestPairingCode();
    }
    if (connection === 'open') {
      isOpen = true;
      selfJid = String(sock.user?.id || '');
      pairingCode = '';
      pairingPhone = '';
      qrText = '';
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
        pairAttempted = false;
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
    if (phone.length < 10) {
      sendJson(res, 400, { ok: false, error: 'מספר טלפון לא תקין' });
      return;
    }
    activePairPhone = phone;
    pairAttempted = false;
    await requestPairingCode();
    sendJson(res, 200, { ok: true });
    return;
  }

  // הצגת ברקוד לסריקה: מפעיל חיבור מחדש בלי בקשת קוד התאמה.
  if (pathname === '/use-qr' && req.method === 'POST') {
    await restart(false);
    sendJson(res, 200, { ok: true });
    return;
  }

  // איפוס מלא: מוחק את תיקיית .auth ומתחבר מאפס — מה שמרפא התחברות תקועה בלי ברקוד.
  if (pathname === '/reset' && req.method === 'POST') {
    log('🔄 איפוס החיבור: מוחק את .auth ומתחבר מאפס כדי להציג ברקוד חדש.');
    await hardReset();
    sendJson(res, 200, { ok: true });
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

  // תמונת הברקוד נבנית מהברקוד החי שבזיכרון — תמיד שלמה ועדכנית.
  if (pathname === '/qr.png') {
    if (qrText) {
      try {
        const png = await QRCode.toBuffer(qrText, {
          type: 'png',
          width: 640,
          margin: 4,
          errorCorrectionLevel: 'M',
        });
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
        res.end(png);
        return;
      } catch (error) {
        log(`לא הצלחתי לייצר את תמונת הברקוד (${error.message}).`);
      }
    }
    if (fs.existsSync(QR_PATH)) {
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
      fs.createReadStream(QR_PATH).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('הברקוד עוד לא נוצר — השולח עדיין מתחבר. רענן בעוד כמה שניות.');
    return;
  }

  if (pathname === '/status' || pathname === '/status.json') {
    sendJson(res, 200, currentStatus());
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
    res.end('הברקוד עוד לא נוצר — השולח עדיין מתחבר. רענן בעוד כמה שניות.');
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
  log('⚠️ עברו 45 שניות בלי ברקוד. נסה בדף החיבור: "אפס חיבור והצג ברקוד חדש" (POST /reset).');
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
