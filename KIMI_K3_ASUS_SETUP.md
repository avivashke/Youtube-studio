# Kimi K3 in C — Asus Windows setup and connection to this project

This guide installs [FareedKhan-dev/kimi-k3-in-c](https://github.com/FareedKhan-dev/kimi-k3-in-c)
on the Asus Windows PC and wires it up so the YouTube automation project can call it as a
local LLM. It is a **standalone C99 inference engine** (CLI only, no HTTP server, no Python
runtime dependency for inference), so "connecting" it means building `bin/k3` and invoking
it from Python via `subprocess`.

> **Read this before starting.** The full checkpoint is **1.56 TB** and the packed trunk
> is **109 GB**. The engine runs in 8 GB of RAM, but it needs ~1.7 TB of free disk and a
> fast NVMe drive. If the Asus does not have that much free space, stop after the
> **Quick verification** step — the engine still builds and passes every test with no
> model at all, and `download-model.sh ... --layers 1` fetches only ~7 GB for trying the
> pipeline.

## 0. Where things live

| Item | Path on the Asus |
|---|---|
| This project (already cloned) | `C:\Users\aviva\Youtube-studio` |
| Kimi engine (to be cloned) | `C:\Users\aviva\kimi-k3-in-c` |
| Built binary | `C:\Users\aviva\kimi-k3-in-c\bin\k3.exe` |
| Model checkpoint (optional) | `C:\Users\aviva\k3model` |
| Packed trunk (optional) | `C:\Users\aviva\k3trunk` |

## 1. Install the toolchain (MSYS2 MinGW-w64)

The Makefile has a dedicated Windows branch that is only exercised by MSYS2's MinGW64
environment. You must open the **"MSYS2 MinGW x64"** shell, not the plain MSYS2 shell,
so `cc`/`make` resolve to the native-Windows toolchain.

1. Download the MSYS2 installer from <https://www.msys2.org> and install to `C:\msys64`.
2. Open **"MSYS2 MinGW x64"** from the Start menu.
3. Update the package database (run twice if prompted):

   ```bash
   pacman -Syu
   ```

4. Install the compiler, make, git and Python tooling:

   ```bash
   pacman -S --needed mingw-w64-x86_64-gcc mingw-w64-x86_64-make \
       mingw-w64-x86_64-libgomp git python
   ```

   `mingw-w64-x86_64-libgomp` is listed as an *optional* dependency of gcc in MSYS2, so
   install it explicitly — `-static` needs the static archive and the link fails with
   `cannot find -lgomp` otherwise.

5. Verify:

   ```bash
   gcc --version
   make --version
   python --version
   ```

## 2. Clone and build the engine

In the **MSYS2 MinGW x64** shell:

```bash
cd /c/Users/aviva
git clone https://github.com/FareedKhan-dev/kimi-k3-in-c.git
cd kimi-k3-in-c

make -j          # seconds
make test        # under a minute, no model needed
```

`make test` must end with `VERDICT: ENGINE MATCHES THE REFERENCE EXACTLY`. If it does not,
do not proceed to the model download.

Optional, build a portable binary (no `-march=native`):

```bash
make portable
```

The binary is `bin/k3.exe`.

## 3. Quick verification (no model)

```bash
./bin/k3 --version
./bin/k3 --help
./bin/k3 --list-presets
python tools/sim_cache.py tests/fixtures/expert_trace.bin
```

## 4. Full model setup (optional, needs ~1.7 TB free)

Only if the Asus has the space. In the MSYS2 shell:

```bash
cd /c/Users/aviva/kimi-k3-in-c

# Step 4a — doctor
./scripts/k3-doctor.sh

# Step 4b — Hugging Face token (read from env, never echoed)
export HF_TOKEN=hf_your_token_here
./scripts/download-model.sh /c/Users/aviva/k3model

# Step 4c — pack the trunk (put on the fastest disk)
./scripts/pack-trunk.sh /c/Users/aviva/k3model /c/Users/aviva/k3trunk

# Step 4d — run
./bin/k3 /c/Users/aviva/k3model --trunk /c/Users/aviva/k3trunk \
    --preset workstation --tok /c/Users/aviva/k3model \
    --prompt "The capital of France is" --gen 8 --incremental
```

To try the pipeline on a small disk first, fetch only the first layer (~7 GB):

```bash
./scripts/download-model.sh /c/Users/aviva/k3model --layers 1
```

## 5. Connect it to this project

The engine is CLI-only, so the connection is a Python wrapper that shells out to
`bin/k3.exe`. Add these to `wan2gp/notify_config.json` (gitignored) or set as
environment variables:

```json
{
  "kimi_k3_bin": "C:\\Users\\aviva\\kimi-k3-in-c\\bin\\k3.exe",
  "kimi_k3_model": "C:\\Users\\aviva\\k3model",
  "kimi_k3_trunk": "C:\\Users\\aviva\\k3trunk"
}
```

Minimal Python helper you can drop into `wan2gp/daily_autopilot.py` (or a new
`wan2gp/kimi_runner.py`) to generate text from a prompt file:

```python
import json
import subprocess
from pathlib import Path

def run_kimi(prompt: str, cfg: dict, gen: int = 64) -> str:
    bin_path = cfg["kimi_k3_bin"]
    model = cfg["kimi_k3_model"]
    trunk = cfg.get("kimi_k3_trunk")
    prompt_file = Path(cfg.get("tmp_dir", ".")) / "kimi_prompt.txt"
    prompt_file.write_text(prompt, encoding="utf-8")

    cmd = [bin_path, model, "--tok", model, "--prompt-file", str(prompt_file),
           "--gen", str(gen), "--incremental"]
    if trunk:
        cmd += ["--trunk", trunk, "--preset", "workstation"]
    out = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return out.stdout
```

Notes on integration:

- The engine prints the generated text between `--- generated text ---` markers; parse
  that block rather than the whole stdout.
- `--prompt-file` is preferred over `--prompt` for non-ASCII (Hebrew) because the shell
  re-encodes `argv` while a file is read verbatim.
- Without `--trunk`, the engine loads ~113.5 GB resident regardless of `--preset`.
- There is no HTTP API and no daemon; each call is a fresh process. For the daily
  pipeline (2–5 Shorts) this is fine, but expect minutes per call on an 8 GB machine.

## 6. PowerShell shortcuts (optional)

Add to your PowerShell profile or a `wan2gp\kimi.ps1` helper:

```powershell
$K3 = "C:\Users\aviva\kimi-k3-in-c\bin\k3.exe"
function k3-run {
    param([string]$Prompt, [int]$Gen = 32)
    $tmp = "$env:TEMP\kimi_prompt.txt"
    [System.IO.File]::WriteAllText($tmp, $Prompt, [System.Text.Encoding]::UTF8)
    & $K3 "C:\Users\aviva\k3model" --tok "C:\Users\aviva\k3model" `
        --prompt-file $tmp --gen $Gen --incremental `
        --trunk "C:\Users\aviva\k3trunk" --preset workstation
}
```

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `make: cc: not found` or wrong toolchain | You opened the plain MSYS2 shell. Reopen **"MSYS2 MinGW x64"**. |
| `cannot find -lgomp` at link time | `mingw-w64-x86_64-libgomp` not installed — install it (step 1.4). |
| `make test` fails | Do not download the model; fix the toolchain first. |
| Wrong tokens / garbage output | Partial download. Re-run `download-model.sh` and check the per-shard verification. |
| `FAIL` in the download verification | Stop. Re-download the named shard, do not proceed. |
| Out of disk during packing | Need ~1.7 TB free; use `--layers 1` for a smoke test instead. |
| Very slow (> 30 s/token) on 8 GB | Expected — the whole model streams from disk. More RAM only buys speed. |
