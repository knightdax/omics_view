"""Workbench capabilities exposed to the language-model agent.

Each tool is a named function with a JSON Schema the model can call. Handlers
call the same catalog, storage, and runner code as the HTTP API so the agent
cannot invent datasets, methods, or metrics the portal does not support.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from .auxiliary import cancer_full_names, clinical_coverage, label_summary
from .catalog import ANALYSIS_TOOLS, BENCHMARK_REPO, DATASETS, DATASET_BY_ID, METHODS, METRICS, OMICS, VERSIONS
from .database import get_job, list_benchmark_results, list_jobs, matrix_status
from .leaderboards import read_leaderboards
from .runners import (
    analysis_readiness,
    benchmark_readiness,
    bootstrap_repository,
    cancel_running_job,
    install_dependencies as runner_install_dependencies,
    install_r_analysis_packages as runner_install_r_analysis_packages,
    install_system_dependencies as runner_install_system_dependencies,
    launch_analysis,
    launch_benchmark,
    missing_system_requirements,
    runtime_capabilities,
)
from .settings import BENCHMARK_ROOT, LOGS_ROOT, RESULTS_ROOT
from .storage import (
    annotation_relative_path,
    list_download_files,
    query_features,
    search_features,
    study_annotation_summary,
)

# Imported lazily in handlers that start jobs to avoid a circular import with main.
MAX_TOOL_CHARS = 12000


def _compact(payload: Any, limit: int = MAX_TOOL_CHARS) -> Any:
    """Keep tool results inside a size the model can reason over."""
    if isinstance(payload, dict) and "matrices" in payload:
        matrices = []
        for matrix in payload.get("matrices") or []:
            sample_ids = matrix.get("sampleIds") or []
            rows = []
            for row in matrix.get("rows") or []:
                values = row.get("values") or []
                rows.append({
                    **{key: value for key, value in row.items() if key != "values"},
                    "sample_count": len(values),
                    "preview": values[:8],
                })
            matrices.append({
                "modality": matrix.get("modality"),
                "sample_count": len(sample_ids),
                "sample_preview": sample_ids[:8],
                "rows": rows,
                "missing": matrix.get("missing") or [],
                "sourceUrl": matrix.get("sourceUrl"),
                "importedAt": matrix.get("importedAt"),
            })
        payload = {**payload, "matrices": matrices, "note": "Sample values are previewed; full matrices remain in the query UI."}
    text = json.dumps(payload, ensure_ascii=False, default=str)
    if len(text) <= limit:
        return payload
    return {"truncated": True, "preview": text[: limit - 80], "original_characters": len(text)}


def _cancer_of(dataset_id: str) -> str:
    if dataset_id == "Pan-cancer":
        return "Pan-cancer"
    return dataset_id.removeprefix("GS-").removeprefix("Imp-")


def _study_card(
    dataset: Dict[str, object],
    full_names: Optional[Dict[str, str]] = None,
    coverage: Optional[Dict[str, Dict[str, object]]] = None,
) -> Dict[str, object]:
    names = full_names if full_names is not None else cancer_full_names(BENCHMARK_ROOT / "README.md")
    clinical = coverage if coverage is not None else clinical_coverage(
        BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv"
    )
    dataset_id = str(dataset["id"])
    task = str(dataset["task"])
    versions = dataset["versions"]  # type: ignore[index]
    annotation = annotation_relative_path(dataset_id, str(versions[0]))
    cancer = _cancer_of(dataset_id)
    return {
        **dataset,
        "annotation": annotation[0] if annotation else None,
        "cancer": cancer,
        "cancer_name": names.get(cancer),
        "label_summary": label_summary(dataset_id, task),
        "clinical": clinical.get(cancer),
    }


def list_studies(task: str = "", cancer: str = "", q: str = "") -> Dict[str, object]:
    needle = q.casefold()
    cancer_filter = cancer.casefold()
    full_names = cancer_full_names(BENCHMARK_ROOT / "README.md")
    coverage = clinical_coverage(
        BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv"
    )
    rows = []
    for item in DATASETS:
        cancer_code = _cancer_of(str(item["id"]))
        if task and str(item["task"]) != task:
            continue
        if cancer_filter and cancer_filter not in cancer_code.casefold() and cancer_filter not in str(item["name"]).casefold():
            continue
        blob = f"{item['id']} {item['name']} {cancer_code}".casefold()
        if needle and needle not in blob:
            continue
        rows.append(_study_card(item, full_names, coverage))
    return {"count": len(rows), "studies": rows}


def get_study(dataset: str, version: str = "Top") -> Dict[str, object]:
    item = DATASET_BY_ID.get(dataset)
    if not item:
        raise ValueError(f"Unknown study: {dataset}")
    card = _study_card(item)
    indexed = [
        row for row in matrix_status()
        if str(row["dataset"]) == dataset
    ]
    try:
        annotations = study_annotation_summary(dataset, version)
    except Exception as error:  # noqa: BLE001 - surface as part of the study card
        annotations = {"available": False, "reason": str(error)}
    return {"study": card, "indexed_matrices": indexed, "annotations": annotations}


def list_download_catalog(
    dataset: str = "",
    task: str = "",
    cancer: str = "",
    version: str = "",
    modality: str = "",
) -> Dict[str, object]:
    files = list_download_files()
    filtered = []
    for item in files:
        if dataset and item["dataset"] != dataset:
            continue
        if task and item["task"] != task:
            continue
        if cancer and cancer.casefold() not in str(item.get("cancer", "")).casefold():
            continue
        if version and item["version"] != version:
            continue
        if modality and item["modality"] != modality:
            continue
        filtered.append({
            "id": item["id"],
            "name": item["name"],
            "dataset": item["dataset"],
            "cancer": item["cancer"],
            "task": item["task"],
            "version": item["version"],
            "modality": item["modality"],
            "samples": item["samples"],
            "features": item["features"],
            "bytes": item["bytes"],
            "local": item["local"],
            "download_url": item["download_url"],
        })
    return {"count": len(filtered), "files": filtered[:80]}


def search_indexed_features(dataset: str, version: str = "Top", modality: str = "mRNA", q: str = "", limit: int = 20) -> Dict[str, object]:
    return {"dataset": dataset, "version": version, "modality": modality, "features": search_features(dataset, version, modality, q, limit)}


def query_study_features(dataset: str, version: str = "Top", modalities: Optional[List[str]] = None, features: Optional[List[str]] = None) -> Dict[str, object]:
    names = [name.strip() for name in (features or []) if name.strip()]
    if not names or len(names) > 20:
        raise ValueError("Provide 1 to 20 feature names")
    selected = modalities or ["mRNA"]
    return query_features(dataset, version, selected, names)


def inspect_runtime() -> Dict[str, object]:
    return {
        "runtime": runtime_capabilities(),
        "indexed_matrices": matrix_status(),
        "omics": OMICS,
        "versions": VERSIONS,
        "methods": METHODS,
        "metrics": METRICS,
        "analysis_tools": ANALYSIS_TOOLS,
        "benchmark_repository": BENCHMARK_REPO,
    }


def ingest_matrices(dataset: str, version: str = "Top", modalities: Optional[List[str]] = None) -> Dict[str, object]:
    from .main import ingest, IngestRequest

    return ingest(IngestRequest(dataset=dataset, version=version, modalities=modalities or ["mRNA"]))


def ingest_study_batch(
    datasets: Optional[List[str]] = None,
    versions: Optional[List[str]] = None,
    modalities: Optional[List[str]] = None,
    skip_existing: bool = True,
) -> Dict[str, object]:
    from .main import ingest_batch, BatchIngestRequest

    return ingest_batch(BatchIngestRequest(
        datasets=datasets or [],
        versions=versions,
        modalities=modalities or list(OMICS),
        skip_existing=skip_existing,
    ))


def check_benchmark(task: str, dataset: str, method: str, version: str = "Top", modality: str = "mRNA") -> Dict[str, object]:
    return benchmark_readiness({
        "task": task,
        "dataset": dataset,
        "version": version,
        "method": method,
        "modality": modality,
    })


def run_benchmark_job(
    task: str,
    dataset: str,
    method: str,
    version: str = "Top",
    modality: str = "mRNA",
    missing_rate: float = 0.3,
    k: int = 3,
    epochs: int = 10,
) -> Dict[str, object]:
    return launch_benchmark({
        "task": task,
        "dataset": dataset,
        "version": version,
        "method": method,
        "modality": modality,
        "missing_rate": missing_rate,
        "k": k,
        "epochs": epochs,
    })


def check_analysis(
    tool_id: str,
    dataset: str,
    version: str = "Top",
    modality: str = "mRNA",
    genes: Optional[List[str]] = None,
    group_a: str = "",
    group_b: str = "",
) -> Dict[str, object]:
    return analysis_readiness(tool_id, {
        "dataset": dataset,
        "version": version,
        "modality": modality,
        "genes": genes or [],
        "group_a": group_a,
        "group_b": group_b,
    })


def run_analysis_job(
    tool_id: str,
    dataset: str = "GS-BRCA",
    version: str = "Top",
    modality: str = "mRNA",
    genes: Optional[List[str]] = None,
    p_value_cutoff: float = 0.05,
    group_a: str = "",
    group_b: str = "",
    k: int = 3,
) -> Dict[str, object]:
    return launch_analysis(tool_id, {
        "dataset": dataset,
        "version": version,
        "modality": modality,
        "genes": genes or ["TP53"],
        "p_value_cutoff": p_value_cutoff,
        "group_a": group_a,
        "group_b": group_b,
        "k": k,
    })


def search_knowledge(source: str = "STRING", q: str = "", limit: int = 40) -> Dict[str, object]:
    import csv

    if source not in {"STRING", "KEGG", "clinical"}:
        raise ValueError("source must be STRING, KEGG, or clinical")
    if not q.strip():
        raise ValueError("q is required")
    files = {
        "STRING": BENCHMARK_ROOT / "Auxiliary_Resource/Knowledge_bases/STRING_mapping.csv",
        "KEGG": BENCHMARK_ROOT / "Auxiliary_Resource/Knowledge_bases/KEGG_mapping.csv",
        "clinical": BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv",
    }
    path = files[source]
    if not path.exists():
        raise RuntimeError("The official benchmark repository is not initialized; the knowledge base is unavailable")
    term = q.casefold()
    matches: List[Dict[str, str]] = []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if term in " ".join(str(value) for value in row.values()).casefold():
                matches.append(row)
                if len(matches) >= limit:
                    break
    return {"source": source, "query": q, "count": len(matches), "rows": matches}


def published_leaderboards() -> Dict[str, object]:
    return read_leaderboards(BENCHMARK_ROOT / "README.md")


def list_recent_jobs(limit: int = 20, kind: str = "") -> Dict[str, object]:
    jobs = list_jobs(limit)
    if kind:
        jobs = [job for job in jobs if str(job.get("kind")) == kind]
    return {"jobs": jobs}


def get_job_status(job_id: str) -> Dict[str, object]:
    job = get_job(job_id)
    if not job:
        raise ValueError(f"Job not found: {job_id}")
    return job


def get_job_log(job_id: str, tail_lines: int = 120) -> Dict[str, object]:
    """Read a bounded tail of a job log without exposing arbitrary files."""
    job = get_job(job_id)
    if not job:
        raise ValueError(f"Job not found: {job_id}")
    value = job.get("log_path")
    if not value:
        return {"job_id": job_id, "available": False, "status": job.get("status")}
    path = Path(str(value)).resolve()
    try:
        path.relative_to(LOGS_ROOT.resolve())
    except ValueError as error:
        raise ValueError("Job log is outside the managed log directory") from error
    if not path.is_file():
        return {"job_id": job_id, "available": False, "status": job.get("status")}
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    limit = max(10, min(int(tail_lines), 400))
    selected = lines[-limit:]
    return {
        "job_id": job_id,
        "available": True,
        "status": job.get("status"),
        "line_count": len(lines),
        "returned_lines": len(selected),
        "tail": "\n".join(selected),
    }


def _job_output_dir(job_id: str) -> tuple[Dict[str, object], Path]:
    job = get_job(job_id)
    if not job:
        raise ValueError(f"Job not found: {job_id}")
    result = job.get("result") or {}
    value = result.get("output_dir") if isinstance(result, dict) else None
    if not value and job.get("kind") == "analysis":
        # Failed analyses may still have scientifically useful partial output.
        value = RESULTS_ROOT / "analysis" / job_id
    if not value:
        raise ValueError("This job has no managed output directory")
    path = Path(str(value)).resolve()
    try:
        path.relative_to(RESULTS_ROOT.resolve())
    except ValueError as error:
        raise ValueError("Job output is outside the managed results directory") from error
    if not path.is_dir():
        raise ValueError("Job output directory does not exist")
    return job, path


def list_job_artifacts(job_id: str) -> Dict[str, object]:
    job, output_dir = _job_output_dir(job_id)
    artifacts = [
        {
            "name": str(path.relative_to(output_dir)),
            "bytes": path.stat().st_size,
            "text_readable": path.suffix.casefold() in {
                ".csv", ".tsv", ".json", ".txt", ".md", ".log",
            },
            "url": f"/api/jobs/{job_id}/artifacts/{path.relative_to(output_dir)}",
        }
        for path in sorted(output_dir.rglob("*"))
        if path.is_file()
    ]
    return {
        "job_id": job_id,
        "status": job.get("status"),
        "count": len(artifacts),
        "artifacts": artifacts,
    }


def read_job_artifact(
    job_id: str,
    artifact: str,
    max_characters: int = 16000,
) -> Dict[str, object]:
    """Read JSON/CSV/text output for interpretation; binary files stay links."""
    _job, output_dir = _job_output_dir(job_id)
    path = (output_dir / artifact).resolve()
    try:
        path.relative_to(output_dir)
    except ValueError as error:
        raise ValueError("Artifact path escapes the job output directory") from error
    if not path.is_file():
        raise ValueError(f"Artifact not found: {artifact}")
    if path.suffix.casefold() not in {".csv", ".tsv", ".json", ".txt", ".md", ".log"}:
        return {
            "job_id": job_id,
            "artifact": artifact,
            "bytes": path.stat().st_size,
            "readable": False,
            "url": f"/api/jobs/{job_id}/artifacts/{artifact}",
        }
    limit = max(1000, min(int(max_characters), 50000))
    text = path.read_text(encoding="utf-8", errors="replace")
    return {
        "job_id": job_id,
        "artifact": artifact,
        "bytes": path.stat().st_size,
        "readable": True,
        "truncated": len(text) > limit,
        "content": text[:limit],
        "url": f"/api/jobs/{job_id}/artifacts/{artifact}",
    }


def summarize_analysis_result(job_id: str) -> Dict[str, object]:
    """Return structured findings when available, plus evidence links."""
    job, output_dir = _job_output_dir(job_id)
    summary_path = output_dir / "analysis_summary.json"
    summary = (
        json.loads(summary_path.read_text(encoding="utf-8"))
        if summary_path.is_file()
        else None
    )
    return {
        "job_id": job_id,
        "status": job.get("status"),
        "message": job.get("message"),
        "summary": summary,
        "artifacts": list_job_artifacts(job_id)["artifacts"],
        "log_hint": (
            "Call get_job_log for execution diagnostics."
            if job.get("log_path")
            else None
        ),
    }


def wait_for_job(job_id: str, timeout_seconds: int = 90) -> Dict[str, object]:
    deadline = time.time() + max(5, min(timeout_seconds, 600))
    last = get_job(job_id)
    if not last:
        raise ValueError(f"Job not found: {job_id}")
    while time.time() < deadline:
        last = get_job(job_id) or last
        if str(last.get("status")) in {"completed", "failed", "cancelled"}:
            return last
        time.sleep(1.5)
    return {"status": last.get("status"), "timeout": True, "job": last, "hint": "The job is still running. Call get_job_status later or open /runs."}


def cancel_job(job_id: str) -> Dict[str, object]:
    return cancel_running_job(job_id)


def list_local_results(limit: int = 80) -> Dict[str, object]:
    return {"results": list_benchmark_results(limit)}


def bootstrap_official_repository() -> Dict[str, object]:
    return bootstrap_repository()


def install_dependencies(packages: Optional[List[str]] = None) -> Dict[str, object]:
    result = runner_install_dependencies(packages)
    return {**result, "manual_steps": missing_system_requirements()}


def install_r_analysis_packages(
    tool_ids: Optional[List[str]] = None,
    benchmark_methods: Optional[List[str]] = None,
) -> Dict[str, object]:
    return runner_install_r_analysis_packages(tool_ids, benchmark_methods)


def install_system_dependencies(packages: List[str]) -> Dict[str, object]:
    return runner_install_system_dependencies(packages)


def list_methods_and_tools() -> Dict[str, object]:
    return {
        "methods": METHODS,
        "metrics": METRICS,
        "analysis_tools": ANALYSIS_TOOLS,
        "omics": OMICS,
        "versions": VERSIONS,
        "study_ids": [item["id"] for item in DATASETS],
    }


TOOL_HANDLERS: Dict[str, Callable[..., Any]] = {
    "list_studies": list_studies,
    "get_study": get_study,
    "list_download_catalog": list_download_catalog,
    "search_indexed_features": search_indexed_features,
    "query_study_features": query_study_features,
    "inspect_runtime": inspect_runtime,
    "ingest_matrices": ingest_matrices,
    "ingest_study_batch": ingest_study_batch,
    "check_benchmark": check_benchmark,
    "run_benchmark_job": run_benchmark_job,
    "check_analysis": check_analysis,
    "run_analysis_job": run_analysis_job,
    "search_knowledge": search_knowledge,
    "published_leaderboards": published_leaderboards,
    "list_recent_jobs": list_recent_jobs,
    "get_job_status": get_job_status,
    "get_job_log": get_job_log,
    "list_job_artifacts": list_job_artifacts,
    "read_job_artifact": read_job_artifact,
    "summarize_analysis_result": summarize_analysis_result,
    "wait_for_job": wait_for_job,
    "cancel_job": cancel_job,
    "list_local_results": list_local_results,
    "bootstrap_official_repository": bootstrap_official_repository,
    "install_dependencies": install_dependencies,
    "install_r_analysis_packages": install_r_analysis_packages,
    "install_system_dependencies": install_system_dependencies,
    "list_methods_and_tools": list_methods_and_tools,
}

TOOL_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "name": "list_studies",
        "description": "List published MLOmics studies. Filter by task (classification, clustering, imputation), cancer code (BRCA, COAD, GBM, ...), or free-text query.",
        "parameters": {
            "type": "object",
            "properties": {
                "task": {"type": "string", "enum": ["", "classification", "clustering", "imputation"]},
                "cancer": {"type": "string", "description": "Cancer code such as BRCA, LIHC, or Pan-cancer"},
                "q": {"type": "string", "description": "Substring match on study id or name"},
            },
        },
    },
    {
        "name": "get_study",
        "description": "Return one study card plus indexed matrices and label or survival annotations.",
        "parameters": {
            "type": "object",
            "properties": {
                "dataset": {"type": "string", "description": "Study id, e.g. GS-BRCA, ACC, Imp-OV, Pan-cancer"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
            },
            "required": ["dataset"],
        },
    },
    {
        "name": "list_download_catalog",
        "description": "List published CSV matrices with sizes. Use before telling the user what to download.",
        "parameters": {
            "type": "object",
            "properties": {
                "dataset": {"type": "string"},
                "task": {"type": "string", "enum": ["", "classification", "clustering", "imputation"]},
                "cancer": {"type": "string"},
                "version": {"type": "string", "enum": ["", "Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["", "mRNA", "miRNA", "CNV", "Methy"]},
            },
        },
    },
    {
        "name": "search_indexed_features",
        "description": "Search gene or feature names in an ingested matrix. Requires the matrix to be indexed locally.",
        "parameters": {
            "type": "object",
            "properties": {
                "dataset": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]},
                "q": {"type": "string"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 50},
            },
            "required": ["dataset"],
        },
    },
    {
        "name": "query_study_features",
        "description": "Query 1-20 features across ingested omics matrices and return statistics plus a value preview.",
        "parameters": {
            "type": "object",
            "properties": {
                "dataset": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modalities": {"type": "array", "items": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]}},
                "features": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["dataset", "features"],
        },
    },
    {
        "name": "inspect_runtime",
        "description": "Report repository, Python, R, Docker, model dependencies, and indexed matrices.",
        "parameters": {"type": "object", "properties": {}},
    },
    {
        "name": "ingest_matrices",
        "description": "Download and index selected omics matrices for one study. Returns a background job.",
        "parameters": {
            "type": "object",
            "properties": {
                "dataset": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modalities": {"type": "array", "items": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]}},
            },
            "required": ["dataset"],
        },
    },
    {
        "name": "ingest_study_batch",
        "description": "Batch-ingest every requested study, scale, and omics type. Prefer skip_existing=true.",
        "parameters": {
            "type": "object",
            "properties": {
                "datasets": {"type": "array", "items": {"type": "string"}},
                "versions": {"type": "array", "items": {"type": "string"}},
                "modalities": {"type": "array", "items": {"type": "string"}},
                "skip_existing": {"type": "boolean"},
            },
            "required": ["datasets"],
        },
    },
    {
        "name": "check_benchmark",
        "description": "Check whether a benchmark run can start: matrices, labels, and method dependencies.",
        "parameters": {
            "type": "object",
            "properties": {
                "task": {"type": "string", "enum": ["classification", "clustering", "imputation"]},
                "dataset": {"type": "string"},
                "method": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]},
            },
            "required": ["task", "dataset", "method"],
        },
    },
    {
        "name": "run_benchmark_job",
        "description": "Launch an official benchmark. Use check_benchmark first. For imputation, missing_rate is 0.3, 0.5, or 0.7. For clustering, k is the cluster count.",
        "parameters": {
            "type": "object",
            "properties": {
                "task": {"type": "string", "enum": ["classification", "clustering", "imputation"]},
                "dataset": {"type": "string"},
                "method": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]},
                "missing_rate": {"type": "number"},
                "k": {"type": "integer"},
                "epochs": {"type": "integer"},
            },
            "required": ["task", "dataset", "method"],
        },
    },
    {
        "name": "check_analysis",
        "description": "Check whether a downstream analysis tool can run for the selected study, scale, omics, and genes.",
        "parameters": {
            "type": "object",
            "properties": {
                "tool_id": {"type": "string"},
                "dataset": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]},
                "genes": {"type": "array", "items": {"type": "string"}},
                "group_a": {"type": "string"},
                "group_b": {"type": "string"},
            },
            "required": ["tool_id", "dataset"],
        },
    },
    {
        "name": "run_analysis_job",
        "description": "Launch a registered analysis tool (heatmap, volcano, cox, kegg, gsea, ...). Use check_analysis first.",
        "parameters": {
            "type": "object",
            "properties": {
                "tool_id": {"type": "string"},
                "dataset": {"type": "string"},
                "version": {"type": "string", "enum": ["Top", "Aligned", "Original"]},
                "modality": {"type": "string", "enum": ["mRNA", "miRNA", "CNV", "Methy"]},
                "genes": {"type": "array", "items": {"type": "string"}},
                "p_value_cutoff": {"type": "number"},
                "group_a": {"type": "string", "description": "Optional label for contrast group A."},
                "group_b": {"type": "string", "description": "Optional label for contrast group B; omit for A versus all remaining groups."},
                "k": {"type": "integer", "minimum": 2, "maximum": 10},
            },
            "required": ["tool_id", "dataset"],
        },
    },
    {
        "name": "search_knowledge",
        "description": "Search STRING mappings, KEGG mappings, or clinical records from the official auxiliary files.",
        "parameters": {
            "type": "object",
            "properties": {
                "source": {"type": "string", "enum": ["STRING", "KEGG", "clinical"]},
                "q": {"type": "string"},
                "limit": {"type": "integer"},
            },
            "required": ["q"],
        },
    },
    {
        "name": "published_leaderboards",
        "description": "Read official published classification and imputation leaderboards from the benchmark README.",
        "parameters": {"type": "object", "properties": {}},
    },
    {
        "name": "list_recent_jobs",
        "description": "List ingest, benchmark, and analysis jobs with status and messages.",
        "parameters": {
            "type": "object",
            "properties": {
                "limit": {"type": "integer"},
                "kind": {"type": "string", "description": "Optional job kind filter such as ingest, benchmark, analysis"},
            },
        },
    },
    {
        "name": "get_job_status",
        "description": "Fetch one job by id, including metrics and artifact directory when complete.",
        "parameters": {
            "type": "object",
            "properties": {"job_id": {"type": "string"}},
            "required": ["job_id"],
        },
    },
    {
        "name": "get_job_log",
        "description": "Read a bounded tail of a managed job log. Use this to diagnose failed benchmark or analysis jobs.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string"},
                "tail_lines": {"type": "integer", "minimum": 10, "maximum": 400},
            },
            "required": ["job_id"],
        },
    },
    {
        "name": "list_job_artifacts",
        "description": "List generated files for a completed or failed job, including browser URLs and whether each file can be read as text.",
        "parameters": {
            "type": "object",
            "properties": {"job_id": {"type": "string"}},
            "required": ["job_id"],
        },
    },
    {
        "name": "read_job_artifact",
        "description": "Read a bounded JSON, CSV, TSV, text, Markdown, or log artifact so results can be interpreted in chat. Binary artifacts return a URL.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string"},
                "artifact": {"type": "string"},
                "max_characters": {"type": "integer", "minimum": 1000, "maximum": 50000},
            },
            "required": ["job_id", "artifact"],
        },
    },
    {
        "name": "summarize_analysis_result",
        "description": "Read the structured analysis summary and artifact evidence for a job. Use after wait_for_job before writing biological conclusions.",
        "parameters": {
            "type": "object",
            "properties": {"job_id": {"type": "string"}},
            "required": ["job_id"],
        },
    },
    {
        "name": "wait_for_job",
        "description": "Poll a job until it completes, fails, or the timeout elapses. Use after ingest, benchmark, or analysis launches.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string"},
                "timeout_seconds": {"type": "integer", "minimum": 5, "maximum": 600},
            },
            "required": ["job_id"],
        },
    },
    {
        "name": "cancel_job",
        "description": "Cancel a running benchmark, analysis, bootstrap, or dependency-install subprocess at the user's request.",
        "parameters": {
            "type": "object",
            "properties": {"job_id": {"type": "string"}},
            "required": ["job_id"],
        },
    },
    {
        "name": "list_local_results",
        "description": "List locally recorded benchmark metrics from completed jobs.",
        "parameters": {
            "type": "object",
            "properties": {"limit": {"type": "integer"}},
        },
    },
    {
        "name": "bootstrap_official_repository",
        "description": "Clone or update the official Cancer-Multi-Omics-Benchmark repository required for methods, knowledge, and leaderboards.",
        "parameters": {"type": "object", "properties": {}},
    },
    {
        "name": "install_dependencies",
        "description": (
            "Install missing Python dependencies for the registered methods into the interpreter "
            "that runs jobs. Omit packages to install everything currently missing. Only packages "
            "this project declares are accepted. Returns a background job; wait_for_job for the "
            "outcome, and report manual_steps for anything pip cannot install such as R."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "packages": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Optional pip names, for example xgboost or hydra-core.",
                }
            },
        },
    },
    {
        "name": "install_r_analysis_packages",
        "description": (
            "Install declared CRAN, Bioconductor, and allow-listed GitHub packages for "
            "selected R analyses or benchmark methods. "
            "Call only when the user explicitly asks to install or execute the blocked workflow. "
            "R itself must already be installed. Returns a background job."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "tool_ids": {
                    "type": "array",
                    "items": {
                        "type": "string",
                        "enum": [
                            "heatmap", "heatmap_2", "consensus_clustering",
                            "cluster_tracking", "expression_boxplot",
                            "expression_dotplot", "volcano", "gene_survival",
                            "cox", "pan_cancer_gene", "go", "go_2", "gsea",
                            "pathway",
                        ],
                    },
                },
                "benchmark_methods": {
                    "type": "array",
                    "items": {
                        "type": "string",
                        "enum": ["DeepCC", "SNF", "NEMO", "iClusterBayes", "moCluster"],
                    },
                },
            },
        },
    },
    {
        "name": "install_system_dependencies",
        "description": (
            "Install the allow-listed host prerequisites R, libomp, or libpng with Homebrew. "
            "Call only when the user explicitly asks for installation. Arbitrary packages "
            "and commands are rejected. Returns a background job."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "packages": {
                    "type": "array",
                    "items": {"type": "string", "enum": ["r", "libomp", "libpng"]},
                    "minItems": 1,
                }
            },
            "required": ["packages"],
        },
    },
    {
        "name": "list_methods_and_tools",
        "description": "Return every registered method, metric, analysis tool, omics type, and study id.",
        "parameters": {"type": "object", "properties": {}},
    },
]


def invoke_tool(name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
    handler = TOOL_HANDLERS.get(name)
    if not handler:
        return {"ok": False, "error": f"Unknown tool: {name}"}
    try:
        result = handler(**arguments)
        return {"ok": True, "tool": name, "result": _compact(result)}
    except TypeError as error:
        return {"ok": False, "tool": name, "error": f"Invalid arguments: {error}"}
    except Exception as error:  # noqa: BLE001 - tool failures are returned to the model
        return {"ok": False, "tool": name, "error": str(error)}
