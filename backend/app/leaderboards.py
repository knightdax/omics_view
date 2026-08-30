"""Parsing for the published baseline tables in the official benchmark README.

Kept free of web-framework imports so the reshaping logic stays unit-testable
without the API stack installed.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional, Tuple

Table = Optional[Dict[str, object]]


def parse_table(lines: List[str], marker: str) -> Table:
    """Read the first markdown table that follows a section marker."""
    start = next((index for index, line in enumerate(lines) if marker in line), -1)
    if start < 0:
        return None
    table_start = next(
        (
            index
            for index in range(start, len(lines))
            if lines[index].startswith("| Method") or lines[index].startswith("| Data")
        ),
        -1,
    )
    if table_start < 0:
        return None
    table_lines: List[str] = []
    for line in lines[table_start:]:
        if not line.startswith("|"):
            break
        table_lines.append(line)
    if len(table_lines) < 3:
        return None
    cells = lambda line: [cell.strip() for cell in line.strip("|").split("|")]
    return {"columns": cells(table_lines[0]), "rows": [cells(line) for line in table_lines[2:]]}


def _to_float(value: str) -> Optional[float]:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _split_metric(column: str) -> Optional[Tuple[str, str]]:
    """Split a `<subject> <METRIC>` leaderboard column into its two parts."""
    subject, _, metric = column.rpartition(" ")
    if not subject or not metric:
        return None
    return subject, metric


def classification_series(table: Table) -> Optional[Dict[str, object]]:
    """Reshape the published classification table into study → metric → method values."""
    if not table:
        return None
    columns = list(table["columns"])  # type: ignore[index]
    studies: List[str] = []
    metrics: List[str] = []
    methods: List[str] = []
    values: Dict[str, Dict[str, Dict[str, float]]] = {}
    for row in table["rows"]:  # type: ignore[index]
        if not row or not row[0]:
            continue
        method = row[0]
        methods.append(method)
        for index, column in enumerate(columns[1:], start=1):
            parsed = _split_metric(column)
            if not parsed or index >= len(row):
                continue
            study, metric = parsed
            number = _to_float(row[index])
            if number is None:
                continue
            if study not in studies:
                studies.append(study)
            if metric not in metrics:
                metrics.append(metric)
            values.setdefault(study, {}).setdefault(metric, {})[method] = number
    if not values:
        return None
    return {"studies": studies, "metrics": metrics, "methods": methods, "values": values}


def imputation_series(table: Table) -> Optional[Dict[str, object]]:
    """Reshape the published imputation table into study → rate → metric → method values."""
    if not table:
        return None
    columns = list(table["columns"])  # type: ignore[index]
    studies: List[str] = []
    rates: List[str] = []
    metrics: List[str] = []
    methods: List[str] = []
    values: Dict[str, Dict[str, Dict[str, Dict[str, float]]]] = {}
    for row in table["rows"]:  # type: ignore[index]
        if len(row) < 3 or not row[0]:
            continue
        study, rate = row[0], row[1]
        if study not in studies:
            studies.append(study)
        if rate not in rates:
            rates.append(rate)
        for index, column in enumerate(columns[2:], start=2):
            parsed = _split_metric(column)
            if not parsed or index >= len(row):
                continue
            method, metric = parsed
            number = _to_float(row[index])
            if number is None:
                continue
            if method not in methods:
                methods.append(method)
            if metric not in metrics:
                metrics.append(metric)
            values.setdefault(study, {}).setdefault(rate, {}).setdefault(metric, {})[method] = number
    if not values:
        return None
    return {"studies": studies, "rates": rates, "metrics": metrics, "methods": methods, "values": values}


def read_leaderboards(readme: Path) -> Dict[str, object]:
    """Return both the raw published tables and their chart-ready reshaping."""
    if not readme.exists():
        return {
            "classification": None,
            "imputation": None,
            "classification_series": None,
            "imputation_series": None,
            "message": "Initialize the official benchmark repository to view the published leaderboards",
        }
    lines = readme.read_text(encoding="utf-8").splitlines()
    classification = parse_table(lines, "Classification results")
    imputation = parse_table(lines, "Imputation results")
    return {
        "classification": classification,
        "imputation": imputation,
        "classification_series": classification_series(classification),
        "imputation_series": imputation_series(imputation),
        "source": "Cancer-Multi-Omics-Benchmark/README.md",
    }
