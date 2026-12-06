#!/usr/bin/env bash
# Roda o worker do ZapDesk em loop (reinicia se cair). Usado pelo startup-ted.sh e pelo setup.
ZAPDESK_DIR="${ZAPDESK_DIR:-/home/container/projetos/zapdesk}"
ZAPDESK_DATA="${ZAPDESK_DATA:-/home/container/zapdesk-data}"
ENV_FILE="$ZAPDESK_DATA/worker.env"

cd "$ZAPDESK_DIR" || exit 1
if [ ! -s "$ENV_FILE" ]; then
  echo "[ZAPDESK] ❌ $ENV_FILE não existe. Rode: bash deploy/ptero/setup-worker.sh"
  exit 1
fi
set -a; . "$ENV_FILE"; set +a
export APP_MODE=worker NODE_ENV=production STORAGE_DIR="$ZAPDESK_DATA/storage" PORT="${ZAPDESK_PORT:-4000}"

echo "[ZAPDESK] $(date '+%F %T') preparando banco..."
./node_modules/.bin/tsx scripts/db-env.ts './node_modules/.bin/prisma db push --skip-generate' || echo "[ZAPDESK] ⚠️ db push falhou (seguindo mesmo assim)"

while true; do
  echo "[ZAPDESK] $(date '+%F %T') iniciando worker na porta $PORT"
  ./node_modules/.bin/tsx worker.ts
  echo "[ZAPDESK] worker saiu (status $?); reiniciando em 5s"
  sleep 5
done
