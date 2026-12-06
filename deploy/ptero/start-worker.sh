#!/usr/bin/env bash
# (Re)inicia o worker em segundo plano, num grupo de processos próprio.
# Só derruba o worker DO ZAPDESK (pelo PID salvo), nunca processos de outros projetos.
ZAPDESK_DIR="${ZAPDESK_DIR:-/home/container/projetos/zapdesk}"
ZAPDESK_DATA="${ZAPDESK_DATA:-/home/container/zapdesk-data}"
PID_FILE="$ZAPDESK_DATA/worker.pid"
LOG="$ZAPDESK_DATA/worker.log"
mkdir -p "$ZAPDESK_DATA"

if [ -s "$PID_FILE" ]; then
  OLD="$(cat "$PID_FILE")"
  if [ -n "$OLD" ] && kill -0 "$OLD" 2>/dev/null && grep -q "run-worker.sh" "/proc/$OLD/cmdline" 2>/dev/null; then
    echo "[ZAPDESK] parando worker anterior (grupo $OLD)"
    kill -- "-$OLD" 2>/dev/null || kill "$OLD" 2>/dev/null
    sleep 2
  fi
fi

[ "${1:-}" = "--keep-log" ] || : > "$LOG"
cd "$ZAPDESK_DIR" || exit 1
setsid nohup bash deploy/ptero/run-worker.sh >> "$LOG" 2>&1 < /dev/null &
echo $! > "$PID_FILE"
echo "[ZAPDESK] worker iniciado (PID $(cat "$PID_FILE"), log: $LOG)"
