FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /workspace
RUN apt-get update \
    && apt-get install -y --no-install-recommends git r-base \
    && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt /tmp/requirements.txt
COPY backend/requirements-ml.txt /tmp/requirements-ml.txt
RUN pip install -r /tmp/requirements.txt \
    && pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2,<3" \
    && pip install -r /tmp/requirements-ml.txt
COPY backend /workspace/backend

EXPOSE 8000
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
