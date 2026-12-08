# שולח הדיווחים בוואטסאפ — חינם, מהמספר שלך אל עצמך

השולח הזה מחבר את הוואטסאפ האישי שלך כמו **"מכשיר מקושר"** (סריקת QR פעם אחת),
ובדיוק כמו הפתרון ב-`gefen-ai-app/sender` — בלי Green API, בלי Twilio, בלי Make/Zapier,
ובלי שום חשבון Meta Business. כל הודעה יוצאת **מהמספר שלך אל עצמך** (הצ'אט "הודעה לעצמך"),
ולכן אין צורך במספר נוסף ואין עלות.

## איך זה עובד

```
daily_autopilot.py  --POST http://127.0.0.1:4477/send-->  sender.mjs  -->  WhatsApp (המספר שלך)
```

`daily_autopilot.py` שולח את הדיווח היומי (או התראת תקלה) ל-`http://127.0.0.1:4477/send`,
וה-daemon שולח אותו דרך החיבור שלך לוואטסאפ. השולח מאזין רק ל-`127.0.0.1` — לא נגיש מהרשת.

## התקנה (Windows / ה-Asus)

```powershell
# חשוב: קודם נכנסים לתיקיית הריפו (לא C:\WINDOWS\system32!)
cd C:\Users\aviva\Youtube-studio          # החליפו בנתיב שבו שיבטתם את הריפו
powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1
```

שתי הפקודות חייבות לרוץ **מתוך תיקיית הריפו** — הנתיבים `wan2gp\...` יחסיים אליה.
אם הפרומפט הוא `PS C:\WINDOWS\system32>` תקבלו `can't open file` / `CommandNotFoundException`.

הסקריפט מתקין תלויות (`npm install`), ורושם משימה בשם `Wan2GP-WhatsApp-Sender` שרצה בכל
התחברות ומרימה את השולח מחדש אם הוא נופל. צריך **Node.js LTS** מ-<https://nodejs.org>.

### חיבור הוואטסאפ (פעם אחת)

1. פתח בדפדפן: <http://127.0.0.1:4477/>
2. **סריקה:** וואטסאפ → **הגדרות** → **מכשירים מקושרים** → **קישור מכשיר** → סרוק את הברקוד.
3. **בלי סריקה (קוד התאמה):** הזן בדף את `0586735953` ולחץ "חבר לפי מספר",
   ואז בטלפון: וואטסאפ → **הגדרות** → **מכשירים מקושרים** → **קישור עם מספר טלפון** → הזן את הקוד שמופיע בדף.

הברקוד מתחלף כל ~20 שניות — הדף מתרענן לבד. אחרי החיבור נוצרת `wan2gp/whatsapp_sender/.auth/`
עם החיבור השמור, ולא צריך לסרוק שוב.

### בדיקה

```powershell
python wan2gp\daily_autopilot.py --notify-test
```

ההודעה "🔔 בדיקה מ-Wan2GP Studio" אמורה להופיע אצלך בוואטסאפ בצ'אט "הודעה לעצמך".

## macOS / Linux

```bash
cd wan2gp/whatsapp_sender && npm install && npm start     # הרצה ידנית
bash install-autostart.sh                                 # הפעלה אוטומטית ב-macOS
```

## קבצים

- `sender.log` — יומן ריצה (כל שליחה/שגיאה).
- `.auth/` — חיבור הוואטסאפ השמור. **אל תעלה אותו לשום מקום ואל תמחק בלי צורך.**
- `qr.png` — הברקוד הנוכחי (נמחק אחרי חיבור מוצלח).
- `sender.pid` — ה-PID של הריצה הנוכחית (בשימוש סקריפטי ההתקנה).
- `.env` (אופציונלי) — `WA_SEND_PORT`, `WA_SEND_TOKEN`, `WA_PAIR_PHONE`.

אם מוגדר `WA_SEND_TOKEN`, ה-`daily_autopilot.py` חייב לקבל את אותו טוקן —
שמור אותו ב-`wan2gp/notify_config.json` בשדה `wa_local_token` (הקובץ ב-.gitignore).

## תקלות נפוצות

| תסמין | סיבה | פתרון |
|---|---|---|
| `can't open file ...\system32\wan2gp\daily_autopilot.py` | רצתם מתוך `C:\WINDOWS\system32` | `cd` לתיקיית הריפו ואז הריצו שוב |
| `The term 'owershell' is not recognized` | נדבק תו מיותר לפני `Powershell` | הקלידו/הדביקו את השורה מחדש, בלי `^` ובלי רווחים מוזרים בהתחלה |
| הדף לא נפתח ב-`127.0.0.1:4477` | השולח לא רץ | הרץ `install-autostart.ps1` או `node sender.mjs` וראה `sender.log` |
| אין ברקוד, ומיד ניתוק 405 | חבילת Baileys לא נטלאה | הרץ `node patch-baileys.mjs` ואז הפעל מחדש |
| "החיבור בוטל מהטלפון" | המכשיר הוסר מהמכשירים המקושרים | סרוק שוב — השולח מוחק את `.auth/` לבד ומציג QR חדש |
| ההודעה לא מגיעה | `--notify-test` מחזיר `failed` | ודא שהשולח מחובר (`/status` מציג `connected`) ובדוק `sender.log` |
| רוצה לכבות את הערוץ | — | מחק `wa_local_url` מ-`notify_config.json`, או הגדר `--wa-local-url ""` |

> זו אוטומציה **לא רשמית** של וואטסאפ (Baileys). לשליחת הודעה אחת ביום למספר של עצמך זה
> בטוח לחלוטין, אבל אל תשתמש בזה לדיוור המוני — זה עלול לגרום לחסימת המספר.
