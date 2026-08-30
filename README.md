# MLOmics Local Workbench

本项目把 [Cancer-Multi-Omics-Benchmark](https://github.com/chenzRG/Cancer-Multi-Omics-Benchmark) 包装成一个只在本机运行的动态平台，覆盖真实数据管理、特征检索、分类、聚类、缺失值填补、生物学分析、知识库、论文排行榜和任务日志。

## 门户信息架构

顶栏围绕三个核心入口组织，但底层共享同一套 Study：

- **Studies**：面向生物用户，按癌种和任务浏览 20 个队列；查看组学 × 特征尺度、标签、临床资源并进入轻量探索。
- **Benchmark**：面向机器学习用户，按 Classification / Clustering / Imputation 浏览方法、指标和官方结果，并在同一 Study 上运行基准实验。
- **Download**：按 Cancer、Task、Study、Scale 和 Omics 筛选真实 CSV，加入下载 Cart 后从本地服务获取；首次下载会缓存源文件。

Studies 与 Benchmark 双向联动：从队列可直接带入基准实验，从方法与结果也可以返回对应 cohort。两侧各自保留选中的 Study，互相跳转时显式交接，不会串味。

Explore、Analysis、知识库属于 Study 上下文，从 Study 详情页进入；Data 与 Runs 作为工作台放在顶栏右侧。

### 页面地址

每个视图都有可分享、可刷新、可后退的真实 URL：

| 路径 | 页面 |
| --- | --- |
| `/studies` | 队列列表 |
| `/studies/{study}` | Study 概览（标签分布、临床摘要、可用矩阵） |
| `/studies/{study}/explore` · `/results` | 特征查询与结果 |
| `/benchmark/{task}` · `/benchmark/{task}/{study}` | 任务视角的方法、指标与官方结果 |
| `/download` | 数据下载 |
| `/analysis` · `/resources` · `/data` · `/runs` | 分析工具、知识库、数据管理、任务日志 |

## 架构

- 前端：Next.js / React，默认 `http://127.0.0.1:3000`
- 后端：FastAPI，默认 `http://127.0.0.1:8000`
- 数据库：SQLite，默认 `data/mlomics.sqlite3`
- 原始数据：首次从 `AIBIC/MLOmics` 下载到 `data/raw/Main_Dataset`
- 官方代码：安装到 `runtime/Cancer-Multi-Omics-Benchmark`

CSV 只在首次入库和官方模型训练时使用。网页查询读取 SQLite 中按 `(matrix_id, feature)` 建立索引的压缩数值记录。

## 启动

一键部署并启动（首次推荐）：

```bash
./scripts/deploy-local.sh
```

该命令会安装前端依赖、创建 Python 虚拟环境、下载或更新论文官方运行器，然后启动本地服务。若处于离线环境或只需查看已有数据，可使用：

```bash
./scripts/deploy-local.sh --skip-benchmark
```

主机已有 Node.js 22、Python 3.9+、FastAPI 与 Uvicorn 时：

```bash
npm install
./scripts/setup-python.sh
./scripts/start-local.sh
```

或使用 Docker：

```bash
docker compose up --build
```

部署到 Linux 服务器（前后端同机、SQLite 和原始数据使用 Docker 数据卷持久化）：

```bash
docker compose -f docker-compose.production.yml up -d --build
```

生产部署通过同源 `/api` 访问后端；如把前端单独部署到其他域名，请设置后端环境变量 `MLOMICS_CORS_ORIGINS` 为该前端域名。

打开：

- 工作台：<http://127.0.0.1:3000>
- API 文档：<http://127.0.0.1:8000/docs>

## 安装官方运行器

可以在“数据管理”页面点击初始化，也可以运行：

```bash
./scripts/bootstrap-benchmark.sh
```

论文发布的基线结果只从这个仓库的 `README.md` 读取，不在本项目里另存一份副本。仓库未初始化时，Benchmark 页会给出直接的初始化入口而不是空白区块。

Benchmark 页的每个方法都链到它在该仓库中的实现目录，`backend/tests` 会校验这些路径确实存在，避免仓库改版后留下死链。

## 下载页的文件大小

下载页对未入库的矩阵也显示真实体积：首次访问时读取一次数据集的文件清单，把每个文件的字节数缓存到 `runtime/published-sizes.json`。取不到时退回“按需解析”，不会阻塞页面。

## 数据入库

在“数据管理”操作，既可以入库当前选择，也可以补齐某个研究的全部版本和组学。命令行方式：

```bash
python3 scripts/import-data.py \
  --dataset GS-BRCA \
  --version Top \
  --omics mRNA miRNA CNV Methy
```

支持 20 个论文数据集、4 种组学和各数据集实际提供的 Original / Top / Aligned 版本。

## 模型与分析依赖

平台为原仓库全部方法建立了运行适配器。提交任务前会同时检查原始矩阵与 Python、R、CUDA 或系统依赖；条件不满足时页面会给出缺项并阻止无效任务。核心数据入库与检索不依赖 NumPy/Pandas。

本地基础环境由 `backend/requirements.txt` 提供。生产容器还会安装 `backend/requirements-ml.txt` 中的 CPU 版 TensorFlow、PyTorch、PyTorch Geometric 与 Hydra，并安装 Rscript；论文仓库内置的 MAUI 源码由运行器直接识别。

“生物分析”使用结构化的研究、版本、组学、基因和 P 值参数。R 工具会生成带参数的官方脚本副本并收集 PDF/图片产物，Python KEGG 工具会输出差异表达表、火山图和富集结果。“基准实验”会读取本地指标表，展示实际完成任务的结果，而不是演示数字。

完整覆盖清单见 [docs/coverage-audit.md](docs/coverage-audit.md)。

## 验证

```bash
npm test
npm run lint
```
