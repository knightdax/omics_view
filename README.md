# MLOmics Local Workbench

MLOmics Local Workbench provides a local interface for the
[Cancer-Multi-Omics-Benchmark](https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark)
project. It supports dataset management, feature retrieval, classification,
clustering, missing-value imputation, downstream analysis, reference
resources, published leaderboards, and job logs.

## Portal structure

- **Studies** — Browse the 20 published cohorts by cancer type and task. Review
  omics availability, feature scales, labels, and clinical resources.
- **Benchmark** — Browse methods, metrics, and published results for
  classification, clustering, and imputation, then configure reproducible
  benchmark runs.
- **Download** — Filter published CSV files by cancer, task, study, scale, and
  omics type. Initial downloads are cached locally.
- **Agent** — Run study, ingest, query, benchmark, analysis, and job workflows
  through Helix, the portal agent, and its MCP tools.

Explore, Analysis, and Resources operate on a selected study. Data and Runs
provide dataset management and job monitoring.

### Routes

Each view has a stable URL that supports sharing, refresh, and browser history:

| Path | View |
| --- | --- |
| `/studies` | Cohort catalog |
| `/studies/{study}` | Study overview: labels, clinical summary, and matrices |
| `/studies/{study}/explore` · `/results` | Feature query and results |
| `/benchmark/{task}` · `/benchmark/{task}/{study}` | Methods, metrics, and published results by task |
| `/download` | Dataset downloads |
| `/agent` | Language-model agent with portal tools |
| `/analysis` · `/resources` · `/data` · `/runs` | Analysis, resources, data management, and job logs |

## Architecture

- Frontend: Next.js / React at `http://127.0.0.1:3000`
- Backend: FastAPI at `http://127.0.0.1:8000`
- Database: SQLite at `data/mlomics.sqlite3`
- Source data: downloaded from `AIBIC/MLOmics` to `data/raw/Main_Dataset`
- Official benchmark code: installed at `runtime/Cancer-Multi-Omics-Benchmark`

CSV files are read during initial ingestion and official model training.
Interactive feature queries use compressed values indexed by
`(matrix_id, feature)` in SQLite.

## Getting started

For a first-time local deployment:

```bash
./scripts/deploy-local.sh
```

This command installs frontend dependencies, creates a Python virtual
environment, installs or updates the official benchmark repository, and starts
the local services. For offline use or access to previously indexed data:

```bash
./scripts/deploy-local.sh --skip-benchmark
```

To configure the services manually:

```bash
npm install
./scripts/setup-python.sh
./scripts/start-local.sh
```

Or use Docker:

```bash
docker compose up --build
```

For a single-host Linux deployment with persistent Docker volumes:

```bash
sudo ./scripts/install-server-dependencies.sh
MLOMICS_PUBLIC_URL=http://your-server ./scripts/deploy-server.sh
```

The dependency script supports Debian/Ubuntu and RHEL-compatible hosts. It
installs Docker Engine, Compose v2, Git, and curl when needed, and provisions
swap on small hosts. Python, R, Node.js, machine-learning, and agent runtime
dependencies remain pinned inside the production images. Re-deployment keeps
the `mlomics_data` and `mlomics_runtime` volumes.

Production deployments access the backend through same-origin `/api`. If the
frontend is hosted on a separate domain, set `MLOMICS_CORS_ORIGINS` to that
origin in the backend environment.

Open:

- Workbench: <http://127.0.0.1:3000>
- API documentation: <http://127.0.0.1:8000/docs>

## Official benchmark repository

Initialize it from Data Management or run:

```bash
./scripts/bootstrap-benchmark.sh
```

Published baseline results are parsed directly from the repository README and
are not duplicated in this project. When the repository is unavailable, the
Benchmark view provides an initialization action.

Each method links to its implementation in the official repository. Backend
tests validate these paths to detect stale links after upstream changes.

## Published file sizes

The Download view reports file sizes before ingestion. It reads the published
file manifest once and caches byte counts in `runtime/published-sizes.json`.
Manifest failures do not block the catalog.

## Data ingestion

Use Data Management to ingest a selection or all available scales and omics
types for a study. Command-line equivalent:

```bash
python3 scripts/import-data.py \
  --dataset GS-BRCA \
  --version Top \
  --omics mRNA miRNA CNV Methy
```

The catalog covers 20 published datasets, four omics types, and the Original,
Top, and Aligned scales available for each dataset.

## Model and analysis dependencies

Runtime adapters cover every method in the official repository. Before
submission, readiness checks validate source matrices and Python, R, CUDA, or
system dependencies. Invalid jobs are blocked with actionable diagnostics.
Core ingestion and retrieval do not require NumPy or pandas.

`backend/requirements.txt` defines the base local environment. The production
container also installs the CPU builds of TensorFlow, PyTorch, PyTorch
Geometric, and Hydra from `backend/requirements-ml.txt`, together with Rscript
and the declared CRAN, Bioconductor, and DeepCC packages.

All 15 downstream tools run through one Python engine with structured study,
scale, omics, gene, group contrast, cluster count, and P-value parameters.
Outputs include machine-readable summaries, tables, and plots. Network-backed
enrichment failures are reported as warnings without discarding valid local
differential-expression or survival results.

Classical classification and imputation use resource-bounded adapters.
Deep-method embeddings and fixed-path upstream outputs are normalized into the
same metric and artifact format. R benchmark methods remain the official
implementations and are checked for their individual R packages before launch.

See [docs/coverage-audit.md](docs/coverage-audit.md) for the implementation
coverage matrix.

## Helix agent

Helix is the portal agent. Open `/agent` and set an Anthropic-compatible base
URL, API key, and model. The key is stored only in the browser.

Helix owns planning, context management, tool calls, and response generation. A
local stdio MCP server exposes the portal's study, download, ingestion,
feature-query, benchmark, analysis, knowledge, leaderboard, and job tools.
Shell and file-editing tools are disabled for portal sessions; only
`mcp__mlomics__*` tools are allowed. Helix therefore cannot run arbitrary
commands. Where a real action is needed it goes through a scoped tool:
`install_dependencies` installs missing Python packages, but only those this
project already declares. Additional scoped tools install declared R packages
or the allow-listed `r`, `libomp`, and `libpng` Homebrew formulas. Helix can read bounded
job logs and text artifacts, summarize analysis results, and cancel active
subprocess jobs; it cannot read arbitrary local files.

Helix is presented to users by name only. The runtime never reports the
underlying model or vendor, and any such reference in CLI diagnostics or model
output is rewritten before it reaches the browser.

### Runtime prerequisite

Helix delegates execution to a local agent CLI, which must be on `PATH`. It is
resolved as `claude` unless `MLOMICS_AGENT_CLI` overrides the binary name:

```bash
claude --version   # 2.1 or later
```

The backend container installs this runtime. A host installation is needed only
when the backend itself runs directly on the host.

## Verification

```bash
npm test
npm run lint
```
