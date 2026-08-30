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
from typing import Dict, List

from .catalog import ANALYSIS_TOOLS, METHODS, dataset_or_error
from .database import create_job, save_benchmark_metrics, update_job, utc_now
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
        "MAUI": ["numpy", "pandas", "sklearn", "maui"],
        "XOmiVAE": ["numpy", "pandas", "sklearn", "tensorflow"],
        "CustOmics": ["numpy", "pandas", "sklearn", "torch"],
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
        "Mean": ["numpy", "pandas", "sklearn", "fancyimpute"],
        "KNN": ["numpy", "pandas", "sklearn", "fancyimpute"],
        "MICE": ["numpy", "pandas", "sklearn", "fancyimpute"],
        "SVD": ["numpy", "pandas", "sklearn", "fancyimpute"],
        "Spectral": ["numpy", "pandas", "sklearn", "fancyimpute"],
        "GAIN": ["numpy", "pandas", "tensorflow"],
        "GRAPE": ["numpy", "pandas", "torch", "torch_geometric"],
    },
}

ANALYSIS_PYTHON_MODULES = [
    "numpy", "pandas", "scipy", "statsmodels", "gseapy", "matplotlib",
]

MAUI_PACKAGE_ROOT = (
    BENCHMARK_ROOT
    / "Baseline_and_Metric/Classification/Baselines/Python/MAUI/maui"
)
CLASSIFICATION_WORKER = Path(__file__).with_name("classification_worker.py")
CLASSICAL_CLASSIFICATION_METHODS = {"XGBoost", "SVM", "RF", "LR"}


def _requirement_available(requirement: str) -> bool:
    if requirement == "Rscript":
        return shutil.which("Rscript") is not None
    if requirement == "maui":
        return (MAUI_PACKAGE_ROOT / "__init__.py").exists()
    return importlib.util.find_spec(requirement) is not None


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
    return {
        "benchmark_repository": BENCHMARK_ROOT.exists(),
        "benchmark_root": str(BENCHMARK_ROOT),
        "python": shutil.which("python3") is not None,
        "rscript": shutil.which("Rscript") is not None,
        "git": shutil.which("git") is not None,
        "docker": (
            shutil.which("docker") is not None
            or os.getenv("MLOMICS_HOST_DOCKER", "").lower() in {"1", "true", "yes"}
        ),
        "dependencies": {
            requirement: _requirement_available(requirement)
            for requirement in tracked
        },
    }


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
    if annotation_path is None or not annotation_path.exists():
        issues.append("Labels or survival annotations for the selected dataset have not been ingested")

    missing_features: List[str] = []
    feature_versions: Dict[str, List[str]] = {}
    requested_features = [
        feature.strip()
        for feature in params.get("genes", [])
        if isinstance(feature, str) and feature.strip()
    ]
    if tool_id == "heatmap" and requested_features and matrix_path.exists():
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
        source_path = BENCHMARK_ROOT / "Auxiliary_Resource/R" / str(manifest["source"])
    else:
        missing_dependencies = [
            _requirement_label(requirement)
            for requirement in ANALYSIS_PYTHON_MODULES
            if not _requirement_available(requirement)
        ]
        source_path = Path(__file__).with_name("analysis_worker.py")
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
        "missing_features": missing_features,
        "feature_versions": feature_versions,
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
                process = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=False)
            if process.returncode:
                raise RuntimeError(f"git exited with code {process.returncode}")
            update_job(
                job["id"], status="completed", progress=1.0, message="Official benchmark repository ready",
                result_json=json.dumps({"benchmark_root": str(BENCHMARK_ROOT)}, ensure_ascii=False), finished_at=utc_now(),
            )
        except Exception as error:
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
        return [BENCHMARK_ROOT / "scripts/Classification" / CLASSIFICATION_SCRIPTS[method]]
    if task == "clustering":
        return [BENCHMARK_ROOT / "scripts/Clustering" / CLUSTERING_SCRIPTS[method]]
    if method in {"GAIN", "GRAPE"}:
        return [BENCHMARK_ROOT / "scripts/run_imputation.sh"]
    return [BENCHMARK_ROOT / "scripts/Imputation" / IMPUTATION_SCRIPTS[method]]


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
        script = CLASSIFICATION_SCRIPTS[method]
        command = ["bash", str(BENCHMARK_ROOT / "scripts/Classification" / script), dataset, version, str(data_path), str(output)]
        if method == "DeepCC":
            command.append(str(int(params.get("epochs", 10))))
        return command

    if task == "clustering":
        script = CLUSTERING_SCRIPTS[method]
        return [
            "bash", str(BENCHMARK_ROOT / "scripts/Clustering" / script), dataset, version,
            str(RAW_DATA_ROOT / "Clustering_datasets"), str(output), str(int(params.get("k", 3))),
        ]

    missing = float(params.get("missing_rate", 0.3))
    if missing not in {0.3, 0.5, 0.7}:
        raise ValueError("missing_rate must be 0.3, 0.5, or 0.7")
    if method in {"GAIN", "GRAPE"}:
        return [
            "bash", str(BENCHMARK_ROOT / "scripts/run_imputation.sh"),
            "--dataset", dataset, "--omics", str(params.get("modality", "mRNA")),
            "--method", method, "--missing", str(missing), "--data_root", str(RAW_DATA_ROOT),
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
            with log_path.open("w", encoding="utf-8") as log:
                process = subprocess.run(
                    command, cwd=str(BENCHMARK_ROOT), env=environment,
                    stdout=log, stderr=subprocess.STDOUT, check=False,
                )
            if process.returncode:
                raise RuntimeError(f"Job exited with code {process.returncode}; see the run log")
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
        except Exception as error:
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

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
            if not BENCHMARK_ROOT.exists():
                raise FileNotFoundError("The official benchmark repository is not installed")
            config_path = output_dir / "analysis-config.json"
            config_path.write_text(
                json.dumps({"tool": manifest, "parameters": params}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            if manifest["engine"] == "r":
                executable = shutil.which("Rscript")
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
                    str(Path(__file__).with_name("analysis_worker.py")),
                    "--matrix", str(readiness["matrix_path"]),
                    "--annotation", str(readiness["annotation_path"]),
                    "--output-dir", str(output_dir),
                    "--p-value", str(params.get("p_value_cutoff", 0.05)),
                ]
            environment = os.environ.copy()
            environment["MLOMICS_DATA_ROOT"] = str(RAW_DATA_ROOT)
            environment["MLOMICS_OUTPUT_DIR"] = str(output_dir)
            environment["MPLBACKEND"] = "Agg"
            with log_path.open("w", encoding="utf-8") as log:
                process = subprocess.run(
                    command,
                    cwd=str(output_dir),
                    env=environment,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    check=False,
                )
            if process.returncode:
                raise RuntimeError(f"Analysis exited with code {process.returncode}; see the log")
            artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            update_job(
                job["id"],
                status="completed",
                progress=1.0,
                message="Analysis complete",
                result_json=json.dumps(
                    {"output_dir": str(output_dir), "artifacts": artifacts},
                    ensure_ascii=False,
                ),
                finished_at=utc_now(),
            )
        except Exception as error:
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job
