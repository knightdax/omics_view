#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${MLOMICS_COMPOSE_FILE:-docker-compose.production.yml}"
PUBLIC_URL="${MLOMICS_PUBLIC_URL:-http://127.0.0.1}"

cd "$PROJECT_DIR"

for command in docker curl; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Missing deployment command: $command" >&2
    exit 1
  fi
done

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required." >&2
  exit 1
fi

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "Compose file not found: $COMPOSE_FILE" >&2
  exit 1
fi

echo "[1/4] Building production images..."
docker compose -f "$COMPOSE_FILE" build

echo "[2/4] Starting production services..."
docker compose -f "$COMPOSE_FILE" up -d --remove-orphans

echo "[3/4] Waiting for backend health..."
health_url="${PUBLIC_URL%/}/api/health"
healthy=false
for _ in $(seq 1 120); do
  if curl -fsS --max-time 10 "$health_url" >/tmp/mlomics-health.json; then
    healthy=true
    break
  fi
  sleep 2
done
if [[ "$healthy" != true ]]; then
  docker compose -f "$COMPOSE_FILE" ps
  docker compose -f "$COMPOSE_FILE" logs --tail=200
  echo "Deployment did not become healthy: $health_url" >&2
  exit 1
fi

echo "[4/4] Verifying frontend and preserving managed volumes..."
curl -fsS --max-time 15 "${PUBLIC_URL%/}/" >/dev/null
docker compose -f "$COMPOSE_FILE" ps
echo
echo "Health response:"
cat /tmp/mlomics-health.json
echo
echo "Deployment complete: ${PUBLIC_URL%/}/"
