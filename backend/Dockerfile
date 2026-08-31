FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /workspace
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential \
        cmake \
        gfortran \
        git \
        libcurl4-openssl-dev \
        libgomp1 \
        libpng-dev \
        libssl-dev \
        libxml2-dev \
        nodejs \
        npm \
        r-base \
        r-base-dev \
    && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt /tmp/requirements.txt
COPY backend/requirements-ml.txt /tmp/requirements-ml.txt
RUN pip install -r /tmp/requirements.txt
RUN pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2,<3" \
    && pip install -r /tmp/requirements-ml.txt
RUN npm install --global @anthropic-ai/claude-code
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        r-bioc-annotationdbi \
        r-bioc-org.hs.eg.db \
        r-cran-cowplot \
        r-cran-dplyr \
        r-cran-ggplot2 \
        r-cran-ggrepel \
        r-cran-gridextra \
        r-cran-pheatmap \
        r-cran-png \
        r-cran-survminer \
        r-cran-tidyr \
    && rm -rf /var/lib/apt/lists/*
COPY backend/install-r-packages.R /tmp/install-r-packages.R
RUN Rscript --vanilla /tmp/install-r-packages.R
COPY backend /workspace/backend

EXPOSE 8000
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
