#!/usr/bin/env bash
# Init for the R19–R21 batch. Builds the web app, starts it on a fresh data directory,
# runs the basic end-to-end check, then stops the server. Exit code is the check result.
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT="$(npx tsx scripts/r19-21/ready.mts free-port)"
LOG=artifacts/r19-21/logs
mkdir -p "$LOG"
npm run build >"$LOG/build.log" 2>&1
DATA="$(mktemp -d)"
set -m # the server gets its own process group, so the trap stops the whole tree
AGENTDESK_ENV_FILE=none AGENTDESK_ALLOW_LOCAL_PROVIDERS=1 AGENTDESK_ADAPTERS_DISABLE_DETECTION=1 \
  AGENTDESK_BIND_HOST=127.0.0.1 AGENTDESK_DATA_DIR="$DATA" PORT="$PORT" npx tsx server/index.ts --production >"$LOG/server.log" 2>&1 &
SERVER=$!
trap 'kill -- -"$SERVER" 2>/dev/null || kill "$SERVER" 2>/dev/null || true; rm -rf "$DATA"' EXIT
# Ready means this child printed its own ready line for this port. Any other server is ignored.
for _ in $(seq 1 90); do
  if npx tsx scripts/r19-21/ready.mts child-ready "$LOG/server.log" "$PORT" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$SERVER" 2>/dev/null; then
    echo "init: server exited before ready; see $LOG/server.log" >&2
    exit 1
  fi
  sleep 1
done
npx tsx scripts/r19-21/ready.mts child-ready "$LOG/server.log" "$PORT" || {
  echo "init: no ready line from this child on port $PORT" >&2
  exit 1
}
BASE_URL="http://127.0.0.1:$PORT" npx tsx scripts/r19-21/basic-check.mts
