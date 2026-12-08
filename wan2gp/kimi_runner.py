#!/usr/bin/env python3
"""Optional helper: run the local kimi-k3-in-c engine (built on the Asus PC) and
return its generated text. This is NOT wired into daily_autopilot.py by default —
the pipeline still uses the Wan2GP Studio API. Import run_kimi() where you want a
local fallback, or run this file directly for a smoke test.

Config (any of): wan2gp/notify_config.json keys kimi_k3_bin/kimi_k3_model/
kimi_k3_trunk, or environment variables KIMI_K3_BIN/KIMI_K3_MODEL/KIMI_K3_TRUNK.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOTIFY_CONFIG = ROOT / "wan2gp" / "notify_config.json"


def _cfg() -> dict:
    cfg = {}
    if NOTIFY_CONFIG.exists():
        try:
            cfg = json.loads(NOTIFY_CONFIG.read_text(encoding="utf-8"))
        except Exception:
            cfg = {}
    return {
        "kimi_k3_bin": os.environ.get("KIMI_K3_BIN", cfg.get("kimi_k3_bin", "")),
        "kimi_k3_model": os.environ.get("KIMI_K3_MODEL", cfg.get("kimi_k3_model", "")),
        "kimi_k3_trunk": os.environ.get("KIMI_K3_TRUNK", cfg.get("kimi_k3_trunk", "")),
    }


def run_kimi(prompt: str, gen: int = 64, preset: str = "workstation") -> str:
    """Generate text with the local engine. Raises RuntimeError on failure."""
    cfg = _cfg()
    bin_path = cfg["kimi_k3_bin"]
    model = cfg["kimi_k3_model"]
    trunk = cfg["kimi_k3_trunk"]
    if not bin_path or not model:
        raise RuntimeError(
            "Kimi not configured: set kimi_k3_bin and kimi_k3_model in "
            "wan2gp/notify_config.json or via KIMI_K3_BIN/KIMI_K3_MODEL env vars."
        )
    if not Path(bin_path).exists():
        raise RuntimeError(f"Kimi binary not found: {bin_path}")

    with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".txt") as f:
        f.write(prompt)
        prompt_file = f.name

    cmd = [bin_path, model, "--tok", model, "--prompt-file", prompt_file,
           "--gen", str(gen), "--incremental"]
    if trunk:
        cmd += ["--trunk", trunk, "--preset", preset]

    try:
        proc = subprocess.run(cmd, capture_output=True, text=True)
    finally:
        try:
            os.unlink(prompt_file)
        except OSError:
            pass

    if proc.returncode != 0:
        raise RuntimeError(f"kimi exited {proc.returncode}: {proc.stderr.strip()}")

    # The engine prints generated text between these markers.
    text = proc.stdout
    start = text.find("--- generated text ---")
    end = text.find("----------------------", start)
    if start != -1 and end != -1:
        return text[start + len("--- generated text ---"):end].strip()
    return text.strip()


def main() -> int:
    prompt = " ".join(sys.argv[1:]) or "The capital of France is"
    try:
        print(run_kimi(prompt))
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
