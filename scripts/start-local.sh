#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

export NEXT_PUBLIC_MLOMICS_API="${NEXT_PUBLIC_MLOMICS_API:-http://127.0.0.1:8000}"
export MLOMICS_DATA_ROOT="${MLOMICS_DATA_ROOT:-$PROJECT_DIR/data}"
export MLOMICS_RUNTIME_ROOT="${MLOMICS_RUNTIME_ROOT:-$PROJECT_DIR/runtime}"
export MLOMICS_DATABASE="${MLOMICS_DATABASE:-$PROJECT_DIR/data/mlomics.sqlite3}"
export MLOMICS_BENCHMARK_ROOT="${MLOMICS_BENCHMARK_ROOT:-$PROJECT_DIR/runtime/Cancer-Multi-Omics-Benchmark}"

mkdir -p "$MLOMICS_DATA_ROOT" "$MLOMICS_RUNTIME_ROOT"

PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"
if [[ ! -x "$PYTHON_BIN" ]]; then
  PYTHON_BIN="python3"
fi

"$PYTHON_BIN" -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!
npm run dev &
FRONTEND_PID=$!

cleanup() {
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "MLOmics local platform"
echo "Frontend: http://127.0.0.1:3000"
echo "Backend:  http://127.0.0.1:8000/docs"
wait
