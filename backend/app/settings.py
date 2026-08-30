from __future__ import annotations

import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RUNTIME_ROOT = Path(os.getenv("MLOMICS_RUNTIME_ROOT", PROJECT_ROOT / "runtime")).resolve()
DATA_ROOT = Path(os.getenv("MLOMICS_DATA_ROOT", PROJECT_ROOT / "data")).resolve()
RAW_DATA_ROOT = DATA_ROOT / "raw" / "Main_Dataset"
DATABASE_PATH = Path(os.getenv("MLOMICS_DATABASE", DATA_ROOT / "mlomics.sqlite3")).resolve()
RESULTS_ROOT = DATA_ROOT / "results"
LOGS_ROOT = DATA_ROOT / "logs"
BENCHMARK_ROOT = Path(
    os.getenv("MLOMICS_BENCHMARK_ROOT", RUNTIME_ROOT / "Cancer-Multi-Omics-Benchmark")
).resolve()

HF_BASE = "https://huggingface.co/datasets/AIBIC/MLOmics/resolve/main"
# Lists every published file with its size, so the download page can show sizes
# before anything is fetched.
HF_TREE_URL = (
    "https://huggingface.co/api/datasets/AIBIC/MLOmics/tree/main/Main_Dataset?recursive=1"
)
GITHUB_REPOSITORY = "https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark.git"


def ensure_directories() -> None:
    for path in [RUNTIME_ROOT, RAW_DATA_ROOT, RESULTS_ROOT, LOGS_ROOT, DATABASE_PATH.parent]:
        path.mkdir(parents=True, exist_ok=True)
