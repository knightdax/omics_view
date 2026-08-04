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
from .storage import annotation_relative_path, matrix_relative_path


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
        issues.append("官方基准仓库尚未初始化")
    missing_dependencies = [
        _requirement_label(requirement)
        for requirement in METHOD_REQUIREMENTS[task][method]
        if not _requirement_available(requirement)
    ]
    if missing_dependencies:
        issues.append("缺少运行依赖：" + "、".join(missing_dependencies))

    required_modalities = [modality] if task == "imputation" else ["mRNA", "miRNA", "CNV", "Methy"]
    missing_files = []
    for required_modality in required_modalities:
        path = RAW_DATA_ROOT / matrix_relative_path(dataset, version, required_modality)
        if not path.exists():
            missing_files.append(str(path.relative_to(RAW_DATA_ROOT)))
    if missing_files:
        issues.append(f"缺少 {len(missing_files)} 个原始组学矩阵")

    return {
        "ready": not issues,
        "issues": issues,
        "missing_dependencies": missing_dependencies,
        "missing_files": missing_files,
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
        issues.append("该分析仅支持 Pan-cancer 数据集")
    elif expected == "classification" and (info["task"] != "classification" or dataset == "Pan-cancer"):
        issues.append("该分析需要 GS-* 分类数据集")
    elif expected == "clustering" and info["task"] != "clustering":
        issues.append("该分析需要聚类数据集")
    if version not in info["versions"]:
        issues.append(f"{dataset} 不提供 {version} 版本")
    if modality not in info["omics"]:
        issues.append(f"{dataset} 不提供 {modality} 组学")

    matrix_path = RAW_DATA_ROOT / matrix_relative_path(dataset, version, modality)
    if not matrix_path.exists():
        issues.append("所选原始矩阵尚未入库")
    annotation = annotation_relative_path(dataset, version)
    annotation_path = RAW_DATA_ROOT / annotation[1] if annotation else None
    if annotation_path is None or not annotation_path.exists():
        issues.append("所选数据集的标签或生存注释尚未入库")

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
        issues.append("缺少运行依赖：" + "、".join(missing_dependencies))
    if not source_path.exists():
        issues.append("分析执行器不存在")
    return {
        "ready": not issues,
        "issues": issues,
        "missing_dependencies": missing_dependencies,
        "matrix_path": str(matrix_path),
        "annotation_path": str(annotation_path) if annotation_path else None,
        "engine": manifest["engine"],
    }


def bootstrap_repository() -> Dict[str, object]:
    job = create_job("bootstrap", {"repository": GITHUB_REPOSITORY})

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        update_job(job["id"], status="running", started_at=utc_now(), progress=0.1, message="正在获取官方基准仓库", log_path=str(log_path))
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
                job["id"], status="completed", progress=1.0, message="官方基准仓库已就绪",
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


def build_benchmark_command(params: Dict[str, object]) -> List[str]:
    task = str(params["task"])
    dataset = str(params["dataset"])
    version = str(params.get("version", "Top"))
    method = str(params["method"])
    _validate_method(task, method)
    info = dataset_or_error(dataset)
    if info["task"] != task:
        raise ValueError(f"{dataset} is a {info['task']} dataset, not {task}")
    output = RESULTS_ROOT / task
    output.mkdir(parents=True, exist_ok=True)

    if task == "classification":
        data_path = RAW_DATA_ROOT / "Classification_datasets"
        if method in {"XGBoost", "SVM", "RF", "LR"}:
            return [
                "bash", str(BENCHMARK_ROOT / "scripts/Classification/Classifiers.sh"),
                dataset, version, str(data_path), str(output), method,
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


def _collect_metrics(job_id: str, params: Dict[str, object], since: float) -> Dict[str, float]:
    task = str(params["task"])
    candidates = [
        path for path in (RESULTS_ROOT / task).rglob("*.csv")
        if path.stat().st_mtime >= since - 1
    ]
    if not candidates:
        return {}
    newest = max(candidates, key=lambda path: path.stat().st_mtime)
    aliases = {
        "prec": "PREC", "precision": "PREC", "nmi": "NMI", "ari": "ARI",
        "sil": "SIL", "silhouette": "SIL", "lps": "LPS", "mae": "MAE", "rmse": "RMSE",
    }
    metrics: Dict[str, float] = {}
    with newest.open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            for key, raw in row.items():
                normalized = key.strip().casefold().replace("_", "")
                metric = aliases.get(normalized)
                if not metric:
                    continue
                try:
                    metrics[metric] = float(raw)
                except (TypeError, ValueError):
                    continue
            if metrics:
                break
    save_benchmark_metrics(job_id, task, str(params["dataset"]), str(params["method"]), metrics, str(newest))
    return metrics


def launch_benchmark(params: Dict[str, object]) -> Dict[str, object]:
    readiness = benchmark_readiness(params)
    if not readiness["ready"]:
        raise RuntimeError("；".join(str(issue) for issue in readiness["issues"]))
    command = build_benchmark_command(params)
    job = create_job("benchmark", params)

    def run() -> None:
        import time

        log_path = LOGS_ROOT / f"{job['id']}.log"
        started_epoch = time.time()
        update_job(job["id"], status="running", progress=0.05, message="基准任务运行中", started_at=utc_now(), log_path=str(log_path))
        try:
            if not BENCHMARK_ROOT.exists():
                raise FileNotFoundError("官方基准仓库尚未安装，请先在系统页面初始化")
            environment = os.environ.copy()
            environment["MLOMICS_DATA_ROOT"] = str(RAW_DATA_ROOT)
            with log_path.open("w", encoding="utf-8") as log:
                process = subprocess.run(
                    command, cwd=str(BENCHMARK_ROOT), env=environment,
                    stdout=log, stderr=subprocess.STDOUT, check=False,
                )
            if process.returncode:
                raise RuntimeError(f"任务退出码 {process.returncode}，请查看运行日志")
            metrics = _collect_metrics(job["id"], params, started_epoch)
            update_job(
                job["id"], status="completed", progress=1.0, message="基准任务完成",
                result_json=json.dumps({"command_adapter": Path(command[1]).name, "results_root": str(RESULTS_ROOT), "metrics": metrics}, ensure_ascii=False),
                finished_at=utc_now(),
            )
        except Exception as error:
            update_job(job["id"], status="failed", message=str(error), finished_at=utc_now())

    threading.Thread(target=run, daemon=True).start()
    return job


def _r_string(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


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
        raise RuntimeError("；".join(str(issue) for issue in readiness["issues"]))
    job_params = {"task": "analysis", "method": tool_id, **params}
    job = create_job("analysis", job_params)

    def run() -> None:
        log_path = LOGS_ROOT / f"{job['id']}.log"
        output_dir = RESULTS_ROOT / "analysis" / job["id"]
        output_dir.mkdir(parents=True, exist_ok=True)
        update_job(job["id"], status="running", progress=0.05, message=f"正在运行 {manifest['name']}", started_at=utc_now(), log_path=str(log_path))
        try:
            if not BENCHMARK_ROOT.exists():
                raise FileNotFoundError("官方基准仓库尚未安装")
            config_path = output_dir / "analysis-config.json"
            config_path.write_text(
                json.dumps({"tool": manifest, "parameters": params}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            if manifest["engine"] == "r":
                executable = shutil.which("Rscript")
                if not executable:
                    raise RuntimeError("本机未安装 Rscript；可使用项目 Docker 环境运行 R 分析")
                script_path = BENCHMARK_ROOT / "Auxiliary_Resource/R" / str(manifest["source"])
                wrapper_path = _prepare_r_analysis(script_path, output_dir, params)
                command = [executable, str(wrapper_path)]
            else:
                annotation = annotation_relative_path(str(params["dataset"]), str(params.get("version", "Top")))
                if not annotation:
                    raise RuntimeError("该分析缺少标签文件")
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
                raise RuntimeError(f"分析退出码 {process.returncode}，请查看日志")
            artifacts = [
                str(path.relative_to(output_dir))
                for path in output_dir.rglob("*")
                if path.is_file()
            ]
            update_job(
                job["id"],
                status="completed",
                progress=1.0,
                message="分析完成",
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
