#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${MLOMICS_BENCHMARK_ROOT:-$PROJECT_DIR/runtime/Cancer-Multi-Omics-Benchmark}"

mkdir -p "$(dirname "$TARGET")"
if [[ -d "$TARGET/.git" ]]; then
  git -C "$TARGET" pull --ff-only
else
  git clone --depth 1 https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark.git "$TARGET"
fi

echo "Official benchmark repository ready: $TARGET"
