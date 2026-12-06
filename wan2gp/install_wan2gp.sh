#!/usr/bin/env bash
# Wan2GP Local GPU Installer (Track 1 — Zero Credits, Unlimited Batch Rendering)
# Upstream repo: https://github.com/deepbeepmeep/Wan2GP

set -euo pipefail

INSTALL_DIR="${1:-./Wan2GP}"

echo "=========================================="
echo "  Wan2GP Local GPU Setup (0 Credits)"
echo "=========================================="

if ! command -v nvidia-smi >/dev/null 2>&1; then
  echo "WARNING: nvidia-smi not detected. Wan2GP requires an NVIDIA GPU (8GB+ VRAM recommended)."
fi

if [ ! -d "$INSTALL_DIR" ]; then
  echo "[1/4] Cloning deepbeepmeep/Wan2GP..."
  git clone https://github.com/deepbeepmeep/Wan2GP.git "$INSTALL_DIR"
else
  echo "[1/4] Updating existing Wan2GP repository..."
  git -C "$INSTALL_DIR" pull --ff-only
fi

cd "$INSTALL_DIR"

echo "[2/4] Creating Python virtual environment..."
python3 -m venv .venv
source .venv/bin/activate

echo "[3/4] Installing PyTorch with CUDA 12.4..."
pip install --upgrade pip
pip install torch==2.6.0 torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124

echo "[4/4] Installing Wan2GP requirements..."
pip install -r requirements.txt

echo ""
echo "Setup complete!"
echo "To launch Wan2GP UI:   cd $INSTALL_DIR && source .venv/bin/activate && python wgp.py"
echo "To run nightly batch:  python ../wan2gp/run_batch.py --queue ../wan2gp/batch_queue.json"
