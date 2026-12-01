#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Arquivo .env não encontrado. Copie deploy/.env.production.example para .env e preencha." >&2
  exit 1
fi

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)

git pull --ff-only
"${COMPOSE[@]}" up -d --build --remove-orphans
"${COMPOSE[@]}" ps

echo "Aguardando a API..."
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8080/api/health >/dev/null; then
    echo "Deploy concluído."
    exit 0
  fi
  sleep 3
done

echo "A API não respondeu. Veja: ${COMPOSE[*]} logs init backend" >&2
exit 1
