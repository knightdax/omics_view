from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


CLASSICAL_METHODS = ("XGBoost", "SVM", "RF", "LR")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Stable MLOmics classical-classification adapter"
    )
    parser.add_argument("--benchmark-root", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--dataset", required=True)
    parser.add_argument("--version", default="Top")
    parser.add_argument("--method", choices=CLASSICAL_METHODS, required=True)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def evaluate_predictions(y_true, y_pred) -> dict[str, float]:
    from sklearn.metrics import (
        accuracy_score,
        adjusted_rand_score,
        f1_score,
        normalized_mutual_info_score,
        precision_score,
        recall_score,
    )

    return {
        "ACC": float(accuracy_score(y_true, y_pred)),
        "PREC": float(precision_score(y_true, y_pred, average="weighted", zero_division=0)),
        "RE": float(recall_score(y_true, y_pred, average="weighted", zero_division=0)),
        "F1": float(f1_score(y_true, y_pred, average="weighted", zero_division=0)),
        "NMI": float(normalized_mutual_info_score(y_true, y_pred)),
        "ARI": float(adjusted_rand_score(y_true, y_pred)),
    }


def build_classifier(method: str, seed: int):
    if method == "XGBoost":
        import xgboost as xgb

        return xgb.XGBClassifier(
            n_estimators=100,
            max_depth=6,
            eval_metric="mlogloss",
            random_state=seed,
            n_jobs=-1,
        )
    if method == "SVM":
        from sklearn.svm import SVC

        return SVC(kernel="rbf", C=1.0, random_state=seed)
    if method == "RF":
        from sklearn.ensemble import RandomForestClassifier

        return RandomForestClassifier(n_estimators=100, random_state=seed, n_jobs=-1)
    if method == "LR":
        from sklearn.linear_model import LogisticRegression

        return LogisticRegression(max_iter=1000, random_state=seed, n_jobs=-1)
    raise ValueError(f"Unsupported classical classifier: {method}")


def main() -> None:
    args = parse_args()
    benchmark_root = Path(args.benchmark_root).resolve()
    data_root = Path(args.data_root).resolve()
    output_dir = Path(args.output_dir).resolve()
    loader_path = benchmark_root / "utils/data_loader.py"
    if not loader_path.is_file():
        raise FileNotFoundError(f"Official MLOmics data loader not found: {loader_path}")

    sys.path.insert(0, str(benchmark_root))

    import numpy as np
    import pandas as pd
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import LabelEncoder
    from utils.data_loader import MLOmicsLoader

    loader = MLOmicsLoader(str(data_root))
    omics = loader.load_omics(args.dataset, version=args.version)
    labels = loader.load_labels(args.dataset, version=args.version)
    sample_ids = list(next(iter(omics.values())).columns.astype(str))

    for modality, frame in omics.items():
        if list(frame.columns.astype(str)) != sample_ids:
            raise ValueError(f"Sample order mismatch in {modality}")

    matrix = np.concatenate(
        [frame.T.to_numpy(dtype="float32", copy=False) for frame in omics.values()],
        axis=1,
    )
    valid = ~pd.isna(labels)
    matrix = matrix[valid]
    labels = np.asarray(labels)[valid]
    sample_ids = [sample for sample, keep in zip(sample_ids, valid) if keep]
    encoded = LabelEncoder().fit_transform(labels)

    indices = np.arange(len(encoded))
    train_indices, test_indices = train_test_split(
        indices,
        test_size=args.test_size,
        random_state=args.seed,
        stratify=encoded,
    )
    classifier = build_classifier(args.method, args.seed)
    classifier.fit(matrix[train_indices], encoded[train_indices])
    predictions = classifier.predict(matrix[test_indices])
    metrics = evaluate_predictions(encoded[test_indices], predictions)

    output_dir.mkdir(parents=True, exist_ok=True)
    result_path = output_dir / f"results_{args.dataset}_{args.version}_{args.method}.csv"
    pd.DataFrame([{"method": args.method, **metrics}]).to_csv(result_path, index=False)
    prediction_path = output_dir / "predictions.csv"
    pd.DataFrame(
        {
            "sample": [sample_ids[index] for index in test_indices],
            "truth": encoded[test_indices],
            "prediction": predictions,
        }
    ).to_csv(prediction_path, index=False)
    manifest = {
        "adapter": "MLOmics classical classification",
        "official_loader": str(loader_path),
        "dataset": args.dataset,
        "version": args.version,
        "method": args.method,
        "modalities": list(omics),
        "seed": args.seed,
        "test_size": args.test_size,
        "train_samples": int(len(train_indices)),
        "test_samples": int(len(test_indices)),
        "feature_count": int(matrix.shape[1]),
        "metrics": metrics,
    }
    (output_dir / "run-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(manifest, ensure_ascii=False))
    print(f"Results saved to: {result_path}")


if __name__ == "__main__":
    main()
