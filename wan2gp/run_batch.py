#!/usr/bin/env python3
"""
Wan2GP Nightly Batch Runner (Track 1 — 5 Episodes / Night, 0 Credits)
Reads batch_queue.json exported from Wan2GP Studio and submits each episode
sequentially to a local Wan2GP installation (or Gradio API endpoint).
"""

import argparse
import json
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path


def run_episode_via_gradio(ep: dict, api_url: str, output_dir: Path) -> bool:
    """Submits a single episode prompt to a running local Wan2GP Gradio server."""
    try:
        from gradio_client import Client
    except ImportError:
        print("Install gradio_client for API mode: pip install gradio_client", file=sys.stderr)
        return False

    client = Client(api_url)
    print(f"  -> Sending prompt to Wan2GP at {api_url} (model={ep.get('model')})...")
    result = client.predict(
        prompt=ep["scenePrompt"],
        negative_prompt=ep.get("negativePrompt", "blurry, watermark, distorted, low quality"),
        resolution=ep.get("resolution", "1080p"),
        video_length=ep.get("frames", 81),
        api_name="/generate_video",
    )
    print(f"  -> Saved output: {result}")
    return True


def main():
    parser = argparse.ArgumentParser(description="Run Wan2GP nightly batch queue")
    parser.add_argument("--queue", default="wan2gp/batch_queue.json", help="Path to batch_queue.json")
    parser.add_argument("--wan2gp-dir", default="./Wan2GP", help="Path to local Wan2GP repo")
    parser.add_argument("--api-url", default="http://127.0.0.1:7860", help="Running Wan2GP Gradio URL")
    parser.add_argument("--output-dir", default="outputs/wan2gp", help="Directory for rendered videos")
    parser.add_argument("--dry-run", action="store_true", help="Print queue plan without calling GPU")
    args = parser.parse_args()

    queue_path = Path(args.queue)
    if not queue_path.exists():
        print(f"Queue file not found: {queue_path}", file=sys.stderr)
        sys.exit(1)

    with open(queue_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    episodes = data.get("episodes", [])
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    print("============================================================")
    print(f" * Wan2GP · Nightly Batch Queue ({len(episodes)} episodes)")
    print(f"   Started: {datetime.now().strftime('%I:%M %p')} | Credits used: 0")
    print("============================================================")

    for idx, ep in enumerate(episodes, start=1):
        title = ep.get("title", f"Episode {idx}")
        model = ep.get("model", "Wan2.1 Text2Video 14B")
        print(f"\n[{idx}/{len(episodes)}] {title}  ({model})")
        print(f"  Prompt: {ep.get('scenePrompt', '')[:120]}...")

        if args.dry_run:
            time.sleep(0.4)
            print("  [dry-run] Ready for GPU execution.")
            continue

        ok = run_episode_via_gradio(ep, args.api_url, out_dir)
        if not ok:
            print("  Tip: Start Wan2GP first with: cd Wan2GP && python wgp.py --listen")
            sys.exit(1)

    print("\nBatch finished! Total credits used: 0.")


if __name__ == "__main__":
    main()
