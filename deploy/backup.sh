#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
set -a && . ./.env && set +a

KEEP_DAYS="${KEEP_DAYS:-14}"
FILE="backups/perfumes-$(date +%Y%m%d-%H%M%S).dump"
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)

mkdir -p backups
"${COMPOSE[@]}" exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/backup.dump
"${COMPOSE[@]}" cp db:/tmp/backup.dump "$FILE"
"${COMPOSE[@]}" exec -T db rm -f /tmp/backup.dump
find backups -name 'perfumes-*.dump' -mtime "+$KEEP_DAYS" -delete

echo "Backup salvo em $FILE"
