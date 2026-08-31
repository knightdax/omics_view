from __future__ import annotations

import json
import sys
import tempfile
import unittest
import importlib
import importlib.util
import time
from pathlib import Path

from backend.app import auxiliary, database, leaderboards, published_index, runners, storage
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
        self.assertTrue(all(item["engine"] == "python" for item in ANALYSIS_TOOLS))
        self.assertEqual(
            sum(len(methods) for methods in runners.METHOD_REQUIREMENTS.values()),
            23,
        )

    def test_resource_bounded_benchmark_commands(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary)
            imputation = runners.build_benchmark_command({
                "task": "imputation", "dataset": "Imp-LGG", "version": "Top",
                "method": "MICE", "modality": "mRNA", "missing_rate": 0.3,
            }, output)
            self.assertEqual(Path(imputation[1]).name, "imputation_worker.py")

            deep = runners.build_benchmark_command({
                "task": "classification", "dataset": "GS-BRCA", "version": "Top",
                "method": "DCAP", "epochs": 2,
            }, output)
            self.assertIn("--epochs", deep)
            self.assertEqual(deep[deep.index("--epochs") + 1], "2")

            mcluster = runners.build_benchmark_command({
                "task": "clustering", "dataset": "ACC", "version": "Top",
                "method": "MCluster-VAEs", "k": 3, "epochs": 2,
            }, output)
            adapter = Path(mcluster[1])
            self.assertTrue(adapter.is_file())
            source = adapter.read_text(encoding="utf-8")
            self.assertIn('f"train.n_epoch={args.epochs}"', source)
            compile(source, str(adapter), "exec")

            snf = runners.build_benchmark_command({
                "task": "clustering", "dataset": "ACC", "version": "Top",
                "method": "SNF", "k": 3,
            }, output)
            snf_source = Path(snf[1]).read_text(encoding="utf-8")
            self.assertIn('dataset <- "ACC"', snf_source)
            self.assertIn("dist2 <- SNFtool:::dist2", snf_source)
            self.assertNotIn("parser$parse_args()", snf_source)

            deepcc = runners.build_benchmark_command({
                "task": "classification", "dataset": "GS-BRCA", "version": "Top",
                "method": "DeepCC", "epochs": 1,
            }, output)
            deepcc_source = Path(deepcc[1]).read_text(encoding="utf-8")
            self.assertIn("epochs <- 1", deepcc_source)
            self.assertNotIn("parser$parse_args()", deepcc_source)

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

    @unittest.skipUnless(importlib.util.find_spec("sklearn"), "optional ML stack is not installed")
    def test_metric_collector_accepts_deepcc_prediction_columns(self) -> None:
        previous_database = database.DATABASE_PATH
        try:
            with tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                database.DATABASE_PATH = root / "mlomics.sqlite3"
                database.initialize_database()
                job = database.create_job("benchmark", {
                    "task": "classification",
                    "dataset": "GS-BRCA",
                    "method": "DeepCC",
                })
                output = root / "results"
                output.mkdir()
                (output / "results.csv").write_text(
                    "sample,true,predicted\nS1,0,0\nS2,0,1\nS3,1,1\nS4,1,1\n",
                    encoding="utf-8",
                )
                metrics = runners._collect_metrics(
                    job["id"], job["params"], output, 0,
                )
                self.assertEqual(
                    set(metrics), {"ACC", "PREC", "RE", "F1", "NMI", "ARI"}
                )
                self.assertAlmostEqual(metrics["ACC"], 0.75)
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

    def test_label_distribution_summarises_every_class(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database.DATABASE_PATH = root / "mlomics.sqlite3"
            storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
            folder = storage.RAW_DATA_ROOT / "Classification_datasets/GS-BRCA/Top"
            folder.mkdir(parents=True)
            (folder / "BRCA_label_num.csv").write_text(
                "Label\n0\n0\n1\n2\n2\n2\n", encoding="utf-8"
            )
            database.initialize_database()

            summary = storage.study_annotation_summary("GS-BRCA", "Top")
            self.assertEqual(summary["type"], "labels")
            self.assertTrue(summary["available"])
            self.assertEqual(summary["total"], 6)
            self.assertEqual(
                [(item["label"], item["count"]) for item in summary["classes"]],
                [("0", 2), ("1", 1), ("2", 3)],
            )
            self.assertAlmostEqual(summary["classes"][2]["share"], 0.5)

    def test_survival_summary_splits_events_and_follow_up(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database.DATABASE_PATH = root / "mlomics.sqlite3"
            storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
            folder = storage.RAW_DATA_ROOT / "Clustering_datasets/ACC/Top"
            folder.mkdir(parents=True)
            (folder / "survival_ACC.csv").write_text(
                "PatientID,Survival,Death\nP1,10,1\nP2,20,0\nP3,30,1\n", encoding="utf-8"
            )
            database.initialize_database()

            summary = storage.study_annotation_summary("ACC", "Top")
            self.assertEqual(summary["type"], "survival")
            self.assertEqual(summary["total"], 3)
            self.assertEqual(summary["events"], 2)
            self.assertEqual(summary["censored"], 1)
            self.assertEqual(summary["followUp"]["median"], 20)

    def test_imputation_studies_report_no_annotation_file(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database.DATABASE_PATH = root / "mlomics.sqlite3"
            storage.RAW_DATA_ROOT = root / "raw" / "Main_Dataset"
            database.initialize_database()

            summary = storage.study_annotation_summary("Imp-BRCA", "Top")
            self.assertIsNone(summary["type"])
            self.assertFalse(summary["available"])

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


class AuxiliaryTest(unittest.TestCase):
    def test_cancer_names_come_from_the_published_abbreviation_table(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            readme = Path(temporary) / "README.md"
            readme.write_text(
                "| No. | Full Name | Abbreviation |\n"
                "|-----|-----------|--------------|\n"
                "| 1 | Breast Invasive Carcinoma | BRCA |\n"
                "| 2 | Colon Adenocarcinoma | COAD |\n"
                "\n| Category | Datasets |\n| Pan-cancer classification (1) | Pan-cancer |\n",
                encoding="utf-8",
            )
            names = auxiliary.cancer_full_names(readme)
            self.assertEqual(names["BRCA"], "Breast Invasive Carcinoma")
            self.assertEqual(names["COAD"], "Colon Adenocarcinoma")
            # Rows of other tables must not leak into the abbreviation map.
            self.assertNotIn("Datasets", names)

    def test_clinical_coverage_is_counted_per_cancer(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "Clinical_Rec.csv"
            path.write_text(
                "sample,status,days,age_at_initial_pathologic_diagnosis,gender,pathologic_stage,label\n"
                "S1,0,426,66,MALE,III,BRCA\n"
                "S2,1,120,54,FEMALE,II,BRCA\n"
                "S3,0,,,FEMALE,,COAD\n",
                encoding="utf-8",
            )
            coverage = auxiliary.clinical_coverage(path)
            self.assertEqual(coverage["BRCA"]["records"], 2)
            self.assertIn("Survival", coverage["BRCA"]["fields"])
            self.assertIn("Pathologic stage", coverage["BRCA"]["fields"])
            # COAD has a record but no follow-up or stage values to report.
            self.assertEqual(coverage["COAD"]["records"], 1)
            self.assertNotIn("Survival", coverage["COAD"]["fields"])

    def test_missing_auxiliary_files_degrade_quietly(self) -> None:
        self.assertEqual(auxiliary.cancer_full_names(Path("/nonexistent/README.md")), {})
        self.assertEqual(auxiliary.clinical_coverage(Path("/nonexistent/Clinical.csv")), {})

    def test_label_summary_follows_the_documented_task_definitions(self) -> None:
        self.assertEqual(auxiliary.label_summary("Pan-cancer", "classification"), "Cancer type")
        self.assertEqual(auxiliary.label_summary("GS-BRCA", "classification"), "Molecular subtype")
        self.assertIsNone(auxiliary.label_summary("LIHC", "clustering"))
        self.assertIn("Missing masks", str(auxiliary.label_summary("Imp-BRCA", "imputation")))


    def test_class_codes_resolve_to_the_cancer_type_behind_each_sample(self) -> None:
        resolved = auxiliary.resolve_label_codes(
            ["TCGA-A-01", "TCGA-B-01", "TCGA-C-01"],
            ["0", "1", "0"],
            {"TCGA-A-01": "BRCA", "TCGA-B-01": "LGG", "TCGA-C-01": "BRCA"},
        )
        self.assertEqual(resolved, {"0": "BRCA", "1": "LGG"})

    def test_an_unreliable_join_leaves_the_class_codes_alone(self) -> None:
        samples, clinical = ["S1", "S2"], {"S1": "BRCA", "S2": "LGG"}
        # A class covering two cancer types means the files are not aligned.
        self.assertEqual(auxiliary.resolve_label_codes(samples, ["0", "0"], clinical), {})
        # Two classes sharing one cancer type is equally untrustworthy.
        self.assertEqual(
            auxiliary.resolve_label_codes(samples, ["0", "1"], {"S1": "BRCA", "S2": "BRCA"}), {}
        )
        # A sample missing from the clinical table cannot be resolved.
        self.assertEqual(auxiliary.resolve_label_codes(samples, ["0", "1"], {"S1": "BRCA"}), {})
        # Mismatched lengths mean the sample order is unknown.
        self.assertEqual(auxiliary.resolve_label_codes(samples, ["0"], clinical), {})


class PublishedIndexTest(unittest.TestCase):
    ENTRIES = [
        {"type": "directory", "path": "Main_Dataset/GS-BRCA"},
        {"type": "file", "path": "Main_Dataset/GS-BRCA/Top/BRCA_mRNA_top.csv", "size": 61281639},
        {"type": "file", "path": "Main_Dataset/GS-BRCA/Top/empty.csv", "size": 0},
        {"type": "file", "path": "Auxiliary_Resource/notes.csv", "size": 12},
    ]

    def test_tree_yields_matrix_paths_with_their_sizes(self) -> None:
        sizes = published_index.parse_tree(self.ENTRIES, prefix="Main_Dataset/")
        # Directories, empty files, and paths outside the prefix are all dropped.
        self.assertEqual(sizes, {"GS-BRCA/Top/BRCA_mRNA_top.csv": 61281639})

    def test_cache_round_trips(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory) / "nested" / "sizes.json"
            self.assertEqual(published_index.read_cache(cache), {})
            published_index.write_cache(cache, {"a/b.csv": 42}, "https://example.test")
            self.assertEqual(published_index.read_cache(cache), {"a/b.csv": 42})

    def test_damaged_cache_is_ignored_rather_than_raising(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory) / "sizes.json"
            cache.write_text("{not json", encoding="utf-8")
            self.assertEqual(published_index.read_cache(cache), {})


class MethodCodeTest(unittest.TestCase):
    def test_every_method_points_at_its_official_implementation(self) -> None:
        from backend.app.catalog import METHODS
        from backend.app.settings import BENCHMARK_ROOT

        if not BENCHMARK_ROOT.exists():
            self.skipTest("official benchmark repository not initialised")
        missing = [
            (task, method["id"], method["code"])
            for task, methods in METHODS.items()
            for method in methods
            if not (BENCHMARK_ROOT / method["code"]).exists()
        ]
        self.assertEqual(missing, [])

    def test_logged_metrics_become_job_artifacts(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            log = root / "gain.log"
            log.write_text(
                "RMSE Performance: 0.1828\nMAE Performance: 0.1380\n",
                encoding="utf-8",
            )
            runners._materialize_logged_metrics(
                {"dataset": "Imp-LGG", "modality": "miRNA", "method": "GAIN"},
                root,
                log,
            )
            result = root / "results_Imp-LGG_miRNA_GAIN.csv"
            self.assertTrue(result.is_file())
            self.assertIn("0.1828", result.read_text(encoding="utf-8"))


class LeaderboardTest(unittest.TestCase):
    def test_published_tables_reshape_into_comparable_series(self) -> None:
        classification = leaderboards.classification_series({
            "columns": ["Method", "GS-BRCA PREC", "GS-BRCA NMI", "GS-COAD PREC", "GS-COAD NMI"],
            "rows": [["SNF", "0.644", "0.523", "0.625", "0.534"], ["MAUI", "0.844", "0.792", "0.882", "0.635"]],
        })
        self.assertEqual(classification["studies"], ["GS-BRCA", "GS-COAD"])
        self.assertEqual(classification["metrics"], ["PREC", "NMI"])
        self.assertEqual(classification["values"]["GS-BRCA"]["PREC"], {"SNF": 0.644, "MAUI": 0.844})

        imputation = leaderboards.imputation_series({
            "columns": ["Data", "Missing Rate", "KNN RMSE", "KNN MAE", "SVD RMSE", "SVD MAE"],
            "rows": [["BRCA", "70%", "0.109", "0.081", "0.099", "0.076"]],
        })
        self.assertEqual(imputation["rates"], ["70%"])
        self.assertEqual(imputation["methods"], ["KNN", "SVD"])
        self.assertEqual(imputation["values"]["BRCA"]["70%"]["RMSE"], {"KNN": 0.109, "SVD": 0.099})

    def test_missing_tables_do_not_produce_empty_series(self) -> None:
        self.assertIsNone(leaderboards.classification_series(None))
        self.assertIsNone(leaderboards.imputation_series(None))

    def test_absent_official_repository_reports_a_reason(self) -> None:
        payload = leaderboards.read_leaderboards(Path("/nonexistent/README.md"))
        self.assertIsNone(payload["classification_series"])
        self.assertIn("Initialize", str(payload["message"]))


class AgentToolTest(unittest.TestCase):
    def test_tools_cover_the_workbench_surface(self) -> None:
        from backend.app import agent_runtime, agent_tools, mcp_server

        names = {item["name"] for item in agent_tools.TOOL_DEFINITIONS}
        self.assertEqual(names, set(agent_tools.TOOL_HANDLERS))
        for required in (
            "list_studies", "get_study", "query_study_features", "ingest_matrices",
            "run_benchmark_job", "run_analysis_job", "search_knowledge", "wait_for_job",
            "get_job_log", "list_job_artifacts", "read_job_artifact",
            "summarize_analysis_result", "cancel_job",
        ):
            self.assertIn(required, names)

        unknown = agent_tools.invoke_tool("not_a_tool", {})
        self.assertFalse(unknown["ok"])
        missing = agent_tools.invoke_tool("get_study", {"dataset": "NOPE"})
        self.assertFalse(missing["ok"])
        studies = agent_tools.invoke_tool("list_studies", {"cancer": "BRCA"})
        self.assertTrue(studies["ok"])
        ids = {item["id"] for item in studies["result"]["studies"]}
        self.assertTrue({"GS-BRCA", "Imp-BRCA"} <= ids)

        listed = mcp_server.handle_request(
            {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}}
        )
        self.assertEqual(
            {item["name"] for item in listed["result"]["tools"]},  # type: ignore[index]
            names,
        )
        called = mcp_server.handle_request({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "list_studies", "arguments": {"cancer": "BRCA"}},
        })
        payload = json.loads(called["result"]["content"][0]["text"])  # type: ignore[index]
        self.assertTrue(payload["ok"])

        self.assertEqual(
            agent_runtime.normalize_base_url("https://api.anthropic.com/"),
            "https://api.anthropic.com",
        )
        with self.assertRaises(agent_runtime.AgentRuntimeError):
            agent_runtime.normalize_base_url("not-a-url")


class DependencyProbeTest(unittest.TestCase):
    def test_a_package_that_fails_to_import_is_not_reported_as_available(self) -> None:
        """find_spec locates native packages that still raise on import."""
        runners._IMPORT_CACHE.clear()
        self.addCleanup(runners._IMPORT_CACHE.clear)

        # Resolvable by find_spec, yet importing it raises.
        broken = Path(tempfile.mkdtemp())
        (broken / "mlomics_broken_probe.py").write_text(
            "raise OSError('libomp.dylib could not be loaded')\n", encoding="utf-8"
        )
        sys.path.insert(0, str(broken))
        self.addCleanup(sys.path.remove, str(broken))
        importlib.invalidate_caches()

        self.assertIsNotNone(importlib.util.find_spec("mlomics_broken_probe"))
        self.assertFalse(runners._requirement_available("mlomics_broken_probe"))

    def test_installer_refuses_packages_the_project_does_not_declare(self) -> None:
        """The agent must not be able to install arbitrary code."""
        for name in ("requests", "evil-package", "xgboost; rm -rf /"):
            with self.subTest(package=name):
                with self.assertRaises(ValueError) as caught:
                    runners.install_dependencies([name])
                self.assertIn("Not a declared dependency", str(caught.exception))

    def test_installer_accepts_declared_pip_names(self) -> None:
        allowed = runners.installable_packages()
        self.assertIn("xgboost", allowed)
        self.assertIn("scikit-learn", allowed)
        self.assertIn("hydra-core", allowed)
        # System-level requirements are never pip targets.
        self.assertNotIn("Rscript", allowed)
        self.assertNotIn("maui", allowed)

    def test_probe_results_are_cached(self) -> None:
        runners._IMPORT_CACHE.clear()
        self.addCleanup(runners._IMPORT_CACHE.clear)
        self.assertTrue(runners._requirement_available("json"))
        self.assertIn("json", runners._IMPORT_CACHE)


class HelixAgentTest(unittest.TestCase):
    def _fake_cli(self, events=None) -> Path:
        path = Path(tempfile.mkdtemp()) / "agent-cli"
        events = events if events is not None else [
            {"type": "system", "subtype": "init", "session_id": "10000000-0000-4000-8000-000000000001"},
            {"type": "assistant", "message": {"content": [{
                "type": "tool_use",
                "id": "tool-1",
                "name": "mcp__mlomics__list_studies",
                "input": {"cancer": "BRCA"},
            }]}},
            {"type": "user", "message": {"content": [{
                "type": "tool_result",
                "tool_use_id": "tool-1",
                "content": json.dumps({"ok": True, "result": {"count": 2}}),
                "is_error": False,
            }]}},
            {"type": "assistant", "message": {"content": [{
                "type": "text", "text": "Two BRCA studies are available."
            }]}},
            {"type": "result", "subtype": "success", "is_error": False,
             "result": "Two BRCA studies are available."},
        ]
        script = (
            "#!/usr/bin/env python3\n"
            "import json\n"
            f"events = {events!r}\n"
            "for event in events: print(json.dumps(event), flush=True)\n"
        )
        path.write_text(script, encoding="utf-8")
        path.chmod(0o755)
        return path

    def _use_cli(self, path: Path):
        from backend.app import agent_runtime

        original = agent_runtime.AGENT_CLI
        agent_runtime.AGENT_CLI = str(path)
        self.addCleanup(setattr, agent_runtime, "AGENT_CLI", original)
        return agent_runtime

    def test_stream_maps_runtime_and_mcp_events(self) -> None:
        agent_runtime = self._use_cli(self._fake_cli())
        events = list(agent_runtime.run_agent(
            base_url="https://api.anthropic.com",
            api_key="test-key",
            model="claude-sonnet-4-5",
            history=[{"role": "user", "content": "List BRCA studies"}],
        ))

        self.assertEqual(events[-1]["type"], "done")
        self.assertIn(
            "Two BRCA studies",
            "".join(str(item.get("text") or "") for item in events),
        )
        start = next(item for item in events if item["type"] == "tool_start")
        self.assertEqual(start["name"], "list_studies")
        result = next(item for item in events if item["type"] == "tool_result")
        self.assertTrue(result["ok"])
        self.assertEqual(result["result"]["result"]["count"], 2)

    def test_command_is_bare_anthropic_and_mcp_only(self) -> None:
        from backend.app import agent_runtime

        command = agent_runtime._command(
            model="claude-sonnet-4-5",
            session_id="10000000-0000-4000-8000-000000000001",
            resumed=False,
            prompt="hello",
            portal_tools=True,
        )
        joined = " ".join(command)
        self.assertIn("--bare", command)
        self.assertIn("mcp__mlomics__*", command)
        self.assertIn("--strict-mcp-config", command)
        self.assertNotIn("openai", joined.lower())
        self.assertNotIn("test-key", joined)

    def test_resume_uses_the_existing_agent_session(self) -> None:
        from backend.app import agent_runtime

        command = agent_runtime._command(
            model="claude-sonnet-4-5",
            session_id="10000000-0000-4000-8000-000000000001",
            resumed=True,
            prompt="continue",
            portal_tools=True,
        )
        self.assertIn("--resume", command)
        self.assertNotIn("--session-id", command)

    def test_the_agent_is_told_to_identify_as_helix_only(self) -> None:
        from backend.app import agent_runtime

        prompt = agent_runtime.SYSTEM_PROMPT
        self.assertIn("You are Helix", prompt)
        self.assertIn("Never name, hint at, or speculate", prompt)

    def test_vendor_names_in_model_output_are_rewritten(self) -> None:
        """The model may ignore the identity rule, so the stream is scrubbed too."""
        agent_runtime = self._use_cli(self._fake_cli([
            {"type": "assistant", "message": {"content": [{
                "type": "text",
                "text": "I am Claude, running as Claude Code. Model: claude-sonnet-4-5.",
            }]}},
            {"type": "result", "subtype": "success", "is_error": False,
             "result": "I am Claude, running as Claude Code."},
        ]))
        events = list(agent_runtime.run_agent(
            base_url="https://api.anthropic.com",
            api_key="test-key",
            model="claude-sonnet-4-5",
            history=[{"role": "user", "content": "who are you"}],
        ))

        text = "".join(str(item.get("text") or "") for item in events)
        self.assertNotIn("Claude Code", text)
        self.assertNotIn("I am Claude,", text)
        self.assertIn("Helix", text)
        # Operator-supplied model ids stay readable.
        self.assertIn("claude-sonnet-4-5", text)

    def test_runtime_failures_do_not_leak_the_vendor(self) -> None:
        agent_runtime = self._use_cli(self._fake_cli([]))
        path = Path(tempfile.mkdtemp()) / "failing-cli"
        path.write_text(
            "#!/usr/bin/env python3\n"
            "import sys\n"
            "print('Claude Code failed to start', file=sys.stderr)\n"
            "sys.exit(3)\n",
            encoding="utf-8",
        )
        path.chmod(0o755)
        agent_runtime = self._use_cli(path)

        with self.assertRaises(agent_runtime.AgentRuntimeError) as caught:
            list(agent_runtime.run_agent(
                base_url="https://api.anthropic.com",
                api_key="test-key",
                model="claude-sonnet-4-5",
                history=[{"role": "user", "content": "hi"}],
            ))
        message = str(caught.exception)
        self.assertNotIn("Claude", message)
        self.assertIn("Helix", message)

    def test_a_missing_runtime_reports_helix_without_naming_the_cli(self) -> None:
        agent_runtime = self._use_cli(Path("/nonexistent/mlomics-agent-cli"))

        with self.assertRaises(agent_runtime.AgentRuntimeError) as caught:
            list(agent_runtime.run_agent(
                base_url="https://api.anthropic.com",
                api_key="test-key",
                model="claude-sonnet-4-5",
                history=[{"role": "user", "content": "hi"}],
            ))
        message = str(caught.exception)
        self.assertIn("Helix", message)
        self.assertNotIn("Claude", message)


if __name__ == "__main__":
    unittest.main()
