from __future__ import annotations

import csv
import json
import math
import os
import sqlite3
import urllib.error
import urllib.request
import zlib
from array import array
from pathlib import Path
from typing import Callable, Dict, Iterable, List, Optional, Tuple
from urllib.parse import quote

from .auxiliary import (
    CANCER_TYPE_LABEL_DATASETS,
    cancer_full_names,
    clinical_sample_labels,
    resolve_label_codes,
)
from .catalog import DATASET_BY_ID, OMICS, dataset_or_error
from .database import connect, utc_now
from .published_index import parse_tree, read_cache, write_cache
from .settings import BENCHMARK_ROOT, HF_BASE, HF_TREE_URL, RAW_DATA_ROOT, RUNTIME_ROOT

Progress = Callable[[float, str], None]


def matrix_relative_path(dataset: str, version: str, modality: str) -> str:
    info = dataset_or_error(dataset)
    task = info["task"]
    if task == "classification":
        if dataset == "Pan-cancer":
            return f"Classification_datasets/Pan-cancer/Original/Pan-cancer_{modality}.csv"
        cancer = dataset.removeprefix("GS-")
        suffix = "_top" if version == "Top" else "_aligned" if version == "Aligned" else ""
        return f"Classification_datasets/{dataset}/{version}/{cancer}_{modality}{suffix}.csv"
    if task == "clustering":
        suffix = "_top" if version == "Top" else "_aligned" if version == "Aligned" else ""
        return f"Clustering_datasets/{dataset}/{version}/{dataset}_{modality}{suffix}.csv"
    cancer = dataset.removeprefix("Imp-")
    return f"Imputation_datasets/{dataset}/Top/{cancer}_{modality}.csv"


def annotation_relative_path(dataset: str, version: str) -> Optional[Tuple[str, str]]:
    info = dataset_or_error(dataset)
    task = info["task"]
    if task == "classification":
        if dataset == "Pan-cancer":
            return "labels", "Classification_datasets/Pan-cancer/Original/Pan-cancer_label_num.csv"
        cancer = dataset.removeprefix("GS-")
        return "labels", f"Classification_datasets/{dataset}/{version}/{cancer}_label_num.csv"
    if task == "clustering":
        return "survival", f"Clustering_datasets/{dataset}/{version}/survival_{dataset}.csv"
    return None


def source_url(relative_path: str) -> str:
    encoded = "/".join(quote(part) for part in ("Main_Dataset/" + relative_path).split("/"))
    return f"{HF_BASE}/{encoded}?download=true"


def _download(relative_path: str, progress: Optional[Progress] = None) -> Tuple[Path, str]:
    destination = RAW_DATA_ROOT / relative_path
    url = source_url(relative_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists() and destination.stat().st_size > 0:
        return destination, url

    partial = destination.with_suffix(destination.suffix + ".part")
    request = urllib.request.Request(url, headers={"User-Agent": "MLOmics-Local-Workbench/1.0"})
    with urllib.request.urlopen(request, timeout=120) as response, partial.open("wb") as output:
        total = int(response.headers.get("content-length") or 0)
        downloaded = 0
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)
            downloaded += len(chunk)
            if progress and total:
                progress(min(0.45, downloaded / total * 0.45), f"Downloaded {downloaded / 1024 / 1024:.1f} / {total / 1024 / 1024:.1f} MB")
    os.replace(partial, destination)
    return destination, url


def _pack_values(values: Iterable[str]) -> Tuple[bytes, int, int, Optional[float], Optional[float], Optional[float]]:
    numbers = array("d")
    valid: List[float] = []
    missing = 0
    for raw in values:
        try:
            value = float(raw)
            if not math.isfinite(value):
                raise ValueError
            valid.append(value)
            numbers.append(value)
        except (TypeError, ValueError):
            numbers.append(float("nan"))
            missing += 1
    payload = zlib.compress(numbers.tobytes(), level=6)
    if not valid:
        return payload, 0, missing, None, None, None
    return payload, len(valid), missing, min(valid), max(valid), sum(valid) / len(valid)


def unpack_values(blob: bytes) -> List[Optional[float]]:
    values = array("d")
    values.frombytes(zlib.decompress(blob))
    return [value if math.isfinite(value) else None for value in values]


def ingest_matrix(dataset: str, version: str, modality: str, progress: Optional[Progress] = None) -> Dict[str, object]:
    info = dataset_or_error(dataset)
    if version not in info["versions"]:
        raise ValueError(f"{dataset} does not provide version {version}")
    if modality not in OMICS:
        raise ValueError(f"Unknown modality: {modality}")
    relative_path = matrix_relative_path(dataset, version, modality)
    csv_path, url = _download(relative_path, progress)
    matrix_id = f"{dataset}|{version}|{modality}"

    if progress:
        progress(0.48, "Parsing CSV header")
    with csv_path.open("r", newline="", encoding="utf-8-sig") as handle:
        reader = csv.reader(handle)
        header = next(reader)
        sample_ids = header[1:]
        feature_count = 0
        batch = []
        with connect() as connection:
            connection.execute(
                """
                INSERT INTO matrices(id, dataset, version, modality, source_url, raw_path, sample_ids_json, sample_count, feature_count, imported_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                ON CONFLICT(id) DO UPDATE SET
                    source_url=excluded.source_url, raw_path=excluded.raw_path,
                    sample_ids_json=excluded.sample_ids_json, sample_count=excluded.sample_count,
                    feature_count=0, imported_at=excluded.imported_at
                """,
                (
                    matrix_id, dataset, version, modality, url, str(csv_path),
                    json.dumps(sample_ids), len(sample_ids), utc_now(),
                ),
            )
            connection.execute("DELETE FROM feature_values WHERE matrix_id = ?", (matrix_id,))
            connection.commit()
            for row in reader:
                if not row:
                    continue
                feature = row[0].strip()
                if not feature:
                    continue
                packed, valid, missing, minimum, maximum, mean = _pack_values(row[1:])
                batch.append((matrix_id, feature, packed, valid, missing, minimum, maximum, mean))
                feature_count += 1
                if len(batch) >= 250:
                    connection.executemany(
                        """
                        INSERT OR REPLACE INTO feature_values
                        (matrix_id, feature, values_blob, valid_count, missing_count, min_value, max_value, mean_value)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        batch,
                    )
                    connection.commit()
                    batch.clear()
                    if progress:
                        fraction = min(1.0, handle.buffer.tell() / max(1, csv_path.stat().st_size))
                        progress(0.48 + fraction * 0.46, f"Indexed {feature_count:,} features")
            if batch:
                connection.executemany(
                    """
                    INSERT OR REPLACE INTO feature_values
                    (matrix_id, feature, values_blob, valid_count, missing_count, min_value, max_value, mean_value)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    batch,
                )
            connection.execute(
                """
                INSERT INTO matrices(id, dataset, version, modality, source_url, raw_path, sample_ids_json, sample_count, feature_count, imported_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    source_url=excluded.source_url, raw_path=excluded.raw_path,
                    sample_ids_json=excluded.sample_ids_json, sample_count=excluded.sample_count,
                    feature_count=excluded.feature_count, imported_at=excluded.imported_at
                """,
                (
                    matrix_id, dataset, version, modality, url, str(csv_path),
                    json.dumps(sample_ids), len(sample_ids), feature_count, utc_now(),
                ),
            )
            connection.commit()

    ingest_annotations(dataset, version)
    if progress:
        progress(1.0, "Database index ready")
    return {
        "dataset": dataset,
        "version": version,
        "modality": modality,
        "sample_count": len(sample_ids),
        "feature_count": feature_count,
        "source_url": url,
        "raw_path": str(csv_path),
    }


def ingest_annotations(dataset: str, version: str) -> None:
    annotation = annotation_relative_path(dataset, version)
    if not annotation:
        return
    annotation_type, relative_path = annotation
    csv_path, url = _download(relative_path)
    with csv_path.open("r", newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO annotations(dataset, version, annotation_type, source_url, payload_json, imported_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(dataset, version, annotation_type) DO UPDATE SET
                source_url=excluded.source_url, payload_json=excluded.payload_json, imported_at=excluded.imported_at
            """,
            (dataset, version, annotation_type, url, json.dumps(rows, ensure_ascii=False), utc_now()),
        )
        connection.commit()


def _annotation_rows(
    dataset: str, version: str, annotation_type: str, relative_path: str
) -> Tuple[List[Dict[str, str]], str, bool]:
    """Return annotation records, preferring the local cache over a fresh download."""
    with connect() as connection:
        cached = connection.execute(
            "SELECT payload_json, source_url FROM annotations WHERE dataset = ? AND version = ? AND annotation_type = ?",
            (dataset, version, annotation_type),
        ).fetchone()
    if cached:
        return json.loads(cached["payload_json"]), cached["source_url"], True
    csv_path, url = _download(relative_path)
    with csv_path.open("r", newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    with connect() as connection:
        connection.execute(
            """
            INSERT INTO annotations(dataset, version, annotation_type, source_url, payload_json, imported_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(dataset, version, annotation_type) DO UPDATE SET
                source_url=excluded.source_url, payload_json=excluded.payload_json, imported_at=excluded.imported_at
            """,
            (dataset, version, annotation_type, url, json.dumps(rows, ensure_ascii=False), utc_now()),
        )
        connection.commit()
    return rows, url, False


def _pick_column(fieldnames: Iterable[str], candidates: Iterable[str]) -> Optional[str]:
    lowered = {name.lower().strip(): name for name in fieldnames}
    for candidate in candidates:
        if candidate in lowered:
            return lowered[candidate]
    for key, name in lowered.items():
        if any(candidate in key for candidate in candidates):
            return name
    return None


def _sample_order(dataset: str, version: str) -> List[str]:
    """Sample order for a study, from the index when built, else the CSV header."""
    with connect() as connection:
        row = connection.execute(
            """
            SELECT sample_ids_json FROM matrices
            WHERE dataset = ? AND version = ? AND sample_count > 0
            ORDER BY imported_at LIMIT 1
            """,
            (dataset, version),
        ).fetchone()
    if row:
        return json.loads(row["sample_ids_json"])
    info = dataset_or_error(dataset)
    for modality in info["omics"]:
        path = RAW_DATA_ROOT / matrix_relative_path(dataset, version, modality)
        if path.is_file():
            with path.open("r", newline="", encoding="utf-8-sig") as handle:
                return next(csv.reader(handle))[1:]
    return []


def _label_names(dataset: str, version: str, values: List[str]) -> Dict[str, Dict[str, str]]:
    """Resolve numeric class codes to the cancer types they encode, when possible."""
    if dataset not in CANCER_TYPE_LABEL_DATASETS:
        return {}
    resolved = resolve_label_codes(
        _sample_order(dataset, version),
        values,
        clinical_sample_labels(
            BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv"
        ),
    )
    if not resolved:
        return {}
    full_names = cancer_full_names(BENCHMARK_ROOT / "README.md")
    return {
        code: {"code": cancer, "name": full_names.get(cancer, "")}
        for code, cancer in resolved.items()
    }


def _summarise_labels(rows: List[Dict[str, str]], names: Dict[str, Dict[str, str]]) -> Dict[str, object]:
    if not rows:
        return {"total": 0, "classes": []}
    column = _pick_column(rows[0].keys(), ["label", "class", "subtype"]) or next(iter(rows[0]))
    counts: Dict[str, int] = {}
    for row in rows:
        value = (row.get(column) or "").strip()
        counts[value or "Unlabeled"] = counts.get(value or "Unlabeled", 0) + 1

    def sort_key(item: Tuple[str, int]) -> Tuple[int, float, str]:
        try:
            return (0, float(item[0]), "")
        except ValueError:
            return (1, 0.0, item[0])

    total = sum(counts.values())
    classes = [
        {
            "label": label,
            "count": count,
            "share": round(count / total, 4) if total else 0.0,
            "code": names.get(label, {}).get("code"),
            "name": names.get(label, {}).get("name") or None,
        }
        for label, count in sorted(counts.items(), key=sort_key)
    ]
    return {"total": total, "column": column, "classes": classes, "named": bool(names)}


def _summarise_survival(rows: List[Dict[str, str]]) -> Dict[str, object]:
    if not rows:
        return {"total": 0, "fields": []}
    fields = list(rows[0].keys())
    status_column = _pick_column(fields, ["status", "event", "vital", "death"])
    time_column = _pick_column(fields, ["time", "days", "months", "survival", "followup", "follow_up"])
    events = 0
    censored = 0
    if status_column:
        for row in rows:
            raw = (row.get(status_column) or "").strip().lower()
            if raw in {"1", "1.0", "dead", "deceased", "yes", "true", "event"}:
                events += 1
            elif raw in {"0", "0.0", "alive", "living", "no", "false", "censored"}:
                censored += 1
    times: List[float] = []
    if time_column:
        for row in rows:
            try:
                value = float((row.get(time_column) or "").strip())
            except ValueError:
                continue
            if math.isfinite(value) and value >= 0:
                times.append(value)
    times.sort()
    follow_up = None
    if times:
        middle = len(times) // 2
        follow_up = {
            "min": times[0],
            "median": times[middle] if len(times) % 2 else (times[middle - 1] + times[middle]) / 2,
            "max": times[-1],
            "unit": time_column,
        }
    return {
        "total": len(rows),
        "fields": fields,
        "statusColumn": status_column,
        "timeColumn": time_column,
        "events": events,
        "censored": censored,
        "followUp": follow_up,
    }


def study_annotation_summary(dataset: str, version: str) -> Dict[str, object]:
    """Summarise a study's labels or survival records for the study overview page."""
    info = dataset_or_error(dataset)
    resolved = version if version in info["versions"] else info["versions"][0]
    annotation = annotation_relative_path(dataset, resolved)
    base = {"dataset": dataset, "version": resolved, "task": info["task"]}
    if not annotation:
        return {
            **base,
            "type": None,
            "available": False,
            "reason": "Imputation datasets do not include label files; evaluation uses masks generated from the missing rate.",
        }
    annotation_type, relative_path = annotation
    try:
        rows, url, cached = _annotation_rows(dataset, resolved, annotation_type, relative_path)
    except OSError as error:
        return {
            **base,
            "type": annotation_type,
            "available": False,
            "reason": f"Unable to read annotation file: {error}",
        }
    if annotation_type == "labels":
        column = _pick_column(rows[0].keys(), ["label", "class", "subtype"]) if rows else None
        values = [(row.get(column) or "").strip() for row in rows] if column else []
        summary = _summarise_labels(rows, _label_names(dataset, resolved, values))
    else:
        summary = _summarise_survival(rows)
    return {**base, "type": annotation_type, "available": True, "cached": cached, "sourceUrl": url, **summary}


def published_sizes(refresh: bool = False) -> Dict[str, int]:
    """Byte sizes of the published matrices, cached after the first lookup.

    The listing is fetched once and stored under runtime/; if the host is
    unreachable the download page simply reports sizes on demand instead.
    """
    cache = RUNTIME_ROOT / "published-sizes.json"
    if not refresh:
        cached = read_cache(cache)
        if cached:
            return cached
    request = urllib.request.Request(
        HF_TREE_URL, headers={"User-Agent": "MLOmics-Local-Workbench/1.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            entries = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        return {}
    sizes = parse_tree(entries, prefix="Main_Dataset/")
    if sizes:
        write_cache(cache, sizes, HF_TREE_URL)
    return sizes


def list_download_files() -> List[Dict[str, object]]:
    """Describe every published matrix without downloading it first."""
    published_top_features = {"mRNA": 5000, "miRNA": 200, "CNV": 5000, "Methy": 5000}
    remote_sizes = published_sizes()
    with connect() as connection:
        indexed_rows = connection.execute(
            """
            SELECT dataset, version, modality, sample_count, feature_count
            FROM matrices
            WHERE feature_count > 0
            """
        ).fetchall()
    indexed = {
        (row["dataset"], row["version"], row["modality"]): row
        for row in indexed_rows
    }
    files: List[Dict[str, object]] = []
    for dataset, info in DATASET_BY_ID.items():
        cancer = "Pan-cancer" if dataset == "Pan-cancer" else dataset.removeprefix("GS-").removeprefix("Imp-")
        for version in info["versions"]:
            for modality in info["omics"]:
                relative_path = matrix_relative_path(dataset, version, modality)
                local_path = RAW_DATA_ROOT / relative_path
                row = indexed.get((dataset, version, modality))
                query = f"dataset={quote(dataset)}&version={quote(version)}&modality={quote(modality)}"
                files.append({
                    "id": f"{dataset}|{version}|{modality}",
                    "name": Path(relative_path).name,
                    "dataset": dataset,
                    "cancer": cancer,
                    "task": info["task"],
                    "version": version,
                    "modality": modality,
                    "samples": row["sample_count"] if row else info["published_samples"],
                    "features": row["feature_count"] if row else published_top_features.get(modality) if version == "Top" else None,
                    "bytes": (
                        local_path.stat().st_size
                        if local_path.is_file()
                        else remote_sizes.get(relative_path)
                    ),
                    "format": "CSV",
                    "local": local_path.is_file(),
                    "download_url": f"/api/data/download?{query}",
                })
    return files


def download_matrix_file(dataset: str, version: str, modality: str) -> Path:
    info = dataset_or_error(dataset)
    if version not in info["versions"]:
        raise ValueError(f"{dataset} does not provide version {version}")
    if modality not in OMICS:
        raise ValueError(f"Unknown modality: {modality}")
    path, _ = _download(matrix_relative_path(dataset, version, modality))
    return path


def query_features(dataset: str, version: str, modalities: List[str], features: List[str]) -> Dict[str, object]:
    matrices = []
    with connect() as connection:
        for modality in modalities:
            matrix_id = f"{dataset}|{version}|{modality}"
            matrix = connection.execute(
                "SELECT * FROM matrices WHERE id = ? AND feature_count > 0",
                (matrix_id,),
            ).fetchone()
            if not matrix:
                raise LookupError(f"Matrix has not been ingested: {dataset} / {version} / {modality}")
            rows = []
            missing = []
            for feature in features:
                row = connection.execute(
                    "SELECT * FROM feature_values WHERE matrix_id = ? AND feature = ? COLLATE NOCASE",
                    (matrix_id, feature),
                ).fetchone()
                if not row:
                    missing.append(feature)
                    continue
                rows.append(
                    {
                        "feature": row["feature"],
                        "values": unpack_values(row["values_blob"]),
                        "stats": {
                            "valid": row["valid_count"], "missing": row["missing_count"],
                            "min": row["min_value"], "max": row["max_value"], "mean": row["mean_value"],
                        },
                    }
                )
            matrices.append(
                {
                    "modality": modality,
                    "sampleIds": json.loads(matrix["sample_ids_json"]),
                    "rows": rows,
                    "missing": missing,
                    "sourceUrl": matrix["source_url"],
                    "rawPath": matrix["raw_path"],
                    "importedAt": matrix["imported_at"],
                }
            )
        annotation = connection.execute(
            "SELECT * FROM annotations WHERE dataset = ? AND version = ?",
            (dataset, version),
        ).fetchone()
    annotation_payload = None
    if annotation:
        annotation_payload = {
            "type": annotation["annotation_type"],
            "records": json.loads(annotation["payload_json"]),
            "sourceUrl": annotation["source_url"],
        }
    return {"dataset": dataset, "version": version, "matrices": matrices, "annotations": annotation_payload}


def search_features(dataset: str, version: str, modality: str, query: str, limit: int = 20) -> List[str]:
    matrix_id = f"{dataset}|{version}|{modality}"
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT feature FROM feature_values
            WHERE matrix_id = ? AND feature LIKE ? COLLATE NOCASE
            ORDER BY CASE WHEN feature = ? COLLATE NOCASE THEN 0 ELSE 1 END, feature
            LIMIT ?
            """,
            (matrix_id, f"{query}%", query, limit),
        ).fetchall()
    return [row["feature"] for row in rows]
