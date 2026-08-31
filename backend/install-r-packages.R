options(repos = c(CRAN = "https://cloud.r-project.org"))

cran_packages <- c(
  "argparse",
  "doParallel",
  "foreach",
  "keras3",
  "remotes",
  "SNFtool"
)
missing_cran <- cran_packages[
  !vapply(cran_packages, requireNamespace, logical(1), quietly = TRUE)
]
if (length(missing_cran)) {
  install.packages(missing_cran, Ncpus = max(1, parallel::detectCores() - 1))
}

if (!requireNamespace("BiocManager", quietly = TRUE)) {
  install.packages("BiocManager")
}
bioc_packages <- c("AnnotationDbi", "org.Hs.eg.db", "iClusterPlus", "mogsa")
missing_bioc <- bioc_packages[
  !vapply(bioc_packages, requireNamespace, logical(1), quietly = TRUE)
]
if (length(missing_bioc)) {
  BiocManager::install(missing_bioc, ask = FALSE, update = FALSE)
}

if (!requireNamespace("DeepCC", quietly = TRUE)) {
  remotes::install_git(
    "https://github.com/CityUHK-CompBio/DeepCC.git",
    upgrade = "never"
  )
}

required <- c(cran_packages, bioc_packages, "DeepCC")
missing <- required[!vapply(required, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing)) {
  stop("Missing required R packages after installation: ", paste(missing, collapse = ", "))
}
