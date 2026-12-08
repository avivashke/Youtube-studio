# Account & Setup Guide (English, free only)

Every step below is **$0**. There is **no trial, no card, no paid tier** required anywhere in this
pipeline. You do **not** need a Meta/Facebook Business account, Twilio, Green API, Make, Zapier or
any paid WhatsApp provider — the WhatsApp report is sent from **your own number to yourself** by the
local sender in `wan2gp/whatsapp_sender`.

| # | What you need | Cost | Needed? |
|---|---|---|---|
| 1 | Windows PC (the Asus) with Node.js, Python, FFmpeg, Git | Free | **Yes** |
| 2 | Google account with a YouTube channel | Free | **Yes** |
| 3 | Google Cloud project (YouTube Data API v3 + OAuth client) | Free quota | **Yes** |
| 4 | WhatsApp on your phone (already installed) | Free | **Yes** |
| 5 | GitHub access to `avivashke/Youtube-studio` | Free | **Yes** |
| 6 | Cloudflare account (Workers AI script generator) | Free | Optional (local fallback exists) |
| 7 | Telegram | Free | Optional (backup alert channel) |

---

## 1. The Windows PC (Asus) — free tools

Run **PowerShell as Administrator** (`Start → type "PowerShell" → right-click → Run as administrator`)
and run each line. `winget` comes with Windows 10/11; if the command is missing, install
**App Installer** from the Microsoft Store first.

```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
winget install --id Python.Python.3.12 -e --accept-package-agreements --accept-source-agreements
winget install --id Gyan.FFmpeg -e --accept-package-agreements --accept-source-agreements
winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements
```

Close and reopen PowerShell afterwards, then verify:

```powershell
node -v      # v20+ or v22+
python -V    # 3.12
ffmpeg -version
git --version
```

**Power settings** (so 08:00 actually runs): `Settings → System → Power & battery → Screen and sleep`
→ set **"Put my device to sleep after" → Never** while plugged in. The scheduled task also uses
*Wake the computer to run this task*, but a sleeping disk/PC can still miss a run.

---

## 2. Google account + YouTube channel

1. Go to <https://www.youtube.com> and sign in with the Google account that should own the channel.
2. Click your **profile picture (top-right) → "Create a channel"** (if you already see
   "View your channel", the channel exists — skip to step 3).
3. Enter the channel **Name** and **Handle**, tick the box, click **"Create channel"**.
4. Click **"Continue"** through the welcome screens, then verify the channel opens at
   `youtube.com/@yourhandle`.
5. Open <https://studio.youtube.com> once and accept anything it asks — the first API upload fails
   with an unclear error if the channel has never been opened in Studio.

> If the channel is a **Brand Account** (multiple people), sign in to Google Cloud later with an
> account that is an **Owner/Manager** of that Brand Account, otherwise the OAuth token is attached
> to the wrong channel.

---

## 3. Google Cloud — YouTube Data API v3 + OAuth client (**the critical part**)

1. Open <https://console.cloud.google.com> and sign in with the **same** Google account.
2. Top bar → project selector → **"New project"** → Name: `wan2gp-autopilot` → **"Create"** →
   wait for the notification, then make sure the project selector shows `wan2gp-autopilot`.
3. Left menu (☰) → **"APIs & Services" → "Library"**.
4. Search `YouTube Data API v3` → open it → click **"Enable"**.
5. Left menu → **"APIs & Services" → "OAuth consent screen"**
   (newer consoles show this as **"Google Auth Platform" → "Branding"/"Audience"**):
   - **Audience / User type**: choose **External** → **"Create"** (or **"Get started"**).
   - App name: `Wan2GP Autopilot`; User support email: your Gmail;
     Developer contact email: your Gmail → **"Save and continue"**.
   - **Scopes** → **"Add or remove scopes"** → paste
     `https://www.googleapis.com/auth/youtube.upload` → tick it → **"Update"** →
     **"Save and continue"**.
   - **Test users** → **"+ Add users"** → add your own Gmail → **"Save and continue"** →
     **"Back to dashboard"**.
6. **Publishing status — do not skip.** On the OAuth consent screen / Audience page click
   **"Publish app"** (confirm). It becomes **"In production"**.
   Why: while the app is in **Testing**, Google expires the refresh token after **7 days** and the
   daily job dies every week with `invalid_grant: Token has been expired or revoked`.
   You do **not** need Google's verification for a personal app that only you authorize — you will
   see a **"Google hasn't verified this app"** screen during the first login: click
   **"Advanced" → "Go to Wan2GP Autopilot (unsafe)"**.
7. Left menu → **"APIs & Services" → "Credentials"** →
   **"+ Create credentials" → "OAuth client ID"**.
   - **Application type**: **Desktop app** → Name: `wan2gp-desktop` → **"Create"**.
   - In the dialog click **"Download JSON"**.
8. Rename the downloaded file to `client_secret.json` and put it at:

   ```
   C:\Users\<you>\wan2gp-studio\wan2gp\client_secret.json
   ```

   Never commit it — it is already in `.gitignore`.
9. First run opens a browser once, you approve, and `wan2gp\token.json` is created. After that the
   daily job never needs a browser.

**Quota (free):** 10,000 units/day, and a `videos.insert` costs 1 unit with a cap of **100 uploads
per day**. You upload 2–5. Nothing to pay, ever, at this volume.

---

## 4. WhatsApp — nothing to sign up for

The report is delivered **from your number to your own number** ("Message yourself" chat) by a small
local sender, exactly like the working setup in `gefen-ai-app/sender`. No Business account, no phone
number verification, no API key.

1. In PowerShell (not as Administrator), from the repo folder:

   ```powershell
   powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1
   ```

   This runs `npm install` and registers the task **`Wan2GP-WhatsApp-Sender`** (starts at every
   logon, restarts itself if it crashes).
2. Open <http://127.0.0.1:4477/> in the browser **on the Asus**.
3. **Option A — scan (fastest):** on your phone open
   **WhatsApp → Settings → Linked devices → Link a device** and scan the QR on the page.
4. **Option B — pairing code (no camera):** type `0586735953` in the box on that page, click
   **"חבר לפי מספר"**, then on the phone: **WhatsApp → Settings → Linked devices →
   Link with phone number** and type the 8-character code shown on the page (and in the sender
   console window).
5. The page turns green with **"✅ הוואטסאפ מחובר"**. Test it:

   ```powershell
   python wan2gp\daily_autopilot.py --notify-test
   ```

   The message `🔔 בדיקה מ-Wan2GP Studio` appears in WhatsApp in the **"Message yourself"** chat.

Notes:
- The QR refreshes every ~20 seconds; keep the page open while scanning.
- The sender listens only on `127.0.0.1:4477` — nothing is exposed to the internet.
- This is an unofficial automation. One message a day to yourself is safe; do not use it for bulk
  messaging or your number can be restricted.

---

## 5. GitHub

The repo is yours (`avivashke/Youtube-studio`), so nothing to create.

- **Public repo:** `git clone` on the Asus needs no login.
- **Private repo:** create a free **Personal Access Token** —
  <https://github.com/settings/tokens> → **"Generate new token (classic)"** → scope **`repo`** →
  copy it, and when `git clone` asks for a password, paste the token.
- The Asus only needs **read** access (`git pull`); the autopilot never pushes.

---

## 6. Cloudflare (optional — free script generator)

Without it the autopilot uses its built-in local episode templates, so this is optional.

1. <https://dash.cloudflare.com/sign-up> → sign up (free plan, no card).
2. Left menu → **"Workers & Pages"** → **"Create"** → **"Worker"** → name it `wan2gp-studio` →
   **"Deploy"**.
3. Deploy the Worker with Wrangler from the repo: `npx wrangler login` then `npx wrangler deploy`.
4. Workers AI free allocation covers ~10,000 neurons/day — plenty for 2–5 short scripts.

The autopilot calls `https://wan2gp-studio.avivashke95.workers.dev/api/episodes/generate` and falls
back to local templates automatically if it is unreachable.

---

## 7. Telegram (optional backup channel)

1. In Telegram search for **`@BotFather`** (verified badge) → send `/newbot`.
2. Give a name (`Wan2GP Alerts`) and a username ending in `bot` (`aviv_wan2gp_bot`).
3. BotFather replies with a token like `123456789:AAH...` → that is `telegram_token`.
4. Open `t.me/<your_bot_username>` and press **Start** (a bot cannot open a chat itself).
5. Get your chat id: open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and find `"chat":{"id":123456789` →
   that number is `telegram_chat`.
6. Add both to `wan2gp/notify_config.json` next to `wa_local_url` — the autopilot sends to every
   configured channel, and one success is enough.

---

## 8. Turn it on

```powershell
cd $env:USERPROFILE\wan2gp-studio
git pull

# one command: free WhatsApp sender + 08:00 daily task + notification config
powershell -ExecutionPolicy Bypass -File .\wan2gp\setup_asus_windows.ps1 -WhatsAppNumber 0586735953 -DailyCount 2 -ScheduleHours 6 -Privacy private
```

Then the first manual run (approves YouTube in the browser once):

```powershell
python wan2gp\daily_autopilot.py --count 1 --dry-run       # renders an MP4, no upload
python wan2gp\daily_autopilot.py --count 1 --privacy private   # uploads + sends the report
```

If the WhatsApp message arrives with the video title and link, the whole pipeline is live.

---

## Free-tier limits worth knowing (no action needed)

| Service | Free limit | Your usage |
|---|---|---|
| YouTube Data API v3 | 10,000 units/day, 100 uploads/day | 2–5 uploads/day |
| Google Cloud project | free, no billing account required | — |
| Cloudflare Workers + Workers AI | 100k requests/day, ~10k neurons/day | a few requests/day |
| `edge-tts` voiceover | unlimited (public endpoint) | 2–5 short clips/day |
| WhatsApp sender (Baileys) | unlimited messages from your own number | 1–2 messages/day |

If Google ever shows a **"billing"** prompt, you are on the wrong page — YouTube Data API v3 does
not need billing enabled for this use.
