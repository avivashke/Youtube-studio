# Wan2GP Studio

A two-track AI video automation web application inspired by the `@mr.benshabat` workflow:

1. **Track 1 — Faceless Cartoon / Shorts Batch Pipeline (`Wan2GP`)**
   - Dark terminal batch queue UI (`5 episodes / night`, `0 credits`).
   - **Real LLM Script & Prompt Generator** powered by **Cloudflare Workers AI (`Llama 3.1`)** out of the box, plus optional BYOK support for **Claude 3.5 Sonnet**, **OpenAI GPT-4o Mini**, and **Google Gemini 2.0 Flash**.
   - Auto-generates `wan2gp/batch_queue.json`, `wan2gp/episodes_prompts.txt`, and ready-to-run local GPU scripts (`wan2gp/install_wan2gp.sh`, `wan2gp/run_batch.py`).

2. **Track 2 — Code-Driven Motion Graphics Studio (No After Effects)**
   - **6 visual templates**: `Editorial Cream`, `Dark Terminal`, `Bold Kinetic`, `Tech Blueprint`, `Studio Contrast`, `Modern Magazine`.
   - Live 60fps Canvas preview & direct in-browser video export (`MediaRecorder` + Web Audio synth beat) on Cloudflare Workers.
   - Local server-side Python + Pillow + FFmpeg MP4 renderer (`engine/render_motion.py`) with full Hebrew RTL support.

## Quick Start

### Deploy to Cloudflare Workers
```bash
npm install
npx wrangler deploy
```

### Run Locally (with Python + FFmpeg MP4 Engine)
```bash
node server.js
# Open http://localhost:3000
```

### Local GPU Batch Rendering (Wan2GP)
```bash
bash wan2gp/install_wan2gp.sh
python3 wan2gp/run_batch.py --queue wan2gp/batch_queue.json
```
