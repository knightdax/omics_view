"""Resource-bounded adapters for classical imputation benchmarks."""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--matrix", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--dataset", required=True)
    parser.add_argument("--modality", required=True)
    parser.add_argument("--method", required=True, choices=["Mean", "KNN", "MICE", "SVD", "Spectral"])
    parser.add_argument("--missing-rate", required=True, type=float)
    return parser.parse_args()


def mean_impute(values):
    import numpy as np

    means = np.nanmean(values, axis=0)
    means = np.where(np.isfinite(means), means, 0.0)
    rows, columns = np.where(np.isnan(values))
    result = values.copy()
    result[rows, columns] = means[columns]
    return result


def mice_impute(values, block_size: int = 64):
    """Apply chained equations in feature blocks to bound O(p³) memory."""
    import numpy as np
    from sklearn.experimental import enable_iterative_imputer  # noqa: F401
    from sklearn.impute import IterativeImputer

    result = values.copy()
    for start in range(0, values.shape[1], block_size):
        stop = min(start + block_size, values.shape[1])
        block = values[:, start:stop]
        if not np.isnan(block).any():
            continue
        result[:, start:stop] = IterativeImputer(
            max_iter=5, random_state=42, skip_complete=True,
            initial_strategy="mean",
        ).fit_transform(block)
    return result


def low_rank_impute(values, rank: int = 25, iterations: int = 8, shrinkage: float = 0.0):
    import numpy as np
    from sklearn.utils.extmath import randomized_svd

    missing = np.isnan(values)
    result = mean_impute(values)
    rank = max(1, min(rank, min(result.shape) - 1))
    for _ in range(iterations):
        u, singular, vt = randomized_svd(result, n_components=rank, random_state=42)
        if shrinkage:
            singular = np.maximum(singular - shrinkage, 0)
        estimate = (u * singular) @ vt
        result[missing] = estimate[missing]
        result[~missing] = values[~missing]
    return result


def main() -> None:
    args = arguments()
    import numpy as np
    import pandas as pd
    from sklearn.impute import KNNImputer

    frame = pd.read_csv(args.matrix, index_col=0)
    values = frame.T.to_numpy(dtype=float)
    finite = np.isfinite(values)
    if not finite.all():
        values = values.copy()
        values[~finite] = np.nan
        values = mean_impute(values)
    rng = np.random.default_rng(42)
    mask = rng.random(values.shape) < args.missing_rate
    observed = values.copy()
    observed[mask] = np.nan

    if args.method == "Mean":
        imputed = mean_impute(observed)
        details = {"strategy": "feature mean"}
    elif args.method == "KNN":
        imputed = KNNImputer(n_neighbors=5, weights="distance").fit_transform(observed)
        details = {"neighbors": 5, "weights": "distance"}
    elif args.method == "MICE":
        imputed = mice_impute(observed)
        details = {"max_iterations": 5, "feature_block_size": 64}
    elif args.method == "SVD":
        imputed = low_rank_impute(observed, rank=25)
        details = {"rank": min(25, min(values.shape) - 1), "iterations": 8}
    else:
        scale = float(np.nanstd(observed)) * 0.1
        imputed = low_rank_impute(observed, rank=25, shrinkage=scale)
        details = {
            "rank": min(25, min(values.shape) - 1),
            "iterations": 8,
            "singular_value_shrinkage": scale,
        }

    if imputed.shape != values.shape or np.isnan(imputed).any():
        raise RuntimeError("The imputer did not return a complete matrix with the original shape")
    errors = imputed[mask] - values[mask]
    mae = float(np.mean(np.abs(errors)))
    rmse = float(np.sqrt(np.mean(errors ** 2)))
    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    result = {
        "dataset": args.dataset,
        "omics": args.modality,
        "miss_rate": args.missing_rate,
        "method": args.method,
        "MAE": mae,
        "RMSE": rmse,
    }
    pd.DataFrame([result]).to_csv(
        output / f"results_{args.dataset}_{args.modality}_{args.method}.csv", index=False,
    )
    (output / "run-manifest.json").write_text(json.dumps({
        **result,
        "samples": int(values.shape[0]),
        "features": int(values.shape[1]),
        "masked_values": int(mask.sum()),
        "adapter": details,
    }, indent=2))


if __name__ == "__main__":
    main()
