"""File sizes published alongside the dataset, read without downloading it.

The download page needs a size per matrix before anything is fetched, and the
dataset host exposes that in its tree listing. Parsing and caching live here,
free of web-framework imports, so the behaviour stays unit-testable.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Iterable, Mapping


def parse_tree(entries: Iterable[Mapping[str, object]], prefix: str = "") -> Dict[str, int]:
    """Map file path to byte size, dropping `prefix` so keys match matrix paths."""
    sizes: Dict[str, int] = {}
    for entry in entries:
        if entry.get("type") != "file":
            continue
        path = entry.get("path")
        size = entry.get("size")
        if not isinstance(path, str) or not isinstance(size, int) or size <= 0:
            continue
        if prefix and not path.startswith(prefix):
            continue
        sizes[path[len(prefix):]] = size
    return sizes


def read_cache(cache: Path) -> Dict[str, int]:
    """Return a previously stored index, or nothing if it is absent or damaged."""
    if not cache.is_file():
        return {}
    try:
        payload = json.loads(cache.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {}
    sizes = payload.get("sizes") if isinstance(payload, dict) else None
    if not isinstance(sizes, dict):
        return {}
    return {key: value for key, value in sizes.items() if isinstance(value, int) and value > 0}


def write_cache(cache: Path, sizes: Mapping[str, int], source: str) -> None:
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(
        json.dumps({"source": source, "sizes": dict(sizes)}, indent=1),
        encoding="utf-8",
    )
