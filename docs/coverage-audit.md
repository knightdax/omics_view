# Cancer-Multi-Omics-Benchmark 功能覆盖审计

审计对象：`chenzRG/Cancer-Multi-Omics-Benchmark`，本地核对提交 `e88c5a4`。

## 数据覆盖

| 原仓库能力 | 数据集 | 本地平台实现 |
|---|---:|---|
| 泛癌分类 | Pan-cancer | 数据管理可批量下载并入库；数据库检索；分类运行器 |
| 金标准亚型分类 | GS-BRCA、GS-COAD、GS-GBM、GS-LGG、GS-OV | Top / Aligned / Original 入库、标签、模型运行 |
| 无监督聚类 | ACC、KIRC、KIRP、LIHC、LUAD、LUSC、PRAD、THCA、THYM | 四组学入库、生存表、聚类运行与任务日志 |
| 缺失值填补 | Imp-BRCA、Imp-COAD、Imp-GBM、Imp-LGG、Imp-OV | 四组学入库、30/50/70% 缺失率、填补运行器 |
| 数据模态 | mRNA、miRNA、CNV、Methy | 全部支持 |
| 特征尺度 | Original、Top、Aligned | 按数据集实际可用版本支持 |

## 方法与指标覆盖

| 任务 | 原仓库方法 | 平台适配 |
|---|---|---|
| 分类 | XGBoost、SVM、RF、LR、DeepCC、DCAP、MAUI、XOmiVAE、CustOmics | 经典方法通过稳定适配器调用官方数据加载器，深度方法映射到官方脚本 |
| 聚类 | SNF、NEMO、CIMLR、iClusterBayes、moCluster、SubtypeGAN、MCluster-VAEs | 全部映射到官方 `scripts/Clustering` 运行脚本 |
| 填补 | Mean、KNN、MICE、SVD、Spectral、GAIN、GRAPE | 全部映射到官方 `scripts/Imputation` 运行脚本 |
| 分类指标 | PREC、RE、F1、NMI、ARI | 结果中心统一展示；经典方法额外保留 ACC 与逐样本预测 |
| 聚类指标 | SIL、LPS | 结果中心统一展示 |
| 填补指标 | MAE、RMSE | 结果中心统一展示 |

## 下游分析覆盖

平台分析中心登记并调用原仓库的 Heatmap、Heatmap_2、Consensus Clustering、Cluster Tracking、Expression Box Plot、Expression Dot Plot、Volcano Plot、Gene Kaplan–Meier、Cox Regression、Pan-cancer Single Gene、GO、GO_2、GSEA、Pathway 和 Python KEGG 分析工具。页面使用结构化参数；R 工具通过本地适配副本注入研究、版本、组学和基因并收集 PDF，Python KEGG 工具输出差异表达、火山图与富集产物。

STRING、KEGG 映射与 `Clinical_Rec.csv` 作为知识库/临床资源，由系统页初始化官方仓库后读取。每次分析保留参数、运行状态和日志。

## 与旧版本的差异

- 旧版本只有 14 个主队列的数据浏览，没有 Pan-cancer、5 个填补数据集和模型运行器。
- 旧版本查询时远程扫描 CSV；现在 CSV 只在首次入库时下载，检索读取带复合索引的 SQLite 特征 BLOB。
- 旧版本把产品约束写在首页；现在首页按正常工作台逻辑展示数据状态、任务入口和最近运行。
- 旧版本托管在 GPT Sites；当前交付只提供本地服务与 Docker Compose，不继续托管发布。

## 运行环境边界

平台已经覆盖全部入口，但深度模型和 R 方法仍遵循原仓库依赖：运行对应方法前必须安装其 Python/R/CUDA 包。数据管理会显示 Python、Rscript、Docker、官方仓库、模型依赖和已入库数据状态；基准与分析页面会在提交前检查缺少的依赖及矩阵，阻止无效任务，不会伪造结果。
