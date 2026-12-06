#!/usr/bin/env bash
# Configura e inicia o worker do ZapDesk neste servidor (Pterodactyl). Rode uma vez:
#   bash /home/container/projetos/zapdesk/deploy/ptero/setup-worker.sh
# Os valores pedidos são os MESMOS configurados na Vercel (Settings → Environment Variables).
set -e
ZAPDESK_DIR="/home/container/projetos/zapdesk"
ZAPDESK_DATA="/home/container/zapdesk-data"
ENV_FILE="$ZAPDESK_DATA/worker.env"
LOG="$ZAPDESK_DATA/worker.log"
mkdir -p "$ZAPDESK_DATA/storage"

ask() { # ask VAR "pergunta" [secreto]
  local v
  while [ -z "$v" ]; do
    if [ -n "$3" ]; then read -rsp "$2: " v; echo; else read -rp "$2: " v; fi
  done
  printf -v "$1" '%s' "$v"
}

if [ ! -s "$ENV_FILE" ]; then
  echo "Cole os valores das variáveis da Vercel (o que for secreto não aparece na tela; depois Enter)."
  ask DB_URL "DATABASE_URL" secret
  ask JWT "JWT_SECRET" secret
  ask WS "WORKER_SECRET" secret
  ask APPURL "URL do painel na Vercel (ex.: https://seu-projeto.vercel.app)"
  umask 077
  {
    printf "DATABASE_URL='%s'\n" "$DB_URL"
    printf "JWT_SECRET='%s'\n" "$JWT"
    printf "WORKER_SECRET='%s'\n" "$WS"
    printf "APP_URL='%s'\n" "$APPURL"
  } > "$ENV_FILE"
  echo "✅ Configuração salva em $ENV_FILE (só o seu usuário lê)"
fi

bash "$ZAPDESK_DIR/deploy/ptero/start-worker.sh"
echo "Iniciando worker... (log: $LOG)"

for i in $(seq 1 60); do
  if grep -q "endereço público do worker" "$LOG"; then
    echo; grep "endereço público do worker" "$LOG" | tail -1
    echo; echo "✅ Worker no ar! O painel na Vercel encontra esse endereço sozinho."
    exit 0
  fi
  if grep -qE "Error|❌" "$LOG"; then break; fi
  sleep 2
done
echo; echo "⚠️ Não vi o endereço ainda. Últimas linhas do log:"; tail -20 "$LOG"
