#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKIP_BENCHMARK=false

for argument in "$@"; do
  case "$argument" in
    --skip-benchmark) SKIP_BENCHMARK=true ;;
    --help|-h)
      echo "Usage: ./scripts/deploy-local.sh [--skip-benchmark]"
      echo "  --skip-benchmark  Do not clone or update Cancer-Multi-Omics-Benchmark."
      exit 0
      ;;
    *)
      echo "Unknown option: $argument" >&2
      exit 2
      ;;
  esac
done

for command in node npm python3 git; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Missing required command: $command" >&2
    exit 1
  fi
done

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if (( NODE_MAJOR < 22 )); then
  echo "Node.js 22 or newer is required (current: $(node --version))." >&2
  exit 1
fi

cd "$PROJECT_DIR"

echo "[1/4] Installing frontend dependencies..."
npm ci

echo "[2/4] Preparing Python environment..."
./scripts/setup-python.sh

if [[ "$SKIP_BENCHMARK" == false ]]; then
  echo "[3/4] Preparing the official benchmark runner..."
  ./scripts/bootstrap-benchmark.sh
else
  echo "[3/4] Skipping official benchmark runner."
fi

echo "[4/4] Starting MLOmics local platform..."
exec ./scripts/start-local.sh
