"""Readers for the auxiliary metadata the official benchmark repository ships.

Kept free of web-framework imports so the parsing stays unit-testable without
the API stack installed.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Dict, List, Optional

# Datasets whose numeric class codes stand for a cancer type rather than a
# molecular subtype, and can therefore be resolved against the clinical table.
CANCER_TYPE_LABEL_DATASETS = {"Pan-cancer"}

# Columns of Auxiliary_Resource/Clinical_annotation/Clinical_Rec.csv that the
# portal reports as clinical evidence, mapped to the label shown in the UI.
CLINICAL_FIELDS = {
    "days": "Survival",
    "status": "Outcome",
    "age_at_initial_pathologic_diagnosis": "Age",
    "gender": "Sex",
    "pathologic_stage": "Pathologic stage",
}


def cancer_full_names(readme: Path) -> Dict[str, str]:
    """Read the cancer-type abbreviation table published in the README."""
    if not readme.exists():
        return {}
    names: Dict[str, str] = {}
    for line in readme.read_text(encoding="utf-8").splitlines():
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if len(cells) != 3 or not cells[0].isdigit():
            continue
        _, full_name, abbreviation = cells
        if abbreviation:
            names[abbreviation] = full_name
    return names


def clinical_coverage(clinical_csv: Path) -> Dict[str, Dict[str, object]]:
    """Count the clinical records available per cancer type.

    Coverage is uneven in the published table, so every study reports its own
    record count instead of inheriting a repository-wide "clinical: yes".
    """
    if not clinical_csv.exists():
        return {}
    counts: Dict[str, Dict[str, int]] = {}
    with clinical_csv.open("r", newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            cancer = (row.get("label") or "").strip()
            if not cancer:
                continue
            bucket = counts.setdefault(cancer, {"records": 0})
            bucket["records"] += 1
            for column in CLINICAL_FIELDS:
                if (row.get(column) or "").strip():
                    bucket[column] = bucket.get(column, 0) + 1
    coverage: Dict[str, Dict[str, object]] = {}
    for cancer, bucket in counts.items():
        records = bucket["records"]
        fields: List[str] = [
            label
            for column, label in CLINICAL_FIELDS.items()
            # Ignore columns that are blank for nearly every sample of a cohort.
            if bucket.get(column, 0) >= max(1, records // 2)
        ]
        coverage[cancer] = {"records": records, "fields": fields}
    return coverage


def clinical_sample_labels(clinical_csv: Path) -> Dict[str, str]:
    """Map each sample barcode to the cancer type recorded for it."""
    if not clinical_csv.exists():
        return {}
    with clinical_csv.open("r", newline="", encoding="utf-8-sig") as handle:
        return {
            (row.get("sample") or "").strip(): (row.get("label") or "").strip()
            for row in csv.DictReader(handle)
            if (row.get("sample") or "").strip() and (row.get("label") or "").strip()
        }


def resolve_label_codes(
    sample_ids: List[str], labels: List[str], sample_to_cancer: Dict[str, str]
) -> Dict[str, str]:
    """Recover what each numeric class stands for by joining samples on their barcode.

    Returns an empty mapping unless every class resolves to exactly one cancer
    type, so a partial or contradictory join never renames a class.
    """
    if not sample_ids or len(sample_ids) != len(labels) or not sample_to_cancer:
        return {}
    candidates: Dict[str, set] = {}
    for sample, label in zip(sample_ids, labels):
        cancer = sample_to_cancer.get(sample)
        if not cancer:
            return {}
        candidates.setdefault(label.strip(), set()).add(cancer)
    if any(len(values) != 1 for values in candidates.values()):
        return {}
    resolved = {label: next(iter(values)) for label, values in candidates.items()}
    if len(set(resolved.values())) != len(resolved):
        return {}
    return resolved


def label_summary(dataset_id: str, task: str) -> Optional[str]:
    """The label semantics documented under "Benchmark Tasks" in the README."""
    if task == "classification":
        return "Cancer type" if dataset_id == "Pan-cancer" else "Molecular subtype"
    if task == "clustering":
        return None
    return "Missing masks 30 / 50 / 70%"
