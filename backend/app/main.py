from __future__ import annotations

import json
import mimetypes
import os
import threading
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from .catalog import (
    ANALYSIS_TOOLS,
    BENCHMARK_REPO,
    DATASETS,
    METHODS,
    METRICS,
    OMICS,
    VERSIONS,
)
from .database import (
    create_job,
    get_job,
    initialize_database,
    list_benchmark_results,
    list_jobs,
    mark_interrupted_jobs,
    matrix_status,
    update_job,
    utc_now,
)
from .runners import (
    analysis_readiness,
    benchmark_readiness,
    bootstrap_repository,
    cancel_running_job,
    launch_analysis,
    launch_benchmark,
    runtime_capabilities,
)
from .auxiliary import cancer_full_names, clinical_coverage, label_summary
from .leaderboards import read_leaderboards
from .settings import BENCHMARK_ROOT, DATABASE_PATH, LOGS_ROOT, RESULTS_ROOT, ensure_directories
from .storage import (
    annotation_relative_path,
    download_matrix_file,
    ingest_matrix,
    list_download_files,
    query_features,
    search_features,
    study_annotation_summary,
)

_ingest_queue_lock = threading.Lock()

app = FastAPI(
    title="MLOmics Local Workbench API",
    version="1.0.0",
    description="Local database, job runner, and analysis API for Cancer-Multi-Omics-Benchmark.",
)


def configured_cors_origins() -> List[str]:
    default_origins = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"
    return [
        origin.strip().rstrip("/")
        for origin in os.getenv("MLOMICS_CORS_ORIGINS", default_origins).split(",")
        if origin.strip()
    ]


app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class IngestRequest(BaseModel):
    dataset: str
    version: str = "Top"
    modalities: List[str] = Field(default_factory=lambda: ["mRNA"])


class BatchIngestRequest(BaseModel):
    datasets: List[str]
    versions: Optional[List[str]] = None
    modalities: List[str] = Field(default_factory=lambda: list(OMICS))
    skip_existing: bool = True


class QueryRequest(BaseModel):
    dataset: str
    version: str = "Top"
    modalities: List[str] = Field(default_factory=lambda: ["mRNA"])
    features: List[str]


class BenchmarkRequest(BaseModel):
    task: str
    dataset: str
    version: str = "Top"
    method: str
    modality: str = "mRNA"
    missing_rate: float = 0.3
    k: int = 3
    epochs: int = 10


class AnalysisRequest(BaseModel):
    tool_id: str
    dataset: str = "GS-BRCA"
    version: str = "Top"
    modality: str = "mRNA"
    genes: List[str] = Field(default_factory=lambda: ["TP53"])
    p_value_cutoff: float = Field(0.05, gt=0, le=1)
    group_a: str = ""
    group_b: str = ""
    k: int = Field(3, ge=2, le=10)


class AgentMessage(BaseModel):
    role: str
    content: str


class AgentConfigRequest(BaseModel):
    base_url: str = "https://api.anthropic.com"
    api_key: str
    model: str = "claude-sonnet-4-5"
    session_id: str = ""
    messages: List[AgentMessage] = Field(default_factory=list)


@app.on_event("startup")
def startup() -> None:
    ensure_directories()
    initialize_database()
    mark_interrupted_jobs()


@app.get("/api/health")
def health() -> Dict[str, object]:
    return {
        "status": "ok",
        "service": "mlomics-local-backend",
        "database": str(DATABASE_PATH),
        "runtime": runtime_capabilities(),
    }


def _cancer_of(dataset_id: str) -> str:
    if dataset_id == "Pan-cancer":
        return "Pan-cancer"
    return dataset_id.removeprefix("GS-").removeprefix("Imp-")


def _describe(
    dataset: Dict[str, object],
    full_names: Dict[str, str],
    coverage: Dict[str, Dict[str, object]],
) -> Dict[str, object]:
    """Attach the annotation, cancer name and clinical evidence a study ships."""
    dataset_id = str(dataset["id"])
    task = str(dataset["task"])
    versions = dataset["versions"]  # type: ignore[index]
    annotation = annotation_relative_path(dataset_id, str(versions[0]))
    cancer = _cancer_of(dataset_id)
    return {
        **dataset,
        "annotation": annotation[0] if annotation else None,
        "cancer": cancer,
        "cancer_name": full_names.get(cancer),
        "label_summary": label_summary(dataset_id, task),
        "clinical": coverage.get(cancer),
    }


@app.get("/api/catalog")
def catalog() -> Dict[str, object]:
    full_names = cancer_full_names(BENCHMARK_ROOT / "README.md")
    coverage = clinical_coverage(
        BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv"
    )
    return {
        "datasets": [_describe(item, full_names, coverage) for item in DATASETS],
        "omics": OMICS,
        "versions": VERSIONS,
        "methods": METHODS,
        "metrics": METRICS,
        "benchmarkRepo": BENCHMARK_REPO,
        "analysis_tools": ANALYSIS_TOOLS,
        "matrices": matrix_status(),
        "runtime": runtime_capabilities(),
    }


@app.get("/api/studies/{dataset}/annotations")
def study_annotations(dataset: str, version: str = "Top") -> Dict[str, object]:
    try:
        return study_annotation_summary(dataset, version)
    except KeyError as error:
        raise HTTPException(404, str(error)) from error


@app.get("/api/data/files")
def data_files() -> Dict[str, object]:
    return {"files": list_download_files()}


@app.get("/api/data/download")
def download_data_file(dataset: str, version: str, modality: str) -> FileResponse:
    try:
        path = download_matrix_file(dataset, version, modality)
    except KeyError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    return FileResponse(
        path,
        media_type="text/csv",
        filename=path.name,
        content_disposition_type="attachment",
    )


@app.post("/api/data/ingest")
def ingest(request: IngestRequest) -> Dict[str, object]:
    invalid = [modality for modality in request.modalities if modality not in OMICS]
    if invalid:
        raise HTTPException(400, f"Unknown modalities: {', '.join(invalid)}")
    job = create_job("ingest", request.dict())

    def run() -> None:
        results = []
        try:
            with _ingest_queue_lock:
                update_job(job["id"], status="running", progress=0.01, message="Preparing download and ingestion", started_at=utc_now())
                count = max(1, len(request.modalities))
                for index, modality in enumerate(request.modalities):
                    base = index / count
                    span = 1 / count

                    def progress(value: float, message: str) -> None:
                        update_job(job["id"], progress=min(0.99, base + value * span), message=f"{modality}: {message}")

                    results.append(ingest_matrix(request.dataset, request.version, modality, progress))
            update_job(
                job["id"], status="completed", progress=1.0, message="Data saved to the local database",
                result_json=json.dumps({"matrices": results}, ensure_ascii=False), finished_at=utc_now(),
            )
        except Exception as error:
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


@app.post("/api/data/ingest/batch")
def ingest_batch(request: BatchIngestRequest) -> Dict[str, object]:
    dataset_map = {str(item["id"]): item for item in DATASETS}
    unknown = [dataset for dataset in request.datasets if dataset not in dataset_map]
    invalid_modalities = [modality for modality in request.modalities if modality not in OMICS]
    if unknown:
        raise HTTPException(400, f"Unknown datasets: {', '.join(unknown)}")
    if invalid_modalities:
        raise HTTPException(400, f"Unknown modalities: {', '.join(invalid_modalities)}")
    if not request.datasets or not request.modalities:
        raise HTTPException(400, "datasets and modalities cannot be empty")

    specs = []
    for dataset in request.datasets:
        supported_versions = list(dataset_map[dataset]["versions"])
        versions = request.versions or supported_versions
        for version in versions:
            if version not in supported_versions:
                continue
            for modality in request.modalities:
                specs.append((dataset, version, modality))
    if len(specs) > 192:
        raise HTTPException(400, "batch contains too many matrices")

    params = request.dict()
    params.update({"task": "ingest", "matrix_count": len(specs)})
    job = create_job("ingest_batch", params)

    def run() -> None:
        imported = []
        skipped = []
        failures = []
        total = max(1, len(specs))
        with _ingest_queue_lock:
            update_job(job["id"], status="running", progress=0.01, message=f"Preparing to process {len(specs)} matrices", started_at=utc_now())
            existing = {
                (str(row["dataset"]), str(row["version"]), str(row["modality"]))
                for row in matrix_status()
            }
            for index, (dataset, version, modality) in enumerate(specs):
                key = (dataset, version, modality)
                if request.skip_existing and key in existing:
                    skipped.append({"dataset": dataset, "version": version, "modality": modality})
                    update_job(job["id"], progress=(index + 1) / total, message=f"Skipping ingested matrix {dataset} / {version} / {modality}")
                    continue

                def progress(value: float, message: str) -> None:
                    update_job(
                        job["id"],
                        progress=min(0.99, (index + value) / total),
                        message=f"{dataset} / {version} / {modality}: {message}",
                    )

                try:
                    imported.append(ingest_matrix(dataset, version, modality, progress))
                    existing.add(key)
                except Exception as error:
                    failures.append({
                        "dataset": dataset,
                        "version": version,
                        "modality": modality,
                        "error": str(error),
                    })
        status = "failed" if failures and not imported and not skipped else "completed"
        message = f"Batch ingestion complete: {len(imported)} imported, {len(skipped)} skipped, {len(failures)} failed"
        update_job(
            job["id"],
            status=status,
            progress=1.0,
            message=message,
            result_json=json.dumps({"imported": imported, "skipped": skipped, "failures": failures}, ensure_ascii=False),
            finished_at=utc_now(),
        )

    threading.Thread(target=run, daemon=True).start()
    return job


@app.get("/api/features/search")
def feature_search(
    dataset: str,
    version: str = "Top",
    modality: str = "mRNA",
    q: str = Query("", min_length=0, max_length=100),
    limit: int = Query(20, ge=1, le=100),
) -> Dict[str, object]:
    return {"features": search_features(dataset, version, modality, q, limit)}


@app.post("/api/query")
def query(request: QueryRequest) -> Dict[str, object]:
    if not request.features or len(request.features) > 20:
        raise HTTPException(400, "features must contain 1 to 20 names")
    try:
        return query_features(request.dataset, request.version, request.modalities, request.features)
    except LookupError as error:
        raise HTTPException(409, str(error)) from error
    except (KeyError, ValueError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/benchmarks/run")
def run_benchmark(request: BenchmarkRequest) -> Dict[str, object]:
    try:
        return launch_benchmark(request.dict())
    except (KeyError, ValueError) as error:
        raise HTTPException(400, str(error)) from error
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error


@app.get("/api/benchmarks/readiness")
def benchmark_ready(
    task: str,
    dataset: str,
    method: str,
    version: str = "Top",
    modality: str = "mRNA",
) -> Dict[str, object]:
    try:
        return benchmark_readiness({
            "task": task,
            "dataset": dataset,
            "version": version,
            "method": method,
            "modality": modality,
        })
    except (KeyError, ValueError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/analysis/run")
def run_analysis(request: AnalysisRequest) -> Dict[str, object]:
    try:
        params = request.dict()
        params.pop("tool_id", None)
        return launch_analysis(request.tool_id, params)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error


@app.get("/api/analysis/readiness")
def analysis_ready(
    tool_id: str,
    dataset: str,
    version: str = "Top",
    modality: str = "mRNA",
    genes: str = "",
    group_a: str = "",
    group_b: str = "",
) -> Dict[str, object]:
    try:
        return analysis_readiness(tool_id, {
            "dataset": dataset,
            "version": version,
            "modality": modality,
            "genes": [gene.strip() for gene in genes.split(",") if gene.strip()][:50],
            "group_a": group_a,
            "group_b": group_b,
        })
    except (KeyError, ValueError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/system/bootstrap")
def bootstrap() -> Dict[str, object]:
    return bootstrap_repository()


@app.get("/api/knowledge/search")
def knowledge_search(
    source: str = Query("STRING", pattern="^(STRING|KEGG|clinical)$"),
    q: str = Query(..., min_length=1, max_length=100),
    limit: int = Query(50, ge=1, le=200),
) -> Dict[str, object]:
    import csv

    files = {
        "STRING": BENCHMARK_ROOT / "Auxiliary_Resource/Knowledge_bases/STRING_mapping.csv",
        "KEGG": BENCHMARK_ROOT / "Auxiliary_Resource/Knowledge_bases/KEGG_mapping.csv",
        "clinical": BENCHMARK_ROOT / "Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv",
    }
    path = files[source]
    if not path.exists():
        raise HTTPException(409, "The official benchmark repository is not initialized; the knowledge base is unavailable")
    term = q.casefold()
    matches = []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if term in " ".join(str(value) for value in row.values()).casefold():
                matches.append(row)
                if len(matches) >= limit:
                    break
    return {"source": source, "query": q, "rows": matches, "path": str(path)}


@app.get("/api/leaderboards")
def leaderboards() -> Dict[str, object]:
    return read_leaderboards(BENCHMARK_ROOT / "README.md")


@app.get("/api/jobs")
def jobs(limit: int = Query(50, ge=1, le=200)) -> Dict[str, object]:
    return {"jobs": list_jobs(limit)}


@app.get("/api/results")
def results(limit: int = Query(500, ge=1, le=2000)) -> Dict[str, object]:
    return {"results": list_benchmark_results(limit)}


@app.get("/api/jobs/{job_id}")
def job(job_id: str) -> Dict[str, object]:
    result = get_job(job_id)
    if not result:
        raise HTTPException(404, "Job not found")
    return result


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> Dict[str, object]:
    try:
        return cancel_running_job(job_id)
    except ValueError as error:
        raise HTTPException(404, str(error)) from error


@app.get("/api/jobs/{job_id}/log")
def job_log(job_id: str) -> FileResponse:
    result = get_job(job_id)
    if not result or not result.get("log_path"):
        raise HTTPException(404, "Job log not found")
    path = Path(str(result["log_path"]))
    if not path.exists() or path.parent.resolve() != LOGS_ROOT.resolve():
        raise HTTPException(404, "Job log not found")
    return FileResponse(path, media_type="text/plain", filename=f"{job_id}.log")


@app.get("/api/jobs/{job_id}/artifacts")
def job_artifacts(job_id: str) -> Dict[str, object]:
    result = get_job(job_id)
    output_dir_value = (result or {}).get("result") or {}
    output_dir = Path(str(output_dir_value.get("output_dir", "")))
    try:
        resolved = output_dir.resolve()
        resolved.relative_to(RESULTS_ROOT.resolve())
    except (ValueError, OSError):
        raise HTTPException(404, "Job artifacts not found")
    if not resolved.is_dir():
        raise HTTPException(404, "Job artifacts not found")
    artifacts = [
        {
            "name": str(path.relative_to(resolved)),
            "url": f"/api/jobs/{job_id}/artifacts/{path.relative_to(resolved)}",
            "bytes": path.stat().st_size,
        }
        for path in resolved.rglob("*")
        if path.is_file()
    ]
    return {"job_id": job_id, "artifacts": artifacts}


@app.get("/api/jobs/{job_id}/artifacts/{artifact_path:path}")
def job_artifact(job_id: str, artifact_path: str, download: bool = False) -> FileResponse:
    result = get_job(job_id)
    output_dir_value = (result or {}).get("result") or {}
    output_dir = Path(str(output_dir_value.get("output_dir", ""))).resolve()
    path = (output_dir / artifact_path).resolve()
    try:
        output_dir.relative_to(RESULTS_ROOT.resolve())
        path.relative_to(output_dir)
    except ValueError:
        raise HTTPException(404, "Artifact not found")
    if not path.is_file():
        raise HTTPException(404, "Artifact not found")
    media_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return FileResponse(
        path,
        media_type=media_type,
        filename=path.name,
        content_disposition_type="attachment" if download else "inline",
    )


@app.get("/api/agent/tools")
def agent_tool_catalog() -> Dict[str, object]:
    from .agent_tools import TOOL_DEFINITIONS

    return {
        "count": len(TOOL_DEFINITIONS),
        "tools": [
            {"name": item["name"], "description": item["description"], "parameters": item["parameters"]}
            for item in TOOL_DEFINITIONS
        ],
        "runtime": "helix",
        "protocol": "anthropic",
        "default": {
            "base_url": "https://api.anthropic.com",
            "model": "claude-sonnet-4-5",
        },
    }


@app.post("/api/agent/test")
def agent_test(request: AgentConfigRequest) -> Dict[str, object]:
    from .agent_runtime import AgentRuntimeError, test_connection

    try:
        text = test_connection(
            base_url=request.base_url,
            api_key=request.api_key,
            model=request.model,
        )
    except AgentRuntimeError as error:
        raise HTTPException(400, str(error)) from error
    return {
        "ok": True,
        "runtime": "helix",
        "protocol": "anthropic",
        "model": request.model,
        "reply": text[:200],
    }


@app.post("/api/agent/chat")
def agent_chat(request: AgentConfigRequest) -> StreamingResponse:
    from .agent_runtime import AgentRuntimeError, run_agent

    history = [{"role": item.role, "content": item.content} for item in request.messages][-24:]
    if not history or history[-1]["role"] != "user":
        raise HTTPException(400, "The last message must come from the user")

    def events():
        try:
            for event in run_agent(
                base_url=request.base_url,
                api_key=request.api_key,
                model=request.model,
                history=history,
                session_id=request.session_id,
            ):
                yield "data: " + json.dumps(event, ensure_ascii=False) + "\n\n"
        except AgentRuntimeError as error:
            yield "data: " + json.dumps({"type": "error", "message": str(error)}) + "\n\n"
        except Exception as error:  # noqa: BLE001 - surface loop failures to the client
            yield "data: " + json.dumps({"type": "error", "message": str(error)}) + "\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")
