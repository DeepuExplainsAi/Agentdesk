#!/usr/bin/env bash
# Init for the R19–R21 batch. Builds the web app, starts it on a fresh data directory,
# runs the basic end-to-end check, then stops the server. Exit code is the check result.
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT="${PORT:-3002}"
LOG=artifacts/r19-21/logs
mkdir -p "$LOG"
npm run build >"$LOG/build.log" 2>&1
DATA="$(mktemp -d)"
AGENTDESK_ENV_FILE=none AGENTDESK_ALLOW_LOCAL_PROVIDERS=1 AGENTDESK_ADAPTERS_DISABLE_DETECTION=1 \
  AGENTDESK_DATA_DIR="$DATA" PORT="$PORT" npx tsx server/index.ts --production >"$LOG/server.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true; rm -rf "$DATA"' EXIT
for _ in $(seq 1 60); do
  curl -fsS "http://127.0.0.1:$PORT/api/session" >/dev/null 2>&1 && break
  sleep 1
done
BASE_URL="http://127.0.0.1:$PORT" npx tsx scripts/r19-21/basic-check.mts
