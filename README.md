# Wan2GP Studio — AI Video Automation & Code-Driven Motion Graphics Studio

[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Cloudflare Workers AI](https://img.shields.io/badge/Cloudflare-Workers%20AI%20(Llama%203.3)-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers-ai/)
[![Python](https://img.shields.io/badge/Python-Pillow%20%2B%20FFmpeg%20%2B%20edge--tts-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)

**Wan2GP Studio** is a dual-track AI video production and code-driven motion graphics platform designed for zero-credit batch YouTube Shorts workflows, free neural voiceover synthesis, automated YouTube scheduling, and programmatic kinetic video generation—running seamlessly both on **Cloudflare Workers + Workers AI** (serverless edge mode) and locally via **Node.js + Python/Pillow/FFmpeg**.

---

## Dual-Track Capabilities

### Track 1 — Faceless YouTube Shorts Batch Pipeline (`Wan2GP`)
- **Multi-Provider LLM Script & Prompt Generator (`POST /api/episodes/generate`):** Generates complete episode batches (1–8 episodes) with English/Hebrew titles, cinematic `Wan2.1` scene prompts, negative prompts, and YouTube Shorts metadata.
- **Zero-Key Edge AI + Optional BYOK:** Runs out of the box on **Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)**, with optional Bring-Your-Own-Key support for **Anthropic Claude 3.5 Sonnet**, **OpenAI GPT-4o Mini**, and **Google Gemini 2.0 Flash** (plus deterministic template fallback).
- **Turnkey Local GPU Batch Artifacts:** Generates `wan2gp/batch_queue.json`, `wan2gp/episodes_prompts.txt`, and ready-to-run GPU scripts (`wan2gp/install_wan2gp.sh`, `wan2gp/run_batch.py`) targeting a local [Wan2GP](https://github.com/deepbeepmeep/Wan2GP) Gradio endpoint with zero cloud rendering credits.
- **YouTube Data API v3 Auto-Uploader & Scheduler (`wan2gp/upload_youtube.py`):** Uploads rendered Shorts automatically on the free quota tier (up to 6 Shorts/day) with titles, descriptions, `#shorts` tags, `--dry-run` preview, and spaced `publishAt` scheduling.

### Track 2 — Code-Driven Motion Graphics Studio (No After Effects)
- **6 Curated Editorial & Kinetic Themes:** `Editorial Cream`, `Dark Terminal`, `Bold Kinetic`, `Tech Blueprint`, `Studio Contrast`, and `Modern Magazine`.
- **In-Browser 60fps Canvas Preview & Export:** Real-time HTML5 Canvas motion engine (`public/motion-canvas.js`) with direct browser video export (`MediaRecorder` + synthesized Web Audio beat) that works directly on Cloudflare Workers without server-side FFmpeg.
- **Local Python + Pillow + FFmpeg MP4 Renderer (`engine/render_motion.py`):** Renders 30fps H.264 MP4 videos with cubic-eased kinetic typography, animated progress indicators, **free `edge-tts` Hebrew & English neural voiceover**, synthesized backing audio, and full **Hebrew RTL BiDi (`python-bidi` / Raqm)** support.

---

## Architecture Overview

```mermaid
flowchart TB
  UI["Studio Web UI (public/) · Batch Terminal + 60fps Motion Canvas"]
  UI -->|"Edge Mode (Serverless)"| Worker["Cloudflare Worker (worker/index.js)"]
  Worker --> WorkersAI["Cloudflare Workers AI (Llama 3.3 70B)"]
  Worker --> BYOK["Optional BYOK (Claude / OpenAI / Gemini)"]
  UI -->|"Local Studio Mode"| Node["Node.js Server (server.js)"]
  Node --> PyMotion["Python + Pillow + edge-tts + FFmpeg (engine/render_motion.py)"]
  Node --> Batch["Wan2GP Nightly GPU Queue (wan2gp/run_batch.py)"]
  Batch --> YT["YouTube Data API v3 Scheduler (wan2gp/upload_youtube.py)"]
```

### Project Structure

```text
wan2gp-studio/
├── public/
│   ├── index.html             # Dual-track studio interface
│   ├── app.js                 # Queue management, LLM orchestration & exports
│   ├── motion-canvas.js       # 60fps Canvas preview & MediaRecorder + Web Audio export
│   └── styles.css             # Studio styling & dark terminal UI
├── worker/
│   └── index.js               # Cloudflare Worker API (Workers AI + BYOK + static assets)
├── engine/
│   └── render_motion.py       # Python + Pillow + NumPy + edge-tts + FFmpeg MP4 renderer (Hebrew RTL)
├── wan2gp/
│   ├── install_wan2gp.sh      # Local GPU Wan2GP installer script
│   ├── run_batch.py           # Nightly Gradio client batch runner
│   ├── upload_youtube.py      # YouTube Data API v3 auto-uploader & spaced scheduler
│   ├── batch_queue.json       # Structured episode batch queue
│   ├── episodes_prompts.txt   # Human-readable prompt sheet
│   └── whatsapp_sender/       # Free WhatsApp report sender (Baileys, your own number)
├── server.js                  # Zero-dependency local Node.js server & render job coordinator
├── wrangler.toml              # Cloudflare Workers Assets + Workers AI binding config
├── requirements.txt           # Python dependencies (Pillow, NumPy, python-bidi, edge-tts, Google API)
└── .github/                   # Automated CI verification & Dependabot configuration
```

---

## API Reference

| Method | Endpoint | Runtime | Description |
|---|---|---|---|
| `GET` | `/api/health` | Worker & Local | Runtime capabilities (`hasWorkersAI`, `hasServerFFmpeg`) |
| `POST` | `/api/episodes/generate` | Worker & Local | Generate 1–8 structured episode scripts & cinematic prompts via LLM |
| `GET` | `/api/scripts` | Worker & Local | Download turnkey `install_wan2gp.sh` and `run_batch.py` scripts |
| `GET` | `/api/state` | Local Node | Fetch persisted studio state and active episode queue |
| `POST/DELETE` | `/api/queue/*` | Local Node | Add, remove, start, or reset batch queue jobs |
| `POST/GET` | `/api/motion/render`, `/api/motion/status/:id` | Local Node | Trigger and monitor server-side Python/FFmpeg + `edge-tts` MP4 renders |

---

## Quick Start

### Option 1: Deploy Serverless on Cloudflare Workers (Zero Credits)
```bash
npm install
npx wrangler deploy
```
For local Cloudflare Workers preview:
```bash
npm run dev:cf
```

### Option 2: Run Locally with Python + FFmpeg + `edge-tts` Voiceover
Prerequisites: Node.js `>= 18`, Python `>= 3.10`, and `ffmpeg` in your `PATH`.
```bash
pip install -r requirements.txt
npm start
# Open http://localhost:3000
```

### Option 3: Local GPU Nightly Batch Rendering & YouTube Auto-Upload
```bash
# 1. Install and run local Wan2GP GPU batch queue
bash wan2gp/install_wan2gp.sh
python3 wan2gp/run_batch.py --queue wan2gp/batch_queue.json --api-url http://127.0.0.1:7860

# 2. Preview or schedule YouTube Shorts uploads (place OAuth creds at wan2gp/client_secret.json)
python3 wan2gp/upload_youtube.py --dry-run
python3 wan2gp/upload_youtube.py --privacy private --schedule-hours 4
```

---

## Daily Autopilot Reports (WhatsApp / Telegram)

`wan2gp/daily_autopilot.py` renders, uploads and then reports **how many Shorts went up plus their direct links** (or an immediate error alert). Channels are optional and interchangeable — configure any one of them in `wan2gp/notify_config.json` (gitignored) or via CLI flags / environment variables:

| Channel | Config keys | Notes |
|---|---|---|
| WhatsApp from **your own number** (recommended, $0) | `wa_local_url` (default `http://127.0.0.1:4477/send`) | Local Baileys sender (`wan2gp/whatsapp_sender`) links your WhatsApp once by QR and delivers the report into your own "Message yourself" chat. No Meta account, no API key, no paid provider. |
| Telegram | `telegram_token`, `telegram_chat` | Free, no phone number limits, no WhatsApp involvement. |
| WhatsApp Cloud API (official) | `wa_cloud_phone_id`, `wa_cloud_token`, `wa_cloud_to` | Meta free tier: 1,000 service messages/month. Needs a Business portfolio + a number **not** already on WhatsApp (Meta gives you a free test sender). |
| CallMeBot (unofficial) | `callmebot_phone`, `callmebot_key` | Free personal API, but the bot is frequently *full* and its number changes; only usable while you hold a valid apikey. |

```bash
# verify the channel(s) before trusting the schedule
python3 wan2gp/daily_autopilot.py --notify-test
```

The free WhatsApp sender lives in `wan2gp/whatsapp_sender` (see its [README](./wan2gp/whatsapp_sender/README.md)):

```powershell
powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1
# then open http://127.0.0.1:4477/ and scan the QR once
```

`upload_youtube.py --result-json out.json` writes the per-video report (`id`, `url`, `publishAt`) that the daily summary is built from. Step-by-step account setup (Hebrew): [SETUP_HE.md](./SETUP_HE.md) · English account walkthrough: [SETUP_ACCOUNTS_EN.md](./SETUP_ACCOUNTS_EN.md).

## Security & Privacy

See [SECURITY.md](./SECURITY.md). Optional BYOK provider keys are used strictly per request and never persisted; YouTube OAuth credentials (`wan2gp/client_secret.json`, `wan2gp/token.json`) are strictly gitignored.

## License

This project is licensed under the [MIT License](./LICENSE).
