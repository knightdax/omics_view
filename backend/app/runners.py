from __future__ import annotations

import json
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import threading
import csv
from pathlib import Path
from typing import Dict, List, Optional

from .catalog import ANALYSIS_TOOLS, METHODS, dataset_or_error
from .database import create_job, get_job, save_benchmark_metrics, update_job, utc_now
from .settings import BENCHMARK_ROOT, GITHUB_REPOSITORY, LOGS_ROOT, RAW_DATA_ROOT, RESULTS_ROOT
from .storage import annotation_relative_path, matrix_relative_path, search_features


CLASSIFICATION_SCRIPTS = {
    "DeepCC": "DeepCC.sh",
    "DCAP": "DCAP.sh",
    "MAUI": "MAUI.sh",
    "XOmiVAE": "XOmiVAE.sh",
    "CustOmics": "CustOmics.sh",
}
CLUSTERING_SCRIPTS = {
    "SNF": "SNF.sh",
    "NEMO": "NEMO.sh",
    "CIMLR": "CIMLR.sh",
    "iClusterBayes": "iClusterBayes.sh",
    "moCluster": "moCluster.sh",
    "SubtypeGAN": "SubtypeGAN.sh",
    "MCluster-VAEs": "MClusterVAEs.sh",
}
IMPUTATION_SCRIPTS = {
    "Mean": "Mean.sh",
    "KNN": "KNN.sh",
    "MICE": "MICE.sh",
    "SVD": "SVD.sh",
    "Spectral": "Spectral.sh",
    "GAIN": "GAIN.sh",
    "GRAPE": "GRAPE.sh",
}

METHOD_REQUIREMENTS = {
    "classification": {
        "XGBoost": ["numpy", "pandas", "sklearn", "xgboost"],
        "SVM": ["numpy", "pandas", "sklearn"],
        "RF": ["numpy", "pandas", "sklearn"],
        "LR": ["numpy", "pandas", "sklearn"],
        "DeepCC": ["Rscript"],
        "DCAP": ["numpy", "pandas", "sklearn", "tensorflow"],
        "MAUI": ["numpy", "pandas", "sklearn", "tensorflow"],
        "XOmiVAE": ["numpy", "pandas", "sklearn", "tensorflow", "seaborn"],
        "CustOmics": ["numpy", "pandas", "sklearn", "torch", "seaborn", "shap", "lifelines"],
    },
    "clustering": {
        "SNF": ["Rscript"],
        "NEMO": ["Rscript"],
        "CIMLR": ["numpy", "pandas", "sklearn"],
        "iClusterBayes": ["Rscript"],
        "moCluster": ["Rscript"],
        "SubtypeGAN": ["numpy", "pandas", "sklearn", "tensorflow"],
        "MCluster-VAEs": ["numpy", "pandas", "torch", "hydra"],
    },
    "imputation": {
        "Mean": ["numpy", "pandas", "sklearn"],
        "KNN": ["numpy", "pandas", "sklearn"],
        "MICE": ["numpy", "pandas", "sklearn"],
        "SVD": ["numpy", "pandas", "sklearn"],
        "Spectral": ["numpy", "pandas", "sklearn"],
        "GAIN": ["numpy", "pandas", "tensorflow"],
        "GRAPE": ["numpy", "pandas", "torch", "torch_geometric"],
    },
}

ANALYSIS_PYTHON_MODULES = [
    "numpy", "pandas", "scipy", "statsmodels", "gseapy", "matplotlib",
    "sklearn", "lifelines",
]

ANALYSIS_R_PACKAGES: Dict[str, List[str]] = {
    "heatmap": ["tidyr", "dplyr", "pheatmap"],
    "heatmap_2": ["tidyr", "dplyr", "pheatmap"],
    "consensus_clustering": [
        "tidyr", "dplyr", "ggplot2", "cluster", "factoextra", "survival", "survminer",
    ],
    "cluster_tracking": ["tidyr", "dplyr", "ggplot2", "cluster", "factoextra"],
    "expression_boxplot": ["tidyr", "dplyr", "ggplot2", "ggrepel", "cowplot"],
    "expression_dotplot": ["tidyr", "dplyr", "ggplot2", "ggrepel", "cowplot"],
    "volcano": ["tidyr", "dplyr", "ggplot2", "ggrepel"],
    "gene_survival": [
        "tidyr", "dplyr", "ggplot2", "cluster", "factoextra", "survival", "survminer",
        "gridExtra",
    ],
    "cox": ["tidyr", "dplyr", "survival", "ggplot2"],
    "pan_cancer_gene": [
        "tidyr", "dplyr", "ggplot2", "ggrepel", "cowplot", "clusterProfiler",
        "org.Hs.eg.db", "pheatmap",
    ],
    "go": ["dplyr", "tidyr", "clusterProfiler", "org.Hs.eg.db", "ggplot2", "ggrepel"],
    "go_2": [
        "tidyr", "dplyr", "ggplot2", "cluster", "factoextra", "survival", "survminer",
        "gridExtra", "clusterProfiler", "org.Hs.eg.db",
    ],
    "gsea": [
        "dplyr", "tidyr", "clusterProfiler", "org.Hs.eg.db", "ggplot2", "ggrepel",
        "enrichplot",
    ],
    "pathway": [
        "tidyr", "dplyr", "clusterProfiler", "org.Hs.eg.db", "pathview", "png",
    ],
}

BENCHMARK_R_PACKAGES: Dict[str, List[str]] = {
    "DeepCC": [
        "argparse", "DeepCC", "org.Hs.eg.db", "AnnotationDbi", "foreach",
        "doParallel", "keras3",
    ],
    "SNF": ["argparse", "SNFtool"],
    "NEMO": ["argparse", "SNFtool"],
    "iClusterBayes": ["argparse", "iClusterPlus"],
    "moCluster": ["argparse", "mogsa", "cluster"],
}

BIOCONDUCTOR_R_PACKAGES = {
    "clusterProfiler", "org.Hs.eg.db", "AnnotationDbi", "enrichplot", "pathview",
    "iClusterPlus", "mogsa",
}
GITHUB_R_PACKAGES = {"DeepCC": "CityUHK-CompBio/DeepCC"}

MAUI_PACKAGE_ROOT = (
    BENCHMARK_ROOT
    / "Baseline_and_Metric/Classification/Baselines/Python/MAUI/maui"
)
CLASSIFICATION_WORKER = Path(__file__).with_name("classification_worker.py")
IMPUTATION_WORKER = Path(__file__).with_name("imputation_worker.py")
CLASSICAL_CLASSIFICATION_METHODS = {"XGBoost", "SVM", "RF", "LR"}
CLASSICAL_IMPUTATION_METHODS = {"Mean", "KNN", "MICE", "SVD", "Spectral"}
PYTHON_CLASSIFICATION_SCRIPTS = {
    "DCAP": "Baseline_and_Metric/Classification/Baselines/Python/DCAP/run_dcap.py",
    "MAUI": "Baseline_and_Metric/Classification/Baselines/Python/MAUI/run_maui.py",
    "XOmiVAE": "Baseline_and_Metric/Classification/Baselines/Python/XOmiVAE/run_xomivae.py",
    "CustOmics": "Baseline_and_Metric/Classification/Baselines/Python/CustOmics/main.py",
}
PYTHON_CLUSTERING_SCRIPTS = {
    "CIMLR": "Baseline_and_Metric/Clustering/Baselines/Python/CIMLR/run_cimlr.py",
    "SubtypeGAN": "Baseline_and_Metric/Clustering/Baselines/Python/Subtype-GAN/SubtypeGAN.py",
    "MCluster-VAEs": "Baseline_and_Metric/Clustering/Baselines/Python/MCluster-VAEs/run_mlomics.py",
}

_ACTIVE_PROCESSES: Dict[str, subprocess.Popen] = {}
_ACTIVE_PROCESSES_LOCK = threading.Lock()


class JobCancelled(RuntimeError):
    pass


def _find_executable(name: str) -> Optional[str]:
    found = shutil.which(name)
    if found:
        return found
    for directory in (Path("/opt/homebrew/bin"), Path("/usr/local/bin")):
        candidate = directory / name
        if candidate.is_file():
            return str(candidate)
    return None


def _run_job_process(
    job_id: str,
    command: List[str],
    *,
    log,
    cwd: Optional[str] = None,
    env: Optional[Dict[str, str]] = None,
) -> int:
    """Run a cancellable child process and keep it scoped to one job."""
    process = subprocess.Popen(
        command,
        cwd=cwd,
        env=env,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    with _ACTIVE_PROCESSES_LOCK:
        _ACTIVE_PROCESSES[job_id] = process
    try:
        return_code = process.wait()
    finally:
        with _ACTIVE_PROCESSES_LOCK:
            _ACTIVE_PROCESSES.pop(job_id, None)
    current = get_job(job_id)
    if current and current.get("status") == "cancelled":
        raise JobCancelled("Job cancelled")
    return return_code


def cancel_running_job(job_id: str) -> Dict[str, object]:
    job = get_job(job_id)
    if not job:
        raise ValueError(f"Job not found: {job_id}")
    if job["status"] in {"completed", "failed", "cancelled"}:
        return {"job_id": job_id, "cancelled": False, "status": job["status"]}
    with _ACTIVE_PROCESSES_LOCK:
        process = _ACTIVE_PROCESSES.get(job_id)
    if not process:
        return {
            "job_id": job_id,
            "cancelled": False,
            "status": job["status"],
            "reason": "The job is not currently running a cancellable subprocess.",
        }
    update_job(
        job_id,
        status="cancelled",
        message="Cancellation requested",
        finished_at=utc_now(),
    )
    process.terminate()
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.kill()
    update_job(job_id, message="Cancelled by user")
    return {"job_id": job_id, "cancelled": True, "status": "cancelled"}


_IMPORT_CACHE: Dict[str, bool] = {}
_IMPORT_CACHE_LOCK = threading.Lock()
_IMPORT_PROBE_LOCK = threading.Lock()
_R_PACKAGE_CACHE: Dict[str, bool] = {}


def _module_imports(module: str) -> bool:
    """Import the module for real, in the interpreter that will run the job.

    find_spec only locates a package; it never executes it. Packages with native
    extensions (xgboost, torch, tensorflow) resolve fine yet raise on import when
    a shared library such as libomp is missing, which previously let readiness
    checks report ready for methods that then failed at run time. A subprocess
    keeps heavy imports out of the API process.
    """
    with _IMPORT_CACHE_LOCK:
        if module in _IMPORT_CACHE:
            return _IMPORT_CACHE[module]
    # Serialize expensive framework imports. Launching TensorFlow, Torch,
    # XGBoost, and scientific Python probes together can exhaust a small
    # production host and poison the process cache with transient failures.
    with _IMPORT_PROBE_LOCK:
        with _IMPORT_CACHE_LOCK:
            if module in _IMPORT_CACHE:
                return _IMPORT_CACHE[module]
        try:
            missing = importlib.util.find_spec(module) is None
        except (ImportError, ValueError):
            missing = True
        if missing:
            available = False
        else:
            try:
                completed = subprocess.run(
                    [sys.executable, "-c", f"import {module}"],
                    capture_output=True,
                    timeout=120,
                )
                available = completed.returncode == 0
            except (subprocess.SubprocessError, OSError):
                available = False
        with _IMPORT_CACHE_LOCK:
            _IMPORT_CACHE[module] = available
        return available


def _requirement_available(requirement: str) -> bool:
    if requirement == "Rscript":
        return _find_executable("Rscript") is not None
    if requirement == "maui":
        return (MAUI_PACKAGE_ROOT / "__init__.py").exists()
    return _module_imports(requirement)


def _r_packages_available(packages: List[str]) -> Dict[str, bool]:
    """Probe R namespaces in one subprocess and cache each result."""
    unique = sorted(set(packages))
    with _IMPORT_CACHE_LOCK:
        pending = [name for name in unique if name not in _R_PACKAGE_CACHE]
    executable = _find_executable("Rscript")
    if pending and executable:
        expression = (
            "for (p in commandArgs(TRUE)) "
            "cat(p, '\\t', requireNamespace(p, quietly=TRUE), '\\n', sep='')"
        )
        try:
            completed = subprocess.run(
                [executable, "--vanilla", "-e", expression, "--args", *pending],
                capture_output=True,
                text=True,
                timeout=120,
            )
            observed = {}
            for line in completed.stdout.splitlines():
                name, _, value = line.partition("\t")
                if name:
                    observed[name] = value.strip().upper() == "TRUE"
        except (subprocess.SubprocessError, OSError):
            observed = {}
        with _IMPORT_CACHE_LOCK:
            for name in pending:
                _R_PACKAGE_CACHE[name] = observed.get(name, False)
    elif pending:
        with _IMPORT_CACHE_LOCK:
            for name in pending:
                _R_PACKAGE_CACHE[name] = False
    with _IMPORT_CACHE_LOCK:
        return {name: _R_PACKAGE_CACHE.get(name, False) for name in unique}


def _requirement_label(requirement: str) -> str:
    labels = {
        "sklearn": "scikit-learn",
        "hydra": "hydra-core",
        "torch_geometric": "torch-geometric",
    }
    return labels.get(requirement, requirement)


def runtime_capabilities() -> Dict[str, object]:
    tracked = sorted(
        {
            requirement
            for tasks in METHOD_REQUIREMENTS.values()
            for requirements in tasks.values()
            for requirement in requirements
        }
        | set(ANALYSIS_PYTHON_MODULES)
    )
    # Warm the cache once. Probes are deliberately serialized in
    # _module_imports so small production hosts are not overcommitted.
    pending = [item for item in tracked if item not in {"Rscript", "maui"}]
    for item in pending:
        _module_imports(item)
    return {
        "benchmark_repository": BENCHMARK_ROOT.exists(),
        "benchmark_root": str(BENCHMARK_ROOT),
        "python": shutil.which("python3") is not None,
        "rscript": _find_executable("Rscript") is not None,
        "git": shutil.which("git") is not None,
        "docker": _docker_available(),
        "dependencies": {
            requirement: _requirement_available(requirement)
            for requirement in tracked
        },
    }


def _docker_available() -> bool:
    if os.getenv("MLOMICS_HOST_DOCKER", "").lower() in {"1", "true", "yes"}:
        return True
    executable = shutil.which("docker")
    if not executable:
        return False
    try:
        return subprocess.run(
            [executable, "info"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=5,
        ).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def benchmark_readiness(params: Dict[str, object]) -> Dict[str, object]:
    task = str(params["task"])
    dataset = str(params["dataset"])
    version = str(params.get("version", "Top"))
    method = str(params["method"])
    modality = str(params.get("modality", "mRNA"))
    _validate_method(task, method)
    info = dataset_or_error(dataset)
    if info["task"] != task:
        raise ValueError(f"{dataset} is a {info['task']} dataset, not {task}")
    if version not in info["versions"]:
        raise ValueError(f"{dataset} does not provide version {version}")

    issues: List[str] = []
    if not BENCHMARK_ROOT.exists():
        issues.append("The official benchmark repository is not initialized")
    missing_entrypoints = [
        str(path)
        for path in _benchmark_entrypoints(task, method)
        if not path.is_file()
    ]
    if missing_entrypoints:
        issues.append("Missing run entrypoints: " + ", ".join(missing_entrypoints))
    missing_dependencies = [
        _requirement_label(requirement)
        for requirement in METHOD_REQUIREMENTS[task][method]
        if not _requirement_available(requirement)
    ]
    if method in BENCHMARK_R_PACKAGES and "Rscript" not in missing_dependencies:
        r_status = _r_packages_available(BENCHMARK_R_PACKAGES[method])
        missing_dependencies.extend(
            f"R package: {name}"
            for name, available in r_status.items()
            if not available
        )
    if missing_dependencies:
        issues.append("Missing runtime dependencies: " + ", ".join(missing_dependencies))

    required_modalities = [modality] if task == "imputation" else ["mRNA", "miRNA", "CNV", "Methy"]
    missing_files = []
    for required_modality in required_modalities:
        path = RAW_DATA_ROOT / matrix_relative_path(dataset, version, required_modality)
        if not path.exists():
            missing_files.append(str(path.relative_to(RAW_DATA_ROOT)))
    if missing_files:
        issues.append(f"Missing {len(missing_files)} raw omics matrices")

    return {
        "ready": not issues,
        "issues": issues,
        "missing_dependencies": missing_dependencies,
        "missing_files": missing_files,
        "missing_entrypoints": missing_entrypoints,
        "required_modalities": required_modalities,
        "required_r_packages": BENCHMARK_R_PACKAGES.get(method, []),
    }


def analysis_readiness(tool_id: str, params: Dict[str, object]) -> Dict[str, object]:
    manifest = next((tool for tool in ANALYSIS_TOOLS if tool["id"] == tool_id), None)
    if not manifest:
        raise ValueError(f"Unknown analysis tool: {tool_id}")
    dataset = str(params.get("dataset", "GS-BRCA"))
    version = str(params.get("version", "Top"))
    modality = str(params.get("modality", "mRNA"))
    info = dataset_or_error(dataset)
    expected = str(manifest["task"])
    issues: List[str] = []
    if expected == "pan-cancer" and dataset != "Pan-cancer":
        issues.append("This analysis only supports the Pan-cancer dataset")
    elif expected == "classification" and (info["task"] != "classification" or dataset == "Pan-cancer"):
        issues.append("This analysis requires a GS-* classification dataset")
    elif expected == "clustering" and info["task"] != "clustering":
        issues.append("This analysis requires a clustering dataset")
    if version not in info["versions"]:
        issues.append(f"{dataset} does not provide version {version}")
    if modality not in info["omics"]:
        issues.append(f"{dataset} does not provide the {modality} modality")

    matrix_path = RAW_DATA_ROOT / matrix_relative_path(dataset, version, modality)
    if not matrix_path.exists():
        issues.append("The selected raw matrix has not been ingested")
    annotation = annotation_relative_path(dataset, version)
    annotation_path = RAW_DATA_ROOT / annotation[1] if annotation else None
    available_groups: List[str] = []
    if annotation_path is None or not annotation_path.exists():
        issues.append("Labels or survival annotations for the selected dataset have not been ingested")
    contrast_tools = {"volcano", "go", "gsea", "pathway", "kegg"}
    if tool_id in contrast_tools and annotation_path and annotation_path.exists():
        with annotation_path.open("r", encoding="utf-8-sig", newline="") as handle:
            groups = {
                str(row.get("Label"))
                for row in csv.DictReader(handle)
                if row.get("Label") not in {None, ""}
            }
        available_groups = sorted(groups)
        group_a = str(params.get("group_a", "")).strip()
        group_b = str(params.get("group_b", "")).strip()
        if group_a and group_a not in groups:
            issues.append(f"Contrast group A must be one of: {', '.join(sorted(groups))}")
        if group_b and group_b not in groups:
            issues.append(f"Contrast group B must be one of: {', '.join(sorted(groups))}")
        if group_a and group_a == group_b:
            issues.append("Contrast groups A and B must be different")

    missing_features: List[str] = []
    feature_versions: Dict[str, List[str]] = {}
    requested_features = [
        feature.strip()
        for feature in params.get("genes", [])
        if isinstance(feature, str) and feature.strip()
    ]
    gene_tools = {
        "heatmap", "heatmap_2", "expression_boxplot", "expression_dotplot",
        "gene_survival", "cox", "pan_cancer_gene",
    }
    if tool_id in gene_tools and requested_features and matrix_path.exists():
        for feature in requested_features:
            candidates = search_features(dataset, version, modality, feature, 100)
            if not any(candidate.casefold() == feature.casefold() for candidate in candidates):
                missing_features.append(feature)
        for feature in missing_features:
            available_versions = []
            for candidate_version in info["versions"]:
                candidates = search_features(dataset, str(candidate_version), modality, feature, 100)
                if any(candidate.casefold() == feature.casefold() for candidate in candidates):
                    available_versions.append(str(candidate_version))
            feature_versions[feature] = available_versions
        if missing_features:
            details = []
            for feature in missing_features:
                versions = feature_versions[feature]
                details.append(
                    f"{feature} (available in: {', '.join(versions)})"
                    if versions else f"{feature} (not found in other ingested versions)"
                )
            issues.append(
                f"{dataset} / {version} / {modality} does not contain the selected genes: " + "; ".join(details)
            )

    missing_dependencies: List[str] = []
    if manifest["engine"] == "r":
        if not _requirement_available("Rscript"):
            missing_dependencies.append("Rscript")
        else:
            package_status = _r_packages_available(
                ANALYSIS_R_PACKAGES.get(tool_id, [])
            )
            missing_dependencies.extend(
                f"R package: {name}"
                for name, available in package_status.items()
                if not available
            )
        source_path = BENCHMARK_ROOT / "Auxiliary_Resource/R" / str(manifest["source"])
    else:
        missing_dependencies = [
            _requirement_label(requirement)
            for requirement in ANALYSIS_PYTHON_MODULES
            if not _requirement_available(requirement)
        ]
        source_path = Path(__file__).with_name("native_analysis_worker.py")
    if missing_dependencies:
        issues.append("Missing runtime dependencies: " + ", ".join(missing_dependencies))
    if not source_path.exists():
        issues.append("Analysis runner not found")
    return {
        "ready": not issues,
        "issues": issues,
        "missing_dependencies": missing_dependencies,
        "matrix_path": str(matrix_path),
        "annotation_path": str(annotation_path) if annotation_path else None,
        "engine": manifest["engine"],
        "required_r_packages": ANALYSIS_R_PACKAGES.get(tool_id, []),
        "missing_r_packages": [
            item.removeprefix("R package: ")
            for item in missing_dependencies
            if item.startswith("R package: ")
        ],
        "missing_features": missing_features,
        "feature_versions": feature_versions,
        "available_groups": available_groups,
    }


def bootstrap_repository() -> Dict[str, object]:
    job = create_job("bootstrap", {"repository": GITHUB_REPOSITORY})

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        update_job(job["id"], status="running", started_at=utc_now(), progress=0.1, message="Fetching the official benchmark repository", log_path=str(log_path))
        try:
            if (BENCHMARK_ROOT / ".git").exists():
                command = ["git", "-C", str(BENCHMARK_ROOT), "pull", "--ff-only"]
            else:
                BENCHMARK_ROOT.parent.mkdir(parents=True, exist_ok=True)
                command = ["git", "clone", "--depth", "1", GITHUB_REPOSITORY, str(BENCHMARK_ROOT)]
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(job["id"], command, log=log)
            if return_code:
                raise RuntimeError(f"git exited with code {return_code}")
            update_job(
                job["id"], status="completed", progress=1.0, message="Official benchmark repository ready",
                result_json=json.dumps({"benchmark_root": str(BENCHMARK_ROOT)}, ensure_ascii=False), finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


# Requirements that pip cannot satisfy, so the agent must hand them back.
SYSTEM_REQUIREMENTS = {
    "Rscript": "Install R with your OS package manager, for example: brew install r",
}


def missing_system_requirements() -> Dict[str, str]:
    """System-level requirements pip cannot provide, and how to get them."""
    return {
        name: hint
        for name, hint in SYSTEM_REQUIREMENTS.items()
        if not _requirement_available(name)
    }


def installable_packages() -> Dict[str, str]:
    """Map every declared Python requirement to the pip name that provides it."""
    modules = {
        requirement
        for tasks in METHOD_REQUIREMENTS.values()
        for requirements in tasks.values()
        for requirement in requirements
    } | set(ANALYSIS_PYTHON_MODULES)
    return {
        _requirement_label(module): module
        for module in modules
        if module not in SYSTEM_REQUIREMENTS
    }


def install_dependencies(packages: Optional[List[str]] = None) -> Dict[str, object]:
    """Install declared Python requirements into the interpreter that runs jobs.

    Only packages this project already declares are accepted. Arbitrary names
    are refused so the agent cannot be talked into installing something else.
    """
    allowed = installable_packages()
    requested = [str(name).strip() for name in (packages or []) if str(name).strip()]
    if not requested:
        requested = sorted(
            label for label, module in allowed.items() if not _requirement_available(module)
        )
    unknown = [name for name in requested if name not in allowed]
    if unknown:
        raise ValueError(
            "Not a declared dependency: "
            + ", ".join(sorted(unknown))
            + ". Allowed: "
            + ", ".join(sorted(allowed))
        )
    if not requested:
        return {"satisfied": True, "message": "Every declared Python dependency is already importable."}

    job = create_job("install", {"packages": requested})

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        update_job(
            job["id"], status="running", started_at=utc_now(), progress=0.1,
            message="Installing " + ", ".join(requested), log_path=str(log_path),
        )
        try:
            command = [sys.executable, "-m", "pip", "install", *requested]
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(job["id"], command, log=log)
            if return_code:
                raise RuntimeError(
                    f"pip exited with code {return_code}; see the run log for the failing package"
                )
            # Probes are cached per process, so drop them to re-check for real.
            with _IMPORT_CACHE_LOCK:
                _IMPORT_CACHE.clear()
            still_missing = sorted(
                label for label in requested if not _requirement_available(allowed[label])
            )
            update_job(
                job["id"],
                status="completed",
                progress=1.0,
                message=(
                    "Installed " + ", ".join(requested)
                    if not still_missing
                    else "pip succeeded but these still fail to import: " + ", ".join(still_missing)
                ),
                result_json=json.dumps(
                    {"requested": requested, "still_missing": still_missing}, ensure_ascii=False
                ),
                finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:  # noqa: BLE001 - reported through the job record
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


def install_r_analysis_packages(
    tool_ids: Optional[List[str]] = None,
    benchmark_methods: Optional[List[str]] = None,
) -> Dict[str, object]:
    """Install declared R packages for downstream and benchmark tools."""
    executable = _find_executable("Rscript")
    if not executable:
        raise RuntimeError(
            "Rscript is not installed; install the allow-listed system dependency r first"
        )
    selected = [str(item).strip() for item in (tool_ids or []) if str(item).strip()]
    selected_benchmarks = [
        str(item).strip() for item in (benchmark_methods or []) if str(item).strip()
    ]
    unknown = [item for item in selected if item not in ANALYSIS_R_PACKAGES]
    unknown_benchmarks = [
        item for item in selected_benchmarks if item not in BENCHMARK_R_PACKAGES
    ]
    if unknown or unknown_benchmarks:
        raise ValueError(
            "Unknown R tool or benchmark: "
            + ", ".join(sorted(unknown + unknown_benchmarks))
        )
    analysis_selection = (
        selected
        if tool_ids is not None
        else ([] if benchmark_methods is not None else list(ANALYSIS_R_PACKAGES))
    )
    packages = sorted({
        package
        for tool_id in analysis_selection
        for package in ANALYSIS_R_PACKAGES[tool_id]
    } | {
        package
        for method in selected_benchmarks
        for package in BENCHMARK_R_PACKAGES[method]
    })
    status = _r_packages_available(packages)
    missing = [name for name in packages if not status[name]]
    if not missing:
        return {
            "satisfied": True,
            "message": "Every required R analysis package is already available.",
            "tool_ids": selected or sorted(ANALYSIS_R_PACKAGES),
        }

    job = create_job("install", {"runtime": "r", "packages": missing, "tool_ids": selected})

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        update_job(
            job["id"], status="running", started_at=utc_now(), progress=0.05,
            message="Installing R analysis packages", log_path=str(log_path),
        )
        try:
            cran = [name for name in missing if name not in BIOCONDUCTOR_R_PACKAGES]
            github = [name for name in cran if name in GITHUB_R_PACKAGES]
            cran = [name for name in cran if name not in GITHUB_R_PACKAGES]
            bioc = [name for name in missing if name in BIOCONDUCTOR_R_PACKAGES]
            r_vector = lambda values: "c(" + ",".join(json.dumps(v) for v in values) + ")"
            script = f"""
options(repos=c(CRAN="https://cloud.r-project.org"))
cran <- {r_vector(cran)}
bioc <- {r_vector(bioc)}
github <- {r_vector([GITHUB_R_PACKAGES[name] for name in github])}
if (length(cran)) install.packages(cran)
if (length(bioc)) {{
  if (!requireNamespace("BiocManager", quietly=TRUE)) install.packages("BiocManager")
  BiocManager::install(bioc, ask=FALSE, update=FALSE)
}}
if (length(github)) {{
  if (!requireNamespace("remotes", quietly=TRUE)) install.packages("remotes")
  for (repository in github) remotes::install_git(
    paste0("https://github.com/", repository, ".git"), upgrade="never"
  )
}}
"""
            environment = os.environ.copy()
            environment["PATH"] = os.pathsep.join([
                "/opt/homebrew/opt/libpng/bin",
                "/opt/homebrew/bin",
                str(Path(sys.executable).parent),
                environment.get("PATH", ""),
            ])
            environment["RETICULATE_PYTHON"] = sys.executable
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(
                    job["id"],
                    [executable, "--vanilla", "-e", script],
                    log=log,
                    env=environment,
                )
            with _IMPORT_CACHE_LOCK:
                _R_PACKAGE_CACHE.clear()
            still_missing = [
                name for name, available in _r_packages_available(missing).items()
                if not available
            ]
            if return_code or still_missing:
                raise RuntimeError(
                    "R package installation did not complete"
                    + (": " + ", ".join(still_missing) if still_missing else "")
                )
            update_job(
                job["id"], status="completed", progress=1.0,
                message="R analysis packages installed",
                result_json=json.dumps({
                    "installed": missing,
                    "tool_ids": selected,
                    "benchmark_methods": selected_benchmarks,
                }, ensure_ascii=False),
                finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:  # noqa: BLE001
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


def install_system_dependencies(packages: List[str]) -> Dict[str, object]:
    """Install a tiny allow-list of host prerequisites through Homebrew."""
    allowed = {"r": "r", "libomp": "libomp", "libpng": "libpng"}
    requested = [str(name).strip().casefold() for name in packages if str(name).strip()]
    unknown = [name for name in requested if name not in allowed]
    if unknown or not requested:
        raise ValueError("System packages must be one or more of: libomp, libpng, r")
    brew = _find_executable("brew")
    if not brew:
        raise RuntimeError(
            "Homebrew is not available. Run the Docker backend, install Homebrew, "
            "or install this system dependency manually."
        )
    job = create_job("install", {"runtime": "system", "packages": requested})

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        update_job(
            job["id"], status="running", started_at=utc_now(), progress=0.05,
            message="Installing system prerequisites", log_path=str(log_path),
        )
        try:
            command = [brew, "install", *[allowed[name] for name in requested]]
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(job["id"], command, log=log)
            if return_code:
                raise RuntimeError(
                    f"Homebrew exited with code {return_code}; inspect the job log"
                )
            with _IMPORT_CACHE_LOCK:
                _IMPORT_CACHE.clear()
                _R_PACKAGE_CACHE.clear()
            update_job(
                job["id"], status="completed", progress=1.0,
                message="System prerequisites installed",
                result_json=json.dumps({"installed": requested}, ensure_ascii=False),
                finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:  # noqa: BLE001
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


def _validate_method(task: str, method: str) -> None:
    supported = {item["id"] for item in METHODS.get(task, [])}
    if method not in supported:
        raise ValueError(f"Unsupported {task} method: {method}")


def _benchmark_entrypoints(task: str, method: str) -> List[Path]:
    if task == "classification":
        if method in CLASSICAL_CLASSIFICATION_METHODS:
            return [CLASSIFICATION_WORKER, BENCHMARK_ROOT / "utils/data_loader.py"]
        if method in PYTHON_CLASSIFICATION_SCRIPTS:
            return [BENCHMARK_ROOT / PYTHON_CLASSIFICATION_SCRIPTS[method]]
        return [BENCHMARK_ROOT / "scripts/Classification" / CLASSIFICATION_SCRIPTS[method]]
    if task == "clustering":
        if method in PYTHON_CLUSTERING_SCRIPTS:
            return [BENCHMARK_ROOT / PYTHON_CLUSTERING_SCRIPTS[method]]
        return [BENCHMARK_ROOT / "scripts/Clustering" / CLUSTERING_SCRIPTS[method]]
    if method in CLASSICAL_IMPUTATION_METHODS:
        return [IMPUTATION_WORKER]
    if method == "GAIN":
        return [BENCHMARK_ROOT / "Baseline_and_Metric/Imputation/GAIN/main_letter_spam.py"]
    if method == "GRAPE":
        return [BENCHMARK_ROOT / "Baseline_and_Metric/Imputation/GRAPE/train_mdi.py"]
    return [BENCHMARK_ROOT / "scripts/Imputation" / IMPUTATION_SCRIPTS[method]]


def _prepare_mcluster_adapter(output_dir: Path) -> Path:
    source_path = BENCHMARK_ROOT / PYTHON_CLUSTERING_SCRIPTS["MCluster-VAEs"]
    source = source_path.read_text(encoding="utf-8")
    source = source.replace(
        'parser.add_argument("--output_dir", default=None,',
        'parser.add_argument("--epochs", type=int, default=10)\n'
        '    parser.add_argument("--output_dir", default=None,',
    )
    source = source.replace(
        '            "model=middle",',
        '            "model=middle",\n'
        '            f"train.n_epoch={args.epochs}",',
    )
    source = source.replace(
        "script_dir = os.path.dirname(os.path.abspath(__file__))",
        f"script_dir = {_r_string(str(source_path.parent))}",
    )
    adapter = output_dir / "run_mcluster_adapter.py"
    adapter.write_text(source, encoding="utf-8")
    return adapter


def _prepare_r_benchmark_adapter(
    params: Dict[str, object], output_dir: Path
) -> Path:
    """Bind arguments in R wrappers without the Python-backed argparse bridge."""
    sources = {
        "DeepCC": "Baseline_and_Metric/Classification/Baselines/Python/DeepCC/run_DeepCC.R",
        "SNF": "Baseline_and_Metric/Clustering/Baselines/R/SNF/run_SNF.R",
        "NEMO": "Baseline_and_Metric/Clustering/Baselines/R/NEMO/run_NEMO.R",
        "iClusterBayes": "Baseline_and_Metric/Clustering/Baselines/R/iClusterBayes/run_iCluster.R",
        "moCluster": "Baseline_and_Metric/Clustering/Baselines/R/moCluster/run_moCluster.R",
    }
    method = str(params["method"])
    source_path = BENCHMARK_ROOT / sources[method]
    source = source_path.read_text(encoding="utf-8")
    start_marker = "# ---------- Argument parsing ----------"
    start = source.find(start_marker)
    end = source.find("# ----------", start + len(start_marker))
    if start < 0 or end < 0:
        raise RuntimeError(
            f"The official {method} wrapper structure has changed; "
            "argument adaptation cannot be applied"
        )
    data_folder = (
        "Classification_datasets"
        if str(params["task"]) == "classification"
        else "Clustering_datasets"
    )
    assignments = "\n".join([
        f"dataset <- {_r_string(str(params['dataset']))}",
        f"version <- {_r_string(str(params.get('version', 'Top')))}",
        f"data_path <- {_r_string(str(RAW_DATA_ROOT / data_folder))}",
        f"output_dir <- {_r_string(str(output_dir))}",
        f"k <- {max(2, int(params.get('k', 3)))}",
        f"epochs <- {max(1, int(params.get('epochs', 10)))}",
        "",
    ])
    if method in {"SNF", "NEMO"}:
        assignments += "\n".join([
            "dist2 <- SNFtool:::dist2",
            "affinityMatrix <- SNFtool:::affinityMatrix",
            "",
        ])
    source = source[:start] + assignments + source[end:]
    source = source.replace(
        'file.path(script_dir, "NEMO", "R", "NEMO.R")',
        _r_string(str(source_path.parent / "NEMO" / "R" / "NEMO.R")),
    )
    adapter = output_dir / f"run_{method}_adapter.R"
    adapter.write_text(source, encoding="utf-8")
    return adapter


def build_benchmark_command(
    params: Dict[str, object], output_dir: Path | None = None
) -> List[str]:
    task = str(params["task"])
    dataset = str(params["dataset"])
    version = str(params.get("version", "Top"))
    method = str(params["method"])
    _validate_method(task, method)
    info = dataset_or_error(dataset)
    if info["task"] != task:
        raise ValueError(f"{dataset} is a {info['task']} dataset, not {task}")
    output = output_dir or RESULTS_ROOT / task
    output.mkdir(parents=True, exist_ok=True)

    if task == "classification":
        data_path = RAW_DATA_ROOT / "Classification_datasets"
        if method == "DeepCC":
            return [
                _find_executable("Rscript") or "Rscript",
                str(_prepare_r_benchmark_adapter(params, output)),
            ]
        if method in CLASSICAL_CLASSIFICATION_METHODS:
            return [
                sys.executable,
                str(CLASSIFICATION_WORKER),
                "--benchmark-root", str(BENCHMARK_ROOT),
                "--data-root", str(RAW_DATA_ROOT),
                "--output-dir", str(output),
                "--dataset", dataset,
                "--version", version,
                "--method", method,
            ]
        if method in PYTHON_CLASSIFICATION_SCRIPTS:
            command = [
                sys.executable,
                str(BENCHMARK_ROOT / PYTHON_CLASSIFICATION_SCRIPTS[method]),
                "--dataset", dataset,
                "--version", version,
                "--data_path", str(data_path),
                "--output_dir", str(output),
            ]
            epochs = max(1, int(params.get("epochs", 10)))
            if method in {"DCAP", "MAUI", "XOmiVAE"}:
                command.extend(["--epochs", str(epochs)])
            elif method == "CustOmics":
                label_path = RAW_DATA_ROOT / annotation_relative_path(dataset, version)[1]
                with label_path.open("r", encoding="utf-8-sig", newline="") as handle:
                    labels = {
                        row.get("Label")
                        for row in csv.DictReader(handle)
                        if row.get("Label") not in {None, ""}
                    }
                command = [
                    sys.executable,
                    str(BENCHMARK_ROOT / PYTHON_CLASSIFICATION_SCRIPTS[method]),
                    "--cohorts", dataset,
                    "--version", version,
                    "--data_directory", str(RAW_DATA_ROOT),
                    "--result_directory", str(output),
                    "--task", "classification",
                    "--sources", "mRNA,miRNA,CNV,Methy",
                    "--num_classes", str(len(labels)),
                    "--epochs", str(epochs),
                    "--p2_switch", str(max(1, epochs // 2)),
                ]
            return command
        script = CLASSIFICATION_SCRIPTS[method]
        command = ["bash", str(BENCHMARK_ROOT / "scripts/Classification" / script), dataset, version, str(data_path), str(output)]
        if method == "DeepCC":
            command.append(str(int(params.get("epochs", 10))))
        return command

    if task == "clustering":
        if method in {"SNF", "NEMO", "iClusterBayes", "moCluster"}:
            return [
                _find_executable("Rscript") or "Rscript",
                str(_prepare_r_benchmark_adapter(params, output)),
            ]
        if method in PYTHON_CLUSTERING_SCRIPTS:
            script = BENCHMARK_ROOT / PYTHON_CLUSTERING_SCRIPTS[method]
            base = [
                sys.executable, str(script), "--dataset", dataset,
                "--version", version,
                "--data_path", str(RAW_DATA_ROOT / "Clustering_datasets"),
            ]
            if method == "CIMLR":
                return base + [
                    "--k", str(int(params.get("k", 3))),
                    "--max_iter", str(max(1, int(params.get("epochs", 10)))),
                    "--output_dir", str(output),
                ]
            if method == "SubtypeGAN":
                return [
                    sys.executable, str(script), "-m", "SubtypeGAN",
                    "-n", str(int(params.get("k", 3))),
                    "-e", str(max(1, int(params.get("epochs", 10)))),
                    "--dataset", dataset, "--version", version,
                    "--data_path", str(RAW_DATA_ROOT / "Clustering_datasets"),
                ]
            return [
                sys.executable, str(_prepare_mcluster_adapter(output)),
                "--dataset", dataset, "--version", version,
                "--data_path", str(RAW_DATA_ROOT / "Clustering_datasets"),
                "--k", str(int(params.get("k", 3))), "--output_dir", str(output),
                "--epochs", str(max(1, int(params.get("epochs", 10)))),
            ]
        script = CLUSTERING_SCRIPTS[method]
        return [
            "bash", str(BENCHMARK_ROOT / "scripts/Clustering" / script), dataset, version,
            str(RAW_DATA_ROOT / "Clustering_datasets"), str(output), str(int(params.get("k", 3))),
        ]

    missing = float(params.get("missing_rate", 0.3))
    if missing not in {0.3, 0.5, 0.7}:
        raise ValueError("missing_rate must be 0.3, 0.5, or 0.7")
    if method in CLASSICAL_IMPUTATION_METHODS:
        matrix_path = RAW_DATA_ROOT / matrix_relative_path(
            dataset, version, str(params.get("modality", "mRNA"))
        )
        return [
            sys.executable, str(IMPUTATION_WORKER),
            "--matrix", str(matrix_path), "--output-dir", str(output),
            "--dataset", dataset, "--modality", str(params.get("modality", "mRNA")),
            "--method", method, "--missing-rate", str(missing),
        ]
    if method in {"GAIN", "GRAPE"}:
        matrix_path = RAW_DATA_ROOT / matrix_relative_path(
            dataset, version, str(params.get("modality", "mRNA"))
        )
        epochs = max(1, int(params.get("epochs", 10)))
        if method == "GAIN":
            return [
                sys.executable,
                str(BENCHMARK_ROOT / "Baseline_and_Metric/Imputation/GAIN/main_letter_spam.py"),
                "--data_path", str(matrix_path), "--miss_rate", str(missing),
                "--batch_size", "128", "--hint_rate", "0.9", "--alpha", "100",
                "--iterations", str(epochs),
            ]
        return [
            sys.executable,
            str(BENCHMARK_ROOT / "Baseline_and_Metric/Imputation/GRAPE/train_mdi.py"),
            "--epochs", str(epochs), "--known", str(1 - missing),
            "uci", "--data_path", str(matrix_path), "--data", dataset,
            "--train_edge", "0.7",
        ]
    script = IMPUTATION_SCRIPTS[method]
    return [
        "bash", str(BENCHMARK_ROOT / "scripts/Imputation" / script), dataset,
        str(params.get("modality", "mRNA")), str(missing),
        str(RAW_DATA_ROOT / "Imputation_datasets"), str(output),
    ]


def _collect_metrics(
    job_id: str,
    params: Dict[str, object],
    output_dir: Path,
    since: float,
) -> Dict[str, float]:
    task = str(params["task"])
    candidates = [
        path for path in output_dir.rglob("*.csv")
        if path.stat().st_mtime >= since - 1
    ]
    if not candidates:
        return {}
    aliases = {
        "acc": "ACC", "accuracy": "ACC", "prec": "PREC", "precision": "PREC",
        "re": "RE", "recall": "RE", "f1": "F1", "f1macro": "F1",
        "nmi": "NMI", "ari": "ARI",
        "sil": "SIL", "silhouette": "SIL", "lps": "LPS", "mae": "MAE", "rmse": "RMSE",
    }
    metrics: Dict[str, float] = {}
    metric_source: Path | None = None
    for candidate in sorted(candidates, key=lambda path: path.stat().st_mtime, reverse=True):
        with candidate.open("r", encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                for key, raw in row.items():
                    normalized = re.sub(r"[^a-z0-9]", "", key.strip().casefold())
                    metric = aliases.get(normalized)
                    if not metric:
                        continue
                    try:
                        metrics[metric] = float(raw)
                    except (TypeError, ValueError):
                        continue
                if metrics:
                    metric_source = candidate
                    break
        if metrics:
            break
    if not metrics and task == "classification":
        import numpy as np
        import pandas as pd
        from scipy.optimize import linear_sum_assignment
        from sklearn.cluster import KMeans
        from sklearn.metrics import (
            accuracy_score,
            adjusted_rand_score,
            f1_score,
            normalized_mutual_info_score,
            precision_score,
            recall_score,
        )

        for candidate in sorted(candidates, key=lambda path: path.stat().st_mtime, reverse=True):
            try:
                frame = pd.read_csv(candidate)
            except Exception:
                continue
            label_column = next(
                (name for name in ("true_label", "true", "label", "Label") if name in frame),
                None,
            )
            if not label_column:
                continue
            valid = frame[label_column].notna()
            truth, _ = pd.factorize(frame.loc[valid, label_column])
            prediction_column = next(
                (name for name in ("prediction", "predicted", "predicted_label", "cluster") if name in frame),
                None,
            )
            if prediction_column:
                predicted, _ = pd.factorize(frame.loc[valid, prediction_column])
            else:
                latent_columns = [
                    name for name in frame if re.fullmatch(r"z\d+", str(name))
                ]
                if not latent_columns:
                    continue
                latent = frame.loc[valid, latent_columns].apply(
                    pd.to_numeric, errors="coerce"
                ).fillna(0)
                latent = latent.replace([np.inf, -np.inf], 0).clip(-1e12, 1e12)
                predicted = KMeans(
                    n_clusters=len(np.unique(truth)), n_init=20, random_state=42,
                ).fit_predict(latent)
            matrix = np.zeros(
                (len(np.unique(truth)), len(np.unique(predicted))), dtype=int
            )
            for actual, guessed in zip(truth, predicted):
                matrix[actual, guessed] += 1
            rows, columns = linear_sum_assignment(-matrix)
            mapping = {column: row for row, column in zip(rows, columns)}
            aligned = np.array([mapping.get(value, value) for value in predicted])
            metrics = {
                "ACC": float(accuracy_score(truth, aligned)),
                "PREC": float(precision_score(truth, aligned, average="macro", zero_division=0)),
                "RE": float(recall_score(truth, aligned, average="macro", zero_division=0)),
                "F1": float(f1_score(truth, aligned, average="macro", zero_division=0)),
                "NMI": float(normalized_mutual_info_score(truth, predicted)),
                "ARI": float(adjusted_rand_score(truth, predicted)),
            }
            metric_source = candidate
            break
    if not metrics and task == "clustering":
        for summary_path in output_dir.rglob("metric.txt"):
            try:
                summary = json.loads(summary_path.read_text(encoding="utf-8"))
                if "silh" in summary:
                    metrics["SIL"] = float(summary["silh"])
                if "survival" in summary:
                    metrics["LPS"] = float(summary["survival"])
            except (OSError, ValueError, TypeError, json.JSONDecodeError):
                continue
            if metrics:
                metric_source = summary_path
                break
    if not metrics and task == "clustering":
        import numpy as np
        import pandas as pd
        from lifelines.statistics import multivariate_logrank_test
        from sklearn.metrics import silhouette_score
        from sklearn.preprocessing import StandardScaler

        for candidate in sorted(candidates, key=lambda path: path.stat().st_mtime, reverse=True):
            try:
                assignments = pd.read_csv(candidate)
            except Exception:
                continue
            if str(assignments.columns[0]).startswith("Unnamed"):
                assignments = assignments.rename(columns={assignments.columns[0]: "sample"})
            sample_column = next(
                (name for name in ("sample", "Sample", "sample_name") if name in assignments),
                None,
            )
            cluster_column = next(
                (
                    name for name in ("cluster", "Cluster", "SubtypeGAN", "predictions")
                    if name in assignments
                ),
                None,
            )
            if not sample_column or not cluster_column or assignments[cluster_column].nunique() < 2:
                continue
            feature_blocks = []
            sample_ids = assignments[sample_column].astype(str).tolist()
            for modality in ("mRNA", "miRNA", "CNV", "Methy"):
                path = RAW_DATA_ROOT / matrix_relative_path(
                    str(params["dataset"]), str(params.get("version", "Top")), modality
                )
                frame = pd.read_csv(path, index_col=0).apply(pd.to_numeric, errors="coerce")
                selected = frame.var(axis=1).nlargest(min(25, len(frame))).index
                feature_blocks.append(frame.loc[selected, sample_ids].T)
            values = pd.concat(feature_blocks, axis=1).replace([np.inf, -np.inf], np.nan)
            values = values.fillna(values.median()).clip(-1e12, 1e12)
            values = StandardScaler().fit_transform(values)
            clusters = assignments[cluster_column].to_numpy()
            metrics["SIL"] = float(silhouette_score(values, clusters))

            annotation = annotation_relative_path(
                str(params["dataset"]), str(params.get("version", "Top"))
            )
            if annotation:
                survival = pd.read_csv(RAW_DATA_ROOT / annotation[1])
                sample_key = next(
                    (name for name in ("sample_name", "sample", "Sample") if name in survival),
                    None,
                )
                if sample_key and {"survival_times", "event_observed"} <= set(survival):
                    survival = survival.set_index(sample_key).reindex(sample_ids)
                    valid = survival[["survival_times", "event_observed"]].notna().all(axis=1)
                    test = multivariate_logrank_test(
                        survival.loc[valid, "survival_times"],
                        clusters[valid.to_numpy()],
                        survival.loc[valid, "event_observed"],
                    )
                    metrics["LPS"] = float(-np.log10(max(float(test.p_value), 1e-300)))
            metric_source = candidate
            break
    if metric_source:
        save_benchmark_metrics(
            job_id,
            task,
            str(params["dataset"]),
            str(params["method"]),
            metrics,
            str(metric_source),
        )
    return metrics


def _materialize_logged_metrics(
    params: Dict[str, object],
    output_dir: Path,
    log_path: Path,
) -> None:
    """Convert fold metrics printed by legacy runners into a durable artifact."""
    method = str(params.get("method"))
    if not log_path.is_file() or method not in {"CustOmics", "GAIN", "GRAPE"}:
        return
    import ast

    text = log_path.read_text(encoding="utf-8", errors="replace")
    if method in {"GAIN", "GRAPE"}:
        patterns = (
            (
                r"RMSE Performance:\s*([0-9.eE+-]+)",
                r"MAE Performance:\s*([0-9.eE+-]+)",
            )
            if method == "GAIN"
            else (
                r"(?:test\s+rmse:|rmse:)\s*([0-9.eE+-]+)",
                r"(?:test\s+l1:|mae:)\s*([0-9.eE+-]+)",
            )
        )
        rmse_values = re.findall(patterns[0], text, flags=re.IGNORECASE)
        mae_values = re.findall(patterns[1], text, flags=re.IGNORECASE)
        if not rmse_values or not mae_values:
            return
        metrics = {"MAE": float(mae_values[-1]), "RMSE": float(rmse_values[-1])}
        path = output_dir / (
            f"results_{params['dataset']}_{params.get('modality', 'mRNA')}_{method}.csv"
        )
        with path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(metrics))
            writer.writeheader()
            writer.writerow(metrics)
        return

    rows = []
    for line in text.splitlines():
        stripped = line.strip()
        if not (stripped.startswith("[{") and stripped.endswith("}]")):
            continue
        try:
            value = ast.literal_eval(stripped)
        except (SyntaxError, ValueError):
            continue
        if isinstance(value, list) and value and isinstance(value[0], dict):
            rows.append(value[0])
    if not rows:
        return
    columns = {
        "ACC": "Accuracy",
        "PREC": "Precision",
        "RE": "Recall",
        "F1": "F1-score",
    }
    metrics = {
        target: sum(float(row[source]) for row in rows if source in row)
        / sum(1 for row in rows if source in row)
        for target, source in columns.items()
        if any(source in row for row in rows)
    }
    path = output_dir / (
        f"results_{params['dataset']}_{params.get('version', 'Top')}_CustOmics.csv"
    )
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(metrics))
        writer.writeheader()
        writer.writerow(metrics)


def _benchmark_cwd(params: Dict[str, object]) -> Path:
    method = str(params.get("method"))
    if method in {"SubtypeGAN", "MCluster-VAEs"}:
        return (BENCHMARK_ROOT / PYTHON_CLUSTERING_SCRIPTS[method]).parent
    return BENCHMARK_ROOT


def _materialize_legacy_artifacts(
    params: Dict[str, object],
    output_dir: Path,
) -> None:
    """Move fixed-path upstream output into the job's isolated directory."""
    if str(params.get("method")) != "SubtypeGAN":
        return
    script_dir = (BENCHMARK_ROOT / PYTHON_CLUSTERING_SCRIPTS["SubtypeGAN"]).parent
    stem = f"{params['dataset']}_{params.get('version', 'Top')}.SubtypeGAN"
    source = script_dir / "results" / stem
    if not source.is_file():
        return
    import pandas as pd

    frame = pd.read_csv(source, sep="\t", index_col=0)
    cluster_column = frame.columns[0]
    pd.DataFrame({
        "sample": frame.index.astype(str),
        "cluster": frame[cluster_column].to_numpy(),
    }).to_csv(output_dir / f"results_{stem}.csv", index=False)


def launch_benchmark(params: Dict[str, object]) -> Dict[str, object]:
    readiness = benchmark_readiness(params)
    if not readiness["ready"]:
        raise RuntimeError("; ".join(str(issue) for issue in readiness["issues"]))
    job = create_job("benchmark", params)
    output_dir = RESULTS_ROOT / str(params["task"]) / job["id"]
    output_dir.mkdir(parents=True, exist_ok=True)
    command = build_benchmark_command(params, output_dir)

    def run() -> None:
        import time

        log_path = LOGS_ROOT / f"{job['id']}.log"
        started_epoch = time.time()
        update_job(job["id"], status="running", progress=0.05, message="Benchmark running", started_at=utc_now(), log_path=str(log_path))
        try:
            if not BENCHMARK_ROOT.exists():
                raise FileNotFoundError("The official benchmark repository is not installed; initialize it from the system page")
            environment = os.environ.copy()
            environment["MLOMICS_DATA_ROOT"] = str(RAW_DATA_ROOT)
            environment["PATH"] = (
                str(Path(sys.executable).parent)
                + os.pathsep
                + str(Path(_find_executable("Rscript") or "/usr/bin/Rscript").parent)
                + os.pathsep
                + "/opt/homebrew/opt/libpng/bin"
                + os.pathsep
                + environment.get("PATH", "")
            )
            environment["RETICULATE_PYTHON"] = sys.executable
            environment["PYTHONPATH"] = (
                str(Path(__file__).with_name("runtime_compat"))
                + os.pathsep
                + environment.get("PYTHONPATH", "")
            )
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(
                    job["id"], command, cwd=str(_benchmark_cwd(params)),
                    env=environment, log=log,
                )
            if return_code:
                raise RuntimeError(f"Job exited with code {return_code}; see the run log")
            _materialize_legacy_artifacts(params, output_dir)
            _materialize_logged_metrics(params, output_dir, log_path)
            metrics = _collect_metrics(job["id"], params, output_dir, started_epoch)
            if not metrics:
                raise RuntimeError("The model process finished without producing recognized published evaluation metrics")
            artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            update_job(
                job["id"], status="completed", progress=1.0, message="Benchmark complete",
                result_json=json.dumps({
                    "command_adapter": Path(command[1]).name,
                    "output_dir": str(output_dir),
                    "artifacts": artifacts,
                    "metrics": metrics,
                }, ensure_ascii=False),
                finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:
            artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            update_job(
                job["id"],
                status="failed",
                message=str(error),
                result_json=json.dumps(
                    {
                        "command_adapter": Path(command[1]).name,
                        "output_dir": str(output_dir),
                        "artifacts": artifacts,
                        "partial": True,
                    },
                    ensure_ascii=False,
                ),
                finished_at=utc_now(),
            )

    threading.Thread(target=run, daemon=True).start()
    return job


def _r_string(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _adapt_selected_gene_heatmap(
    source: str,
    genes: List[str],
    p_value_cutoff: float,
) -> str:
    marker = "# Add a column for Sample names" if genes else "# Filter DEGAll for genes with"
    marker_index = source.find(marker)
    if marker_index < 0:
        raise RuntimeError("The official Heatmap.R structure has changed; parameter adaptation cannot be applied")
    gene_vector = "c(" + ", ".join(_r_string(gene) for gene in genes) + ")"
    if genes:
        selection = '''feature_names <- rownames(expression_data)
matched_positions <- match(toupper(requested_genes), toupper(feature_names))
selected_gene_names <- unique(feature_names[matched_positions[!is.na(matched_positions)]])
missing_gene_names <- requested_genes[is.na(matched_positions)]
if (length(missing_gene_names) > 0) {
  warning(sprintf("Genes not found and skipped: %s", paste(missing_gene_names, collapse = ", ")))
}

# Only calculate statistics for requested genes; avoid expanding the full matrix.
selected_gene_statistics <- bind_rows(lapply(selected_gene_names, function(gene) {
  values <- as.numeric(expression_data[gene, ])
  group_1 <- values[labels$Label == 1]
  group_0 <- values[labels$Label == 0]
  mean_1 <- mean(group_1, na.rm = TRUE)
  mean_0 <- mean(group_0, na.rm = TRUE)
  log_fc <- if (is.finite(mean_0) && is.finite(mean_1) && mean_0 > 0 && mean_1 > 0) log2(mean_1 / mean_0) else NA_real_
  p_value <- tryCatch(t.test(group_1, group_0)$p.value, error = function(error) NA_real_)
  data.frame(
    Gene = gene,
    mean_expr_1 = mean_1,
    mean_expr_0 = mean_0,
    log2FoldChange = log_fc,
    pValue = p_value,
    logFC = log_fc,
    PValue = p_value,
    Significant = is.finite(p_value) && p_value < analysis_p_value_cutoff
  )
}))
'''
    else:
        selection = '''selected_gene_names <- DEGAll %>%
  filter(pValue < analysis_p_value_cutoff & abs(log2FoldChange) > 0.5) %>%
  arrange(pValue, desc(abs(log2FoldChange))) %>%
  slice_head(n = 50) %>%
  pull(Gene)

selected_gene_statistics <- DEGAll %>%
  filter(Gene %in% selected_gene_names) %>%
  mutate(Significant = pValue < analysis_p_value_cutoff) %>%
  arrange(match(Gene, selected_gene_names))
'''
    tail = f'''# MLOmics parameter adapter: honor the requested genes and P-value cutoff.
requested_genes <- {gene_vector}
analysis_p_value_cutoff <- {p_value_cutoff:.12g}

{selection}

if (length(selected_gene_names) == 0) {{
  stop("No requested or significant genes are available for this matrix")
}}

# Preserve the official differential statistics as a reproducible side artifact.
write.csv(
  selected_gene_statistics,
  file.path(Sys.getenv("MLOMICS_OUTPUT_DIR"), "selected_gene_statistics.csv"),
  row.names = FALSE
)

# Plot genes as rows and samples as columns, with sample labels as annotations.
heatmap_matrix <- as.matrix(expression_data[selected_gene_names, , drop = FALSE])
storage.mode(heatmap_matrix) <- "numeric"
label_values <- labels$Label
valid_samples <- !is.na(label_values) & label_values %in% c(0, 1)
heatmap_matrix <- heatmap_matrix[, valid_samples, drop = FALSE]
label_values <- label_values[valid_samples]
heatmap_matrix[!is.finite(heatmap_matrix)] <- NA

# Row-wise Z scores make expression patterns comparable between genes.
gene_means <- rowMeans(heatmap_matrix, na.rm = TRUE)
gene_sds <- apply(heatmap_matrix, 1, sd, na.rm = TRUE)
valid_genes <- is.finite(gene_means) & is.finite(gene_sds) & gene_sds > 0
if (!all(valid_genes)) {{
  warning(sprintf("Skipped %d constant or invalid genes", sum(!valid_genes)))
}}
heatmap_matrix <- heatmap_matrix[valid_genes, , drop = FALSE]
gene_means <- gene_means[valid_genes]
gene_sds <- gene_sds[valid_genes]
if (nrow(heatmap_matrix) == 0 || ncol(heatmap_matrix) == 0) {{
  stop("No finite, variable expression values remain for the heatmap")
}}
heatmap_matrix <- sweep(heatmap_matrix, 1, gene_means, "-")
heatmap_matrix <- sweep(heatmap_matrix, 1, gene_sds, "/")
heatmap_matrix[heatmap_matrix < -2.5] <- -2.5
heatmap_matrix[heatmap_matrix > 2.5] <- 2.5

annotation_col <- data.frame(Label = factor(label_values))
rownames(annotation_col) <- colnames(heatmap_matrix)

pheatmap(
  heatmap_matrix,
  cluster_rows = nrow(heatmap_matrix) > 1,
  cluster_cols = ncol(heatmap_matrix) > 1,
  annotation_col = annotation_col,
  show_rownames = TRUE,
  show_colnames = FALSE,
  color = colorRampPalette(c("#2166ac", "white", "#b2182b"))(50),
  breaks = seq(-2.5, 2.5, length.out = 51),
  main = sprintf("Selected gene expression (%d gene%s)", nrow(heatmap_matrix), ifelse(nrow(heatmap_matrix) == 1, "", "s"))
)
'''
    return source[:marker_index] + tail


def _prepare_r_analysis(
    source_path: Path,
    output_dir: Path,
    params: Dict[str, object],
) -> Path:
    dataset = str(params["dataset"])
    version = str(params.get("version", "Top"))
    modality = str(params.get("modality", "mRNA"))
    genes = [
        gene
        for gene in params.get("genes", [])
        if isinstance(gene, str) and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", gene)
    ][:50]
    cancer_type = dataset.removeprefix("GS-").removeprefix("Imp-")
    source = source_path.read_text(encoding="utf-8")
    source = re.sub(
        r"cancer_type\s*<-\s*(['\"]).*?\1",
        f"cancer_type <- {_r_string(cancer_type)}",
        source,
        count=1,
    )
    source = source.replace("/Top/", f"/{version}/")
    suffix = "_top" if version == "Top" else "_aligned" if version == "Aligned" else ""
    source = re.sub(r"_(?:top|aligned)\.csv", suffix + ".csv", source)
    source = source.replace("_mRNA", "_" + modality)
    if genes:
        gene_vector = "c(" + ", ".join(_r_string(gene) for gene in genes) + ")"
        source = re.sub(
            r"genes_of_interest\s*<-\s*c\([^\n]*\)",
            "genes_of_interest <- " + gene_vector,
            source,
        )
    if source_path.name == "Heatmap.R":
        source = _adapt_selected_gene_heatmap(
            source,
            genes,
            float(params.get("p_value_cutoff", 0.05)),
        )
        source = re.sub(
            r"gene_of_interest\s*<-\s*(?:c\([^\n]*\)|(['\"]).*?\1)",
            "gene_of_interest <- " + gene_vector,
            source,
        )
    patched_path = output_dir / "official_analysis_patched.R"
    patched_path.write_text(source, encoding="utf-8")
    wrapper_path = output_dir / "run_analysis.R"
    pdf_path = output_dir / "analysis_plots.pdf"
    wrapper_path.write_text(
        "options(warn=1)\n"
        + f"pdf({_r_string(str(pdf_path))}, width=12, height=8, onefile=TRUE)\n"
        + f"source({_r_string(str(patched_path))}, chdir=FALSE)\n"
        + "while (dev.cur() > 1) dev.off()\n",
        encoding="utf-8",
    )
    return wrapper_path


def launch_analysis(tool_id: str, params: Dict[str, object]) -> Dict[str, object]:
    manifest = next((tool for tool in ANALYSIS_TOOLS if tool["id"] == tool_id), None)
    if not manifest:
        raise ValueError(f"Unknown analysis tool: {tool_id}")
    readiness = analysis_readiness(tool_id, params)
    if not readiness["ready"]:
        raise RuntimeError("; ".join(str(issue) for issue in readiness["issues"]))
    job_params = {"task": "analysis", "method": tool_id, **params}
    job = create_job("analysis", job_params)

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        output_dir = RESULTS_ROOT / "analysis" / job["id"]
        output_dir.mkdir(parents=True, exist_ok=True)
        update_job(job["id"], status="running", progress=0.05, message=f"Running {manifest['name']}", started_at=utc_now(), log_path=str(log_path))
        try:
            config_path = output_dir / "analysis-config.json"
            config_path.write_text(
                json.dumps({"tool": manifest, "parameters": params}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            if manifest["engine"] == "r":
                executable = _find_executable("Rscript")
                if not executable:
                    raise RuntimeError("Rscript is not installed locally; use the project Docker environment to run R analyses")
                script_path = BENCHMARK_ROOT / "Auxiliary_Resource/R" / str(manifest["source"])
                wrapper_path = _prepare_r_analysis(script_path, output_dir, params)
                command = [executable, str(wrapper_path)]
            else:
                annotation = annotation_relative_path(str(params["dataset"]), str(params.get("version", "Top")))
                if not annotation:
                    raise RuntimeError("This analysis requires a label file")
                command = [
                    sys.executable,
                    str(Path(__file__).with_name("native_analysis_worker.py")),
                    "--tool-id", tool_id,
                    "--matrix", str(readiness["matrix_path"]),
                    "--annotation", str(readiness["annotation_path"]),
                    "--output-dir", str(output_dir),
                    "--p-value", str(params.get("p_value_cutoff", 0.05)),
                    "--genes", ",".join(
                        str(item) for item in params.get("genes", []) if str(item).strip()
                    ),
                    "--k", str(int(params.get("k", 3))),
                ]
                if str(params.get("group_a", "")).strip():
                    command.extend(["--group-a", str(params["group_a"]).strip()])
                if str(params.get("group_b", "")).strip():
                    command.extend(["--group-b", str(params["group_b"]).strip()])
            environment = os.environ.copy()
            environment["MLOMICS_DATA_ROOT"] = str(RAW_DATA_ROOT)
            environment["MLOMICS_OUTPUT_DIR"] = str(output_dir)
            environment["MPLBACKEND"] = "Agg"
            with log_path.open("w", encoding="utf-8") as log:
                return_code = _run_job_process(
                    job["id"],
                    command,
                    cwd=str(output_dir),
                    env=environment,
                    log=log,
                )
            if return_code:
                raise RuntimeError(f"Analysis exited with code {return_code}; see the log")
            artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            summary_path = output_dir / "analysis_summary.json"
            summary = (
                json.loads(summary_path.read_text(encoding="utf-8"))
                if summary_path.exists()
                else None
            )
            warning = (
                summary
                and isinstance(summary.get("enrichment"), dict)
                and summary["enrichment"].get("status") == "failed"
            )
            update_job(
                job["id"],
                status="completed",
                progress=1.0,
                message=(
                    "Analysis complete; enrichment could not be retrieved"
                    if warning
                    else "Analysis complete"
                ),
                result_json=json.dumps(
                    {
                        "output_dir": str(output_dir),
                        "artifacts": artifacts,
                        "summary": summary,
                        "warnings": (
                            [str(summary["enrichment"].get("error"))]
                            if warning
                            else []
                        ),
                    },
                    ensure_ascii=False,
                ),
                finished_at=utc_now(),
            )
        except JobCancelled:
            return
        except Exception as error:
            partial_artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            update_job(
                job["id"],
                status="failed",
                message=str(error),
                result_json=json.dumps(
                    {
                        "output_dir": str(output_dir),
                        "artifacts": partial_artifacts,
                        "partial": True,
                    },
                    ensure_ascii=False,
                ),
                finished_at=utc_now(),
            )

    threading.Thread(target=run, daemon=True).start()
    return job
