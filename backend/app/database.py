from __future__ import annotations

import json
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Iterator, List, Optional

from .settings import DATABASE_PATH, ensure_directories

_write_lock = threading.RLock()


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    ensure_directories()
    connection = sqlite3.connect(str(DATABASE_PATH), timeout=60, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 60000")
    try:
        yield connection
    finally:
        connection.close()


def initialize_database() -> None:
    with _write_lock, connect() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS matrices (
                id TEXT PRIMARY KEY,
                dataset TEXT NOT NULL,
                version TEXT NOT NULL,
                modality TEXT NOT NULL,
                source_url TEXT NOT NULL,
                raw_path TEXT NOT NULL,
                sample_ids_json TEXT NOT NULL,
                sample_count INTEGER NOT NULL,
                feature_count INTEGER NOT NULL,
                imported_at TEXT NOT NULL,
                UNIQUE(dataset, version, modality)
            );

            CREATE TABLE IF NOT EXISTS feature_values (
                matrix_id TEXT NOT NULL REFERENCES matrices(id) ON DELETE CASCADE,
                feature TEXT COLLATE NOCASE NOT NULL,
                values_blob BLOB NOT NULL,
                valid_count INTEGER NOT NULL,
                missing_count INTEGER NOT NULL,
                min_value REAL,
                max_value REAL,
                mean_value REAL,
                PRIMARY KEY(matrix_id, feature)
            );

            CREATE INDEX IF NOT EXISTS idx_feature_values_lookup
            ON feature_values(matrix_id, feature COLLATE NOCASE);

            CREATE TABLE IF NOT EXISTS annotations (
                dataset TEXT NOT NULL,
                version TEXT NOT NULL,
                annotation_type TEXT NOT NULL,
                source_url TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                imported_at TEXT NOT NULL,
                PRIMARY KEY(dataset, version, annotation_type)
            );

            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                kind TEXT NOT NULL,
                task TEXT,
                dataset TEXT,
                method TEXT,
                status TEXT NOT NULL,
                progress REAL NOT NULL DEFAULT 0,
                message TEXT NOT NULL DEFAULT '',
                params_json TEXT NOT NULL,
                result_json TEXT,
                log_path TEXT,
                created_at TEXT NOT NULL,
                started_at TEXT,
                finished_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);

            CREATE TABLE IF NOT EXISTS benchmark_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
                task TEXT NOT NULL,
                dataset TEXT NOT NULL,
                method TEXT NOT NULL,
                metric TEXT NOT NULL,
                value REAL,
                source TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_results_task_dataset
            ON benchmark_results(task, dataset, metric);

            CREATE TABLE IF NOT EXISTS knowledge_links (
                source TEXT NOT NULL,
                gene TEXT COLLATE NOCASE NOT NULL,
                target TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                PRIMARY KEY(source, gene, target)
            );

            CREATE INDEX IF NOT EXISTS idx_knowledge_gene
            ON knowledge_links(gene COLLATE NOCASE, source);
            """
        )
        connection.execute("PRAGMA optimize")
        connection.commit()


def mark_interrupted_jobs() -> None:
    """Close jobs whose worker threads could not survive a service restart."""
    now = utc_now()
    with _write_lock, connect() as connection:
        connection.execute(
            """
            UPDATE jobs
            SET status = 'failed',
                message = 'The service restarted and interrupted this job; please submit it again',
                finished_at = ?
            WHERE status IN ('queued', 'running')
            """,
            (now,),
        )
        connection.commit()


def create_job(kind: str, params: Dict[str, Any]) -> Dict[str, Any]:
    job_id = uuid.uuid4().hex
    now = utc_now()
    row = {
        "id": job_id,
        "kind": kind,
        "task": params.get("task"),
        "dataset": params.get("dataset"),
        "method": params.get("method"),
        "status": "queued",
        "progress": 0.0,
        "message": "Queued",
        "params_json": json.dumps(params, ensure_ascii=False),
        "created_at": now,
    }
    with _write_lock, connect() as connection:
        connection.execute(
            """
            INSERT INTO jobs(id, kind, task, dataset, method, status, progress, message, params_json, created_at)
            VALUES(:id, :kind, :task, :dataset, :method, :status, :progress, :message, :params_json, :created_at)
            """,
            row,
        )
        connection.commit()
    return get_job(job_id) or row


def update_job(job_id: str, **fields: Any) -> None:
    allowed = {
        "status", "progress", "message", "result_json", "log_path",
        "started_at", "finished_at",
    }
    updates = {key: value for key, value in fields.items() if key in allowed}
    if not updates:
        return
    clause = ", ".join(f"{key} = ?" for key in updates)
    with _write_lock, connect() as connection:
        connection.execute(
            f"UPDATE jobs SET {clause} WHERE id = ?",
            [*updates.values(), job_id],
        )
        connection.commit()


def _job_dict(row: sqlite3.Row) -> Dict[str, Any]:
    result = dict(row)
    result["params"] = json.loads(result.pop("params_json") or "{}")
    raw_result = result.pop("result_json")
    result["result"] = json.loads(raw_result) if raw_result else None
    return result


def get_job(job_id: str) -> Optional[Dict[str, Any]]:
    with connect() as connection:
        row = connection.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
    return _job_dict(row) if row else None


def list_jobs(limit: int = 50) -> List[Dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            "SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
    return [_job_dict(row) for row in rows]


def matrix_status() -> List[Dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            """
            SELECT dataset, version, modality, sample_count, feature_count, imported_at, raw_path
            FROM matrices
            WHERE feature_count > 0
            ORDER BY dataset, version, modality
            """
        ).fetchall()
    return [dict(row) for row in rows]


def save_benchmark_metrics(
    job_id: str,
    task: str,
    dataset: str,
    method: str,
    metrics: Dict[str, float],
    source: str,
) -> None:
    if not metrics:
        return
    now = utc_now()
    with _write_lock, connect() as connection:
        connection.executemany(
            """
            INSERT INTO benchmark_results(job_id, task, dataset, method, metric, value, source, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [(job_id, task, dataset, method, metric, value, source, now) for metric, value in metrics.items()],
        )
        connection.commit()


def list_benchmark_results(limit: int = 500) -> List[Dict[str, Any]]:
    with connect() as connection:
        rows = connection.execute(
            "SELECT * FROM benchmark_results ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(row) for row in rows]
