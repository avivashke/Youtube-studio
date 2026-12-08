#!/usr/bin/env python3
"""
Wan2GP Studio — Full Daily Autopilot (End-to-End, $0 Cost)
Designed to run automatically every day on an always-on PC (e.g. Asus Windows Scheduled Task or Linux cron):
  1. Calls Wan2GP Studio LLM API (Cloudflare Workers AI / BYOK) to generate today's Shorts scripts.
  2. Renders real 30fps 9:16 MP4 videos with free edge-tts voiceover & rotating motion templates.
  3. Uploads & schedules all videos to YouTube Data API v3 with spaced publishAt times.
  4. Archives uploaded MP4s into outputs/uploaded/YYYY-MM-DD/ so nothing is ever duplicated.
  5. Sends a daily report (Shorts count + direct YouTube links), or an immediate error alert,
     via your own WhatsApp number (local Baileys sender in wan2gp/whatsapp_sender), Telegram,
     CallMeBot or the official WhatsApp Cloud API — whichever is configured. All free.
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE_SCRIPT = ROOT / "engine" / "render_motion.py"
UPLOAD_SCRIPT = ROOT / "wan2gp" / "upload_youtube.py"
QUEUE_PATH = ROOT / "wan2gp" / "batch_queue.json"
NOTIFY_CONFIG_PATH = ROOT / "wan2gp" / "notify_config.json"
OUTPUTS_DIR = ROOT / "outputs"
LOGS_DIR = ROOT / "logs"

TEMPLATES = ["editorial", "terminal", "kinetic", "blueprint", "studio-red", "magazine"]
DEFAULT_API_URL = "https://wan2gp-studio.avivashke95.workers.dev/api/episodes/generate"

# Meta Graph API version used by the official WhatsApp Cloud API channel.
GRAPH_API_VERSION = "v21.0"

# Local sender (wan2gp/whatsapp_sender) — free, sends from your own WhatsApp number to yourself.
WA_LOCAL_DEFAULT_URL = "http://127.0.0.1:4477/send"


def log(msg: str, log_file: Path):
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    with open(log_file, "a", encoding="utf-8") as f:
        f.write(line + "\n")


# ---------------------------------------------------------------------------
# Notifications — three interchangeable channels, all optional and free.
# ---------------------------------------------------------------------------

def load_notify_config() -> dict:
    """Reads wan2gp/notify_config.json (gitignored) if it exists."""
    if NOTIFY_CONFIG_PATH.exists():
        try:
            return json.loads(NOTIFY_CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _first(*values) -> str:
    for v in values:
        if v and str(v).strip():
            return str(v).strip()
    return ""


def resolve_notify_settings(args) -> dict:
    """CLI flag > environment variable > notify_config.json."""
    cfg = load_notify_config()
    return {
        "wa_local_url": _first(args.wa_local_url, cfg.get("wa_local_url"), WA_LOCAL_DEFAULT_URL),
        "wa_local_token": _first(args.wa_local_token, cfg.get("wa_local_token")),
        "callmebot_phone": _first(args.whatsapp_phone, cfg.get("callmebot_phone")),
        "callmebot_key": _first(args.whatsapp_key, cfg.get("callmebot_key")),
        "wa_cloud_phone_id": _first(args.wa_cloud_phone_id, cfg.get("wa_cloud_phone_id")),
        "wa_cloud_token": _first(args.wa_cloud_token, cfg.get("wa_cloud_token")),
        "wa_cloud_to": _first(args.wa_cloud_to, cfg.get("wa_cloud_to")),
        "telegram_token": _first(args.telegram_token, cfg.get("telegram_token")),
        "telegram_chat": _first(args.telegram_chat, cfg.get("telegram_chat")),
    }


def _http_get_json(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Wan2GP-Studio-Autopilot/2.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="replace")


def send_whatsapp_local(url: str, token: str, text: str, log_file: Path) -> bool:
    """Sends through the local Baileys sender (wan2gp/whatsapp_sender), which delivers the
    message from your own WhatsApp number into your own "Message yourself" chat.
    Free, no Meta account, no API key — it only needs WhatsApp linked once by QR."""
    url = (url or "").strip()
    if not url:
        return False
    headers = {"Content-Type": "application/json"}
    if token:
        headers["x-token"] = token
    try:
        req = urllib.request.Request(
            url,
            data=json.dumps({"text": text[:4000]}).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        # The sender retries once internally, so allow a generous timeout.
        with urllib.request.urlopen(req, timeout=45) as resp:
            log(f"WhatsApp (own number) -> self: HTTP {resp.status}", log_file)
            return resp.status < 300
    except Exception as exc:
        log(
            "WhatsApp (own number) failed: %s — is the sender running? "
            "Start it with wan2gp\\whatsapp_sender\\install-autostart.ps1" % exc,
            log_file,
        )
        return False


def send_callmebot(phone: str, api_key: str, text: str, log_file: Path) -> bool:
    """CallMeBot personal WhatsApp API (free). The phone must have activated an apikey
    by messaging the *currently active* CallMeBot bot number."""
    phone = (phone or "").strip().lstrip("+")
    api_key = (api_key or "").strip()
    if not phone or not api_key:
        return False
    try:
        qs = urllib.parse.urlencode({"phone": phone, "text": text, "apikey": api_key})
        body = _http_get_json(f"https://api.callmebot.com/whatsapp.php?{qs}")
        ok = "APIKey is invalid" not in body and "not valid" not in body.lower()
        log(f"CallMeBot -> +{phone}: {'sent' if ok else 'rejected'} ({body[:120]!r})", log_file)
        return ok
    except Exception as exc:
        log(f"CallMeBot failed: {exc}", log_file)
        return False


def send_whatsapp_cloud(phone_id: str, token: str, to: str, text: str, log_file: Path) -> bool:
    """Official Meta WhatsApp Cloud API (1000 free service messages/month)."""
    if not phone_id or not token or not to:
        return False
    payload = {
        "messaging_product": "whatsapp",
        "to": to.lstrip("+"),
        "type": "text",
        "text": {"preview_url": False, "body": text[:4000]},
    }
    try:
        req = urllib.request.Request(
            f"https://graph.facebook.com/{GRAPH_API_VERSION}/{phone_id}/messages",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            log(f"WhatsApp Cloud API -> {to}: HTTP {resp.status}", log_file)
            return resp.status < 300
    except Exception as exc:
        log(f"WhatsApp Cloud API failed: {exc}", log_file)
        return False


def send_telegram(token: str, chat_id: str, text: str, log_file: Path) -> bool:
    if not token or not chat_id:
        return False
    try:
        data = urllib.parse.urlencode(
            {"chat_id": chat_id, "text": text[:4000], "disable_web_page_preview": "true"}
        ).encode("utf-8")
        req = urllib.request.Request(
            f"https://api.telegram.org/bot{token}/sendMessage",
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            log(f"Telegram -> {chat_id}: HTTP {resp.status}", log_file)
            return resp.status < 300 and '"ok":true' in body.replace(" ", "")
    except Exception as exc:
        log(f"Telegram failed: {exc}", log_file)
        return False


def notify(settings: dict, text: str, log_file: Path) -> bool:
    """Tries every configured channel; succeeds if at least one delivered."""
    delivered = False
    if send_whatsapp_local(settings.get("wa_local_url"), settings.get("wa_local_token"), text, log_file):
        delivered = True
    if send_telegram(settings.get("telegram_token"), settings.get("telegram_chat"), text, log_file):
        delivered = True
    if send_whatsapp_cloud(
        settings.get("wa_cloud_phone_id"),
        settings.get("wa_cloud_token"),
        settings.get("wa_cloud_to"),
        text,
        log_file,
    ):
        delivered = True
    if send_callmebot(settings.get("callmebot_phone"), settings.get("callmebot_key"), text, log_file):
        delivered = True
    if not delivered:
        log(
            "No notification was delivered: no channel configured, or every configured channel failed "
            "(WhatsApp sender not paired/running?). See SETUP_ACCOUNTS_EN.md.",
            log_file,
        )
    return delivered


def build_summary(args, uploaded: list[dict], log_file: Path) -> str:
    today = datetime.now().strftime("%d/%m/%Y")
    if not uploaded:
        return f"⚠️ Wan2GP Daily {today} — לא עלה אף Short (dry-run או תור ריק)."
    lines = [f"✅ Wan2GP Daily · {today}", f"עלו {len(uploaded)} Shorts לערוץ {args.channel}:"]
    for i, item in enumerate(uploaded, start=1):
        title = (item.get("title") or item.get("file") or f"Short {i}").strip()
        lines.append(f"{i}. {title}")
        url = item.get("url") or ""
        if url:
            lines.append(f"   {url}")
        if item.get("publishAt"):
            lines.append(f"   פרסום מתוזמן: {item['publishAt']}")
    log(f"Summary prepared with {len(uploaded)} uploaded video(s).", log_file)
    return "\n".join(lines)


def fetch_episodes(args, log_file: Path) -> list[dict]:
    payload = {
        "channelName": args.channel,
        "niche": args.niche,
        "character": args.character,
        "theme": args.theme,
        "model": "Wan2.1 · Text2Video 14B",
        "count": args.count,
        "visualStyle": "Stylized 3D tactile motion graphics, crisp editorial lighting",
        "llmProvider": args.llm_provider,
        "apiKey": args.api_key or os.environ.get("LLM_API_KEY", ""),
    }
    req = urllib.request.Request(
        args.api_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": "Wan2GP-Studio-Autopilot/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            log(f"LLM API responded ({data.get('llmUsed', 'unknown')}) with {len(data.get('episodes', []))} episodes.", log_file)
            return data.get("episodes", [])
    except Exception as exc:
        log(f"API unreachable ({exc}); using local batch fallback.", log_file)
        today = datetime.now().strftime("%d/%m")
        return [
            {
                "id": f"auto-{i+1}",
                "code": f"Ep {i+1}",
                "title": f"Daily Short {i+1}",
                "heTitle": f"טיפ יומי #{i+1} ({today})",
                "model": "Code Motion Engine",
                "resolution": "1080p",
                "frames": 81,
                "scenePrompt": f"Motion graphics short about {args.niche}",
                "negativePrompt": "blurry, watermark",
                "ytTitle": f"{args.niche} — טיפ #{i+1} 🔥 #shorts",
                "ytDescription": f"סרטון אוטומטי בנושא {args.theme}. נוצר ב-Wan2GP Studio.",
            }
            for i in range(args.count)
        ]


def render_episode_mp4(ep: dict, idx: int, args, out_dir: Path, log_file: Path) -> Path:
    theme = TEMPLATES[(datetime.now().toordinal() + idx) % len(TEMPLATES)]
    slug = f"{datetime.now().strftime('%Y%m%d')}-ep{idx+1}-{theme}"
    out_mp4 = out_dir / f"{slug}.mp4"
    spec_path = out_dir / f"{slug}-spec.json"

    spec = {
        "brand": f"{args.channel.upper()} · {ep.get('code', f'Ep {idx+1}')}",
        "hook": ep.get("heTitle") or ep.get("title") or f"פרק {idx+1}",
        "subtitle": args.niche,
        "statBadge": f"EPISODE 0{idx+1} · {theme.upper()}",
        "pointsTitle": "מה תגלו בסרטון",
        "points": [
            ep.get("ytTitle", "").replace("#shorts", "").strip() or ep.get("title", ""),
            (ep.get("ytDescription", "") or args.theme)[:72],
            "עקבו לעוד סרטונים חדשים בכל יום",
        ],
        "queueTitle": "חמישה ביום · Wan2GP",
        "cta": "אהבתם? הירשמו לערוץ!",
        "ctaSub": f"{args.channel} · #shorts",
        "theme": theme,
        "aspect": "9:16",
        "voice": args.voice,
        "duration": 9.0,
    }
    spec_path.write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"Rendering [{idx+1}/{args.count}] {out_mp4.name} (template={theme}, voice={args.voice})...", log_file)
    res = subprocess.run(
        [sys.executable, str(ENGINE_SCRIPT), "--spec", str(spec_path), "--output", str(out_mp4)],
        capture_output=True,
        text=True,
    )
    try:
        spec_path.unlink()
    except OSError:
        pass

    if res.returncode != 0:
        log(f"Render ERROR: {res.stderr[-400:]}", log_file)
        raise RuntimeError(f"Failed rendering {out_mp4.name}")

    log(f"Rendered OK: {out_mp4.name} ({out_mp4.stat().st_size // 1024} KB)", log_file)
    return out_mp4


def run_cycle(args, settings: dict, log_file: Path) -> list[dict]:
    today_str = datetime.now().strftime("%Y-%m-%d")
    today_out_dir = OUTPUTS_DIR / "pending" / today_str
    archive_dir = OUTPUTS_DIR / "uploaded" / today_str
    result_path = OUTPUTS_DIR / "pending" / today_str / "upload-result.json"
    today_out_dir.mkdir(parents=True, exist_ok=True)

    log("============================================================", log_file)
    log(f"Starting Wan2GP Daily Autopilot | Channel: {args.channel} | Count: {args.count}", log_file)

    # 1. Generate episodes
    episodes = fetch_episodes(args, log_file)
    queue_data = {
        "generatedAt": datetime.now().isoformat(),
        "channel": args.channel,
        "model": "Code Motion + Wan2GP",
        "creditsUsed": 0,
        "episodes": [
            {
                "index": i + 1,
                "id": ep.get("id", f"ep-{i+1}"),
                "title": f"{ep.get('code', f'Ep {i+1}')} · {ep.get('title', '')}",
                "scenePrompt": ep.get("scenePrompt", ""),
                "negativePrompt": ep.get("negativePrompt", ""),
                "youtube": {
                    "title": ep.get("ytTitle", f"{ep.get('heTitle', 'Short')} #shorts"),
                    "description": ep.get("ytDescription", ""),
                },
            }
            for i, ep in enumerate(episodes)
        ],
    }
    QUEUE_PATH.write_text(json.dumps(queue_data, ensure_ascii=False, indent=2), encoding="utf-8")

    # 2. Render MP4s with voiceover
    rendered_files = []
    for idx, ep in enumerate(episodes):
        mp4_path = render_episode_mp4(ep, idx, args, today_out_dir, log_file)
        rendered_files.append(mp4_path)

    # 3. Upload & schedule to YouTube
    upload_cmd = [
        sys.executable,
        str(UPLOAD_SCRIPT),
        "--queue", str(QUEUE_PATH),
        "--outputs-dir", str(today_out_dir),
        "--privacy", args.privacy,
        "--schedule-hours", str(args.schedule_hours),
        "--result-json", str(result_path),
    ]
    if args.dry_run:
        upload_cmd.append("--dry-run")

    log(f"Running YouTube uploader: {' '.join(upload_cmd)}", log_file)
    up_res = subprocess.run(upload_cmd, capture_output=True, text=True)
    log(up_res.stdout.strip(), log_file)
    if up_res.returncode != 0:
        log(f"Upload ERROR: {up_res.stderr.strip()}", log_file)
        raise RuntimeError(f"YouTube uploader failed: {up_res.stderr.strip()[-300:]}")

    uploaded: list[dict] = []
    if result_path.exists():
        try:
            uploaded = json.loads(result_path.read_text(encoding="utf-8")).get("videos", [])
        except Exception:
            uploaded = []

    # 4. Archive uploaded videos if real upload succeeded
    if not args.dry_run:
        archive_dir.mkdir(parents=True, exist_ok=True)
        for mp4 in rendered_files:
            if mp4.exists():
                shutil.move(str(mp4), str(archive_dir / mp4.name))
        log(f"Archived {len(rendered_files)} uploaded MP4s to {archive_dir}", log_file)

    log("Daily Autopilot completed successfully!", log_file)
    return uploaded


def main():
    parser = argparse.ArgumentParser(description="Wan2GP Studio Full Daily Autopilot")
    parser.add_argument("--channel", default="Future Stack AI", help="YouTube channel display name")
    parser.add_argument("--niche", default="חדשות AI, אוטומציה וטכנולוגיה עתידית", help="Channel niche")
    parser.add_argument("--character", default="סוכן AI חכם", help="Main subject/character")
    parser.add_argument("--theme", default="איך אוטומציה חכמה חוסכת שעות כל יום", help="Episode angle/theme")
    parser.add_argument("--count", type=int, default=2, help="Shorts per day (recommend 2 for Week 1, then 5)")
    parser.add_argument("--voice", default="he-IL-AvriNeural", help="edge-tts voice or 'none'")
    parser.add_argument("--llm-provider", default="workers-ai", choices=["workers-ai", "anthropic", "openai", "gemini"])
    parser.add_argument("--api-key", default="", help="Optional BYOK LLM key (or set LLM_API_KEY env var)")
    parser.add_argument("--api-url", default=DEFAULT_API_URL)
    parser.add_argument("--privacy", default="private", choices=["private", "unlisted", "public"])
    parser.add_argument("--schedule-hours", type=float, default=6.0, help="Hours between scheduled YouTube uploads")
    parser.add_argument("--dry-run", action="store_true", help="Render real MP4s, but skip actual YouTube API upload")

    # Notification channels (all optional; any combination works)
    parser.add_argument("--wa-local-url", default=os.environ.get("WHATSAPP_LOCAL_URL", ""), help="Local WhatsApp sender endpoint (default http://127.0.0.1:4477/send)")
    parser.add_argument("--wa-local-token", default=os.environ.get("WHATSAPP_LOCAL_TOKEN", ""), help="Optional shared token for the local sender (WA_SEND_TOKEN)")
    parser.add_argument("--whatsapp-phone", default=os.environ.get("WHATSAPP_PHONE", ""), help="CallMeBot: your WhatsApp number, e.g. 972586735953")
    parser.add_argument("--whatsapp-key", default=os.environ.get("WHATSAPP_KEY", ""), help="CallMeBot apikey")
    parser.add_argument("--wa-cloud-phone-id", default=os.environ.get("WHATSAPP_CLOUD_PHONE_ID", ""), help="Meta WhatsApp Cloud API phone number ID")
    parser.add_argument("--wa-cloud-token", default=os.environ.get("WHATSAPP_CLOUD_TOKEN", ""), help="Meta WhatsApp Cloud API access token")
    parser.add_argument("--wa-cloud-to", default=os.environ.get("WHATSAPP_CLOUD_TO", ""), help="Recipient number for WhatsApp Cloud API")
    parser.add_argument("--telegram-token", default=os.environ.get("TELEGRAM_BOT_TOKEN", ""), help="Telegram bot token from @BotFather")
    parser.add_argument("--telegram-chat", default=os.environ.get("TELEGRAM_CHAT_ID", ""), help="Telegram chat id to receive reports")
    parser.add_argument("--notify-test", action="store_true", help="Send a test notification and exit")
    args = parser.parse_args()

    today_str = datetime.now().strftime("%Y-%m-%d")
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    log_file = LOGS_DIR / f"autopilot-{today_str}.log"
    settings = resolve_notify_settings(args)
    configured = [k for k, v in settings.items() if v]

    if args.notify_test:
        log(f"Notification test | configured fields: {configured or 'none'}", log_file)
        ok = notify(settings, f"🔔 בדיקה מ-Wan2GP Studio ({today_str}) — החיבור עובד.", log_file)
        log(f"Test result: {'delivered' if ok else 'failed'}", log_file)
        sys.exit(0 if ok else 2)

    try:
        uploaded = run_cycle(args, settings, log_file)
        notify(settings, build_summary(args, uploaded, log_file), log_file)
    except Exception as exc:
        log(f"FATAL: {exc}", log_file)
        notify(
            settings,
            f"❌ תקלה ב-Wan2GP Daily ({today_str}):\n{str(exc)[:600]}\n\nלוג מלא: {log_file}",
            log_file,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
