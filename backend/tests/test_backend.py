from __future__ import annotations

import tempfile
import unittest
import importlib.util
import time
from pathlib import Path

from backend.app import database, runners, storage
from backend.app.catalog import ANALYSIS_TOOLS, DATASETS, METHODS, METRICS
from backend.app.classification_worker import evaluate_predictions


class CatalogTest(unittest.TestCase):
    def test_complete_repository_inventory(self) -> None:
        self.assertEqual(len(DATASETS), 20)
        self.assertEqual(sum(len(methods) for methods in METHODS.values()), 23)
        self.assertEqual(len(ANALYSIS_TOOLS), 15)
        self.assertEqual(METRICS["classification"], ["PREC", "RE", "F1", "NMI", "ARI"])
        self.assertIn("Pan-cancer", {item["id"] for item in DATASETS})
        self.assertIn("Imp-BRCA", {item["id"] for item in DATASETS})
        self.assertTrue(all(item.get("task") and item.get("engine") for item in ANALYSIS_TOOLS))
        self.assertEqual(
            sum(len(methods) for methods in runners.METHOD_REQUIREMENTS.values()),
            23,
        )

    def test_r_analysis_adapter_replaces_structured_inputs(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "analysis.R"
            source.write_text(
                "cancer_type <- 'GBM'\n"
                "genes_of_interest <- c('OLD1', 'OLD2')\n"
                "path <- 'Classification_datasets/GS-%s/Top/%s_mRNA_top.csv'\n",
                encoding="utf-8",
            )
            wrapper = runners._prepare_r_analysis(
                source,
                root,
                {
                    "dataset": "GS-BRCA",
                    "version": "Aligned",
                    "modality": "miRNA",
                    "genes": ["TP53", "PIK3CA"],
                },
            )
            patched = (root / "official_analysis_patched.R").read_text(encoding="utf-8")
            self.assertIn('cancer_type <- "BRCA"', patched)
            self.assertIn('genes_of_interest <- c("TP53", "PIK3CA")', patched)
            self.assertIn("/Aligned/", patched)
            self.assertIn("_miRNA_aligned.csv", patched)
            self.assertTrue(wrapper.exists())

    def test_heatmap_adapter_honors_genes_and_p_value(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "Heatmap.R"
            source.write_text(
                "library(pheatmap)\n"
                "cancer_type <- 'GBM'\n"
                "# Add a column for Sample names\n"
                "labels$Sample <- colnames(expression_data)\n"
                "# Gather data into long format\n"
                "expression_long <- expression_data\n"
                "# Filter DEGAll for genes with pValue < 0.05\n"
                "selected_genes <- DEGAll %>% filter(pValue < 0.05)\n",
                encoding="utf-8",
            )
            runners._prepare_r_analysis(
                source,
                root,
                {
                    "dataset": "GS-BRCA",
                    "version": "Top",
                    "modality": "mRNA",
                    "genes": ["TP53", "PIK3CA"],
                    "p_value_cutoff": 0.01,
                },
            )
            patched = (root / "official_analysis_patched.R").read_text(encoding="utf-8")
            self.assertIn('requested_genes <- c("TP53", "PIK3CA")', patched)
            self.assertIn("analysis_p_value_cutoff <- 0.01", patched)
            self.assertIn("expression_data[selected_gene_names, , drop = FALSE]", patched)
            self.assertIn("annotation_col = annotation_col", patched)
            self.assertIn("selected_gene_statistics.csv", patched)
            self.assertNotIn("selected_genes <- DEGAll %>% filter(pValue < 0.05)", patched)

    def test_classical_classifier_uses_stable_platform_adapter(self) -> None:
        command = runners.build_benchmark_command({
            "task": "classification",
            "dataset": "GS-BRCA",
            "version": "Top",
            "method": "XGBoost",
        })
        self.assertEqual(Path(command[1]).name, "classification_worker.py")
        self.assertNotIn("XGBoost_ SVM_RF_LR", " ".join(command))
        self.assertIn("--benchmark-root", command)

    @unittest.skipUnless(importlib.util.find_spec("sklearn"), "optional ML stack is not installed")
    def test_classification_metrics_match_paper_protocol(self) -> None:
        metrics = evaluate_predictions([0, 0, 1, 1], [0, 1, 1, 1])
        self.assertEqual(set(metrics), {"ACC", "PREC", "RE", "F1", "NMI", "ARI"})
        self.assertAlmostEqual(metrics["RE"], 0.75)

    def test_metric_collector_skips_prediction_csv(self) -> None:
        previous_database = database.DATABASE_PATH
        try:
            with tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                database.DATABASE_PATH = root / "mlomics.sqlite3"
                database.initialize_database()
                job = database.create_job("benchmark", {
                    "task": "classification",
                    "dataset": "GS-BRCA",
                    "method": "XGBoost",
                })
                output = root / "results"
                output.mkdir()
                (output / "results.csv").write_text(
                    "method,ACC,PREC,RE,F1,NMI,ARI\nXGBoost,0.9,0.8,0.7,0.75,0.6,0.5\n",
                    encoding="utf-8",
                )
                time.sleep(0.01)
                (output / "predictions.csv").write_text(
                    "sample,truth,prediction\nS1,0,0\n", encoding="utf-8"
                )
                metrics = runners._collect_metrics(
                    job["id"],
                    job["params"],
                    output,
                    0,
                )
                self.assertEqual(metrics["PREC"], 0.8)
                self.assertEqual(metrics["F1"], 0.75)
                self.assertEqual(len(database.list_benchmark_results()), 6)
        finally:
            database.DATABASE_PATH = previous_database


class StorageTest(unittest.TestCase):
    def test_download_catalog_covers_every_study_scale_and_omics(self) -> None:
        previous_database = database.DATABASE_PATH
        previous_raw_root = storage.RAW_DATA_ROOT
        try:
            with tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                database.DATABASE_PATH = root / "mlomics.sqlite3"
                storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
                database.initialize_database()
                files = storage.list_download_files()
                expected = sum(len(item["versions"]) * len(item["omics"]) for item in DATASETS)
                self.assertEqual(len(files), expected)
                brca = next(item for item in files if item["id"] == "GS-BRCA|Top|mRNA")
                self.assertEqual(brca["cancer"], "BRCA")
                self.assertEqual(brca["samples"], 671)
                self.assertEqual(brca["download_url"], "/api/data/download?dataset=GS-BRCA&version=Top&modality=mRNA")
        finally:
            database.DATABASE_PATH = previous_database
            storage.RAW_DATA_ROOT = previous_raw_root

    def test_ingest_search_and_query_use_sqlite(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database.DATABASE_PATH = root / "mlomics.sqlite3"
            storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
            folder = storage.RAW_DATA_ROOT / "Classification_datasets/GS-BRCA/Top"
            folder.mkdir(parents=True)
            (folder / "BRCA_mRNA_top.csv").write_text(
                ",TCGA.A.01,TCGA.B.01\nGENE1,1.25,-2.5\nPIK3CA,0.5,NA\n",
                encoding="utf-8",
            )
            (folder / "BRCA_label_num.csv").write_text("Label\n0\n1\n", encoding="utf-8")

            database.initialize_database()
            imported = storage.ingest_matrix("GS-BRCA", "Top", "mRNA")
            self.assertEqual(imported["feature_count"], 2)
            self.assertEqual(imported["sample_count"], 2)
            self.assertEqual(storage.search_features("GS-BRCA", "Top", "mRNA", "PIK"), ["PIK3CA"])

            result = storage.query_features("GS-BRCA", "Top", ["mRNA"], ["GENE1", "PIK3CA"])
            self.assertEqual(result["matrices"][0]["rows"][0]["values"], [1.25, -2.5])
            self.assertEqual(result["matrices"][0]["rows"][1]["values"], [0.5, None])
            self.assertEqual(result["annotations"]["type"], "labels")

    def test_large_ingest_can_publish_progress_without_self_locking(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database.DATABASE_PATH = root / "mlomics.sqlite3"
            storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
            folder = storage.RAW_DATA_ROOT / "Classification_datasets/GS-BRCA/Top"
            folder.mkdir(parents=True)
            rows = [",TCGA.A.01,TCGA.B.01"]
            rows.extend(f"GENE{index},{index}.0,{index + 1}.0" for index in range(300))
            (folder / "BRCA_mRNA_top.csv").write_text("\n".join(rows) + "\n", encoding="utf-8")
            (folder / "BRCA_label_num.csv").write_text("Label\n0\n1\n", encoding="utf-8")

            database.initialize_database()
            job = database.create_job("ingest", {"dataset": "GS-BRCA"})

            def progress(value: float, message: str) -> None:
                database.update_job(job["id"], progress=value, message=message)

            imported = storage.ingest_matrix("GS-BRCA", "Top", "mRNA", progress)
            self.assertEqual(imported["feature_count"], 300)
            self.assertEqual(database.matrix_status()[0]["feature_count"], 300)
            self.assertGreater(database.get_job(job["id"])["progress"], 0.48)


if __name__ == "__main__":
    unittest.main()
