# מדריך הפעלה מלא — Wan2GP Studio Daily Autopilot (עברית)

מסמך זה מרכז את **כל** הפעולות והחשבונות הדרושים כדי שהפייפליין היומי יעבוד מקצה לקצה:
יצירת סקריפטים → רינדור MP4 → העלאה ל-YouTube → דיווח בוואטסאפ/טלגרם. עלות: **$0**.

---

## 0. למה CallMeBot לא עבד

המספר `+34 644 71 98 38` שקודד בקוד **אינו פעיל יותר**, ולכן וואטסאפ מציג "הזמנה" — אין מאחוריו חשבון וואטסאפ.
CallMeBot מחליף מספרים כל כמה חודשים, ובאתר שלו כרגע כתוב במפורש:

> "Add the bot phone number **+34\*\*\*\*\*\*\*\*\*** … (The bot is currently full. Please check back in a few days; once slots are available, the phone number will be visible.)"

כלומר השירות האישי-חינמי שלהם **מלא ואינו מספק מספר כרגע**. לכן הפתרון הוא לא "להתעקש" על CallMeBot, ולא צריך גם חשבון Meta Business: אימצנו את הפתרון שעובד כבר ב-`gefen-ai-app` —
**שולח מקומי שמחבר את הוואטסאפ האישי שלך כ"מכשיר מקושר" ושולח מהמספר שלך לעצמך** (`wan2gp/whatsapp_sender`, מבוסס Baileys). חינם לגמרי, בלי ספק, בלי טוקנים.

---

## 1. בחר ערוץ התראות (מספיק אחד)

| אפשרות | זמן הקמה | עלות | אמינות | מה צריך |
|---|---|---|---|---|
| **A. שולח מקומי — המספר שלך לעצמך (מומלץ)** | ~2 דקות | **חינם, $0** | גבוהה | כלום חוץ מוואטסאפ — בלי חשבונות, בלי טוקנים |
| **B. טלגרם** | ~3 דקות | חינם | גבוהה | חשבון טלגרם (ערוץ גיבוי טוב) |
| **C. WhatsApp Cloud API רשמי** | ~20 דקות | חינם עד 1,000 הודעות שירות/חודש | גבוהה (רשמי של Meta) | חשבון Facebook + Business portfolio + מספר שאינו רשום בוואטסאפ |
| **D. CallMeBot** | דקה | חינם | נמוכה (מלא/מתחלף) | apikey — זמין רק כשיש מקום פנוי |

### A. שולח מקומי — וואטסאפ מהמספר שלך אל עצמך (המומלץ, חינם)

זה בדיוק הפתרון של `gefen-ai-app/sender`: הבוט מתחבר לוואטסאפ שלך כמו עוד מכשיר מקושר
(סריקת QR פעם אחת), וכל הודעה יוצאת **מהמספר שלך** ונכנסת לצ'אט **"הודעה לעצמך"**.
אין מספר נוסף, אין Green API, אין Meta, אין עלות.

1. התקן **Node.js LTS** מ-<https://nodejs.org> (אם עוד אין — `setup_asus_windows.ps1` מתקין לבד).
2. הרץ מתיקיית הריפו:
   ```powershell
   powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1
   ```
   (מתקין תלויות + משימה `Wan2GP-WhatsApp-Sender` שתריץ את השולח בכל התחברות ותקים אותו מחדש אם נפל)
3. פתח <http://127.0.0.1:4477/> בדפדפן.
   **סריקה:** וואטסאפ → **הגדרות** → **מכשירים מקושרים** → **קישור מכשיר** → סרוק.
   **בלי סריקה:** הזן `0586735953` בדף ולחץ "חבר לפי מספר", ואז וואטסאפ → **הגדרות** → **מכשירים מקושרים** → **קישור עם מספר טלפון** → הזן את הקוד שמופיע בדף.
4. בדוק: `python wan2gp\daily_autopilot.py --notify-test` — ההודעה אמורה להופיע אצלך בצ'אט "הודעה לעצמך".

את הערוץ הזה מגדירים ב-`notify_config.json` עם `"wa_local_url": "http://127.0.0.1:4477/send"`
(ה-`setup_asus_windows.ps1` כותב את זה אוטומטית). פרטים מלאים: [wan2gp/whatsapp_sender/README.md](./wan2gp/whatsapp_sender/README.md).

> זו אוטומציה לא רשמית של וואטסאפ. הודעה אחת ביום למספר של עצמך היא בטוחה לחלוטין; אין להשתמש בזה לדיוור המוני.

### B. טלגרם (ערוץ גיבוי מומלץ)
1. התקן טלגרם, חפש `@BotFather` (עם סימון מאומת), שלח `/newbot`.
2. תן שם (למשל `Wan2GP Alerts`) ושם משתמש שמסתיים ב-`bot` (למשל `aviv_wan2gp_bot`).
3. BotFather יחזיר טוקן בפורמט `123456789:AAH...` → זה ה-`telegram_token`.
4. פתח את הבוט שלך (`t.me/<username>`) ולחץ **Start** (חובה — בוט לא יכול לפתוח שיחה).
5. קח את ה-`chat_id`: פתח בדפדפן
   `https://api.telegram.org/bot<TOKEN>/getUpdates`
   וחפש `"chat":{"id":123456789` → המספר הזה הוא ה-`telegram_chat`.
6. בדיקה: `python3 wan2gp/daily_autopilot.py --notify-test`

### C. WhatsApp Cloud API (וואטסאפ רשמי — לאותו מספר 058-6735953)
1. כנס ל-<https://developers.facebook.com> → **Create App** → סוג **Business**.
2. בדשבורד: **Add product → WhatsApp → Set up**. Meta יוצרת **test business phone number** חינם (אין צורך במספר משלך, ואסור מספר שכבר רשום בוואטסאפ).
3. בלשונית **API Setup**:
   - `Phone number ID` → זה `wa_cloud_phone_id`.
   - `Temporary access token` → עובד 24 שעות בלבד (טוב לבדיקה).
   - ב-**To** הוסף את `+972586735953` כ-Next recipient (עד 5 נמענים מאומתים) ושלח הודעת בדיקה.
4. לטוקן קבוע: **Business Settings → Users → System users** → צור System User → `Generate token` עם ההרשאה `whatsapp_business_messaging` → זה `wa_cloud_token` (לא פג).
5. ב-`notify_config.json`: `wa_cloud_phone_id`, `wa_cloud_token`, `wa_cloud_to` = `972586735953`.

### D. CallMeBot (רק אם מתפנה מקום)
1. היכנס ל-<https://www.callmebot.com/blog/free-api-whatsapp-messages/> ובדוק אם המספר מוצג (אם כתוב "bot is currently full" — אין כרגע).
2. כשמוצג מספר: הוסף אותו לאנשי הקשר בוואטסאפ של 058-6735953 ושלח לו
   `I allow callmebot to send me messages`.
3. תקבל הודעה עם `APIKEY` → `callmebot_phone` = `972586735953`, `callmebot_key` = ה-apikey.
4. שים לב: ה-API שולח **רק לעצמך** (למספר שאישר), לא לאחרים.

---

## 2. החשבונות שצריך ליצור/לחבר (צ'ק-ליסט)

| # | חשבון | חובה? | מה עושים בו |
|---|---|---|---|
| 1 | **GitHub** — `avivashke/Youtube-studio` | קיים | מקור הקוד; ה-Asus מושך ממנו עדכונים |
| 2 | **חשבון Google + ערוץ YouTube** | חובה | היעד של ההעלאות. אם הערוץ הוא Brand Account — הירשם איתו |
| 3 | **Google Cloud** (פרויקט) | חובה | הפעלת YouTube Data API v3 + OAuth Client (Desktop) |
| 4 | **Cloudflare** (Workers AI) | לא חובה | מחולל הסקריפטים; יש fallback מקומי אם ה-Worker לא זמין |
| 5 | **Node.js** על ה-Asus | חובה למסלול A | מריץ את שולח הוואטסאפ המקומי (חינם) |
| 6 | **Meta / Facebook Business** | לא נדרש | רק אם בוחרים במסלול C (Cloud API) |
| 7 | **Telegram** | לא נדרש | רק אם רוצים ערוץ גיבוי (מסלול B) |
| 8 | **מחשב Asus** (Windows) | חובה | מריץ את המשימה היומית ב-08:00 |

> **אין שום שלב בתשלום.** Google Cloud / YouTube Data API, Cloudflare Workers, edge-tts, Node.js
> והשולח בוואטסאפ — כולם בחינם במכסות שמכסות בהרחבה את השימוש הזה (2–5 סרטונים ביום, הודעה אחת ביום).

### 2.1 Google Cloud — הצעדים המדויקים (החלק הקריטי)
1. פתח <https://console.cloud.google.com/auth/overview/personal> — זה מסלול **Personal mode** החדש של גוגל: בלי אימות אפליקציה, בלי מסך "אפליקציה לא מאומתת", ובלי פקיעת טוקן אחרי 7 ימים.
   - **Personal mode project** — השאר את `personal-mode-app` או צור חדש → **Continue**.
   - **Application type**: **Desktop app** → **Continue**.
   - סמן את תיבת ה-**Terms of Service** → **Continue**.
   - בחלון **"OAuth client created"** לחץ **Download JSON** מיד — הסוד לא מוצג שוב אחרי שסוגרים.
2. באותו פרויקט (בורר הפרויקט למעלה): **APIs & Services → Library** → חפש **YouTube Data API v3** → **Enable**. אם הופיעה אזהרה "Some requested APIs could not be auto-enabled" — זה בדיוק הצעד החסר.
3. שנה את שם הקובץ ל-`client_secret.json` והעבר ל-`C:\Users\aviva\Youtube-studio\wan2gp\client_secret.json` (הקובץ ב-.gitignore, לא נדחף לריפו).
4. אין צורך להצהיר scope במסך **Data Access** — הסקריפט מבקש `youtube.upload` בזמן ההתחברות.
5. הרצה ראשונה פותחת דפדפן לאישור — זה יוצר `wan2gp\token.json`. מאותו רגע אין צורך בדפדפן.

> **נתקעת עם פרויקט External על "Publish app"?** עזוב אותו ופתח פרויקט Personal mode חדש — לפייפליין הזה חשוב רק קובץ ה-JSON שתוריד.
> **מכסת API:** 10,000 יחידות ליום ועד 100 העלאות ביום — כלומר הרבה מעבר ל-2–5 Shorts שאתה מייצר. אין כאן עלות.

---

## 3. התקנה על ה-Asus (Windows)

דרישות: Windows 10/11, Python 3.10+, `ffmpeg` ב-PATH, חיבור אינטרנט. המחשב צריך להיות **דלוק** ב-08:00.

```powershell
# מתוך תיקיית הריפו (אם עוד לא clone):
git clone https://github.com/avivashke/Youtube-studio.git "$env:USERPROFILE\Youtube-studio"

# התקנה + משימה יומית + בדיקת התראות (בחר את מסלול ההתראות שלך):
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\Youtube-studio\wan2gp\setup_asus_windows.ps1" `
  -TelegramToken "123456:AA..." -TelegramChat "987654321" `
  -DailyCount 2 -ScheduleHours 6 -Privacy private
```

הסקריפט: מתקין Git/Python/FFmpeg דרך `winget` אם חסר, מושך את הריפו, מתקין `requirements.txt`,
כותב `wan2gp\notify_config.json`, יוצר Task בשם `Wan2GP-Daily-Autopilot` ל-08:00 (עם WakeToRun + restart),
ושולח הודעת בדיקה.

---

## 4. הרצה ראשונה (ידנית, פעם אחת)

```powershell
cd "$env:USERPROFILE\Youtube-studio"
python wan2gp\daily_autopilot.py --count 1 --dry-run      # מרנדר MP4 בלי להעלות
python wan2gp\daily_autopilot.py --count 1 --privacy private   # פותח דפדפן לאישור YouTube, מעלה, שולח דיווח
```

אם קיבלת בוואטסאפ/טלגרם הודעה עם שם הסרטון והקישור — המערכת שלמה.

---

## 5. אימות ותקלות נפוצות

| תסמין | סיבה | פתרון |
|---|---|---|
| `invalid_grant: Token has been expired or revoked` | consent screen בסטטוס Testing | עבור ל-**In production** ומחק `wan2gp\token.json`, הרץ שוב |
| `quotaExceeded` | חריגה ממכסה יומית | מכסה מתאפסת בחצות שעון פסיפי; הקטן `--count` |
| ההודעה לא מגיעה | אין ערוץ מוגדר / טוקן שגוי | `python wan2gp\daily_autopilot.py --notify-test` |
| הכשל לא מגיע כהודעה | אין ערוץ מוגדר | הגדר טלגרם — הוא גם ערוץ ההתראות על תקלות |
| המשימה לא רצה | המחשב כבוי/בהירדור, או "Only when user is logged on" | השאר דלוק; ב-Task Scheduler סמן *Run whether user is logged on or not* והזן סיסמה |
| `publishAt` לא מתפרסם | יוטיוב דורש `private` + `publishAt` | הקוד כבר שולח `private` אוטומטית כשמתוזמן |
| רינדור נכשל | `ffmpeg`/`edge-tts` חסר או חסום | `python -m pip install -r requirements.txt`; בדוק `logs\autopilot-YYYY-MM-DD.log` |

לוגים: `logs\autopilot-YYYY-MM-DD.log` · תור: `wan2gp\batch_queue.json` · דוח העלאות: `outputs\pending\<date>\upload-result.json`.

---

## 6. איפה מגדירים מה נשלח

`wan2gp/notify_config.json` (לא נכנס ל-git):

```json
{
  "telegram_token": "123456:AA...",
  "telegram_chat": "987654321"
}
```

או, למסלול וואטסאפ מהמספר שלך (ברירת המחדל שהמתקין כותב):

```json
{
  "wa_local_url": "http://127.0.0.1:4477/send"
}
```

או, למסלול וואטסאפ רשמי (Cloud API):

```json
{
  "wa_cloud_phone_id": "1234567890",
  "wa_cloud_token": "EAAG...",
  "wa_cloud_to": "972586735953"
}
```

אפשר לשים כמה ערוצים יחד — הקוד שולח לכולם, ומספיק שאחד יצליח.
