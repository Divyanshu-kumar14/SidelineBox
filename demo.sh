#!/usr/bin/env bash
# SidelineBox one-command demo launcher.
#
#   ./demo.sh           Start (seed if needed) backend + frontend
#   ./demo.sh --reset   Re-seed the demo story and restart the backend
#   ./demo.sh --stop    Stop both servers
#
# See docs/DEMO_WALKTHROUGH.md for the guided judge demo script.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
LOG_DIR="${DEMO_LOG_DIR:-/tmp/opencode}"
mkdir -p "$LOG_DIR"
BACKEND_LOG="$LOG_DIR/demo-backend.log"
FRONTEND_LOG="$LOG_DIR/demo-frontend.log"

API_URL="http://127.0.0.1:8000"
WEB_URL="http://localhost:5173"

backend_running() { curl -sf "$API_URL/" >/dev/null 2>&1; }
frontend_running() { curl -sf "$WEB_URL" >/dev/null 2>&1; }

is_seeded() {
  python3 - "$ROOT/backend/sidelinebox.db" <<'PY' 2>/dev/null
import sqlite3, sys
try:
    n = sqlite3.connect(sys.argv[1]).execute("select count(*) from athletes").fetchone()[0]
    sys.exit(0 if n and n > 0 else 1)
except Exception:
    sys.exit(1)
PY
}

seed() {
  echo "Seeding demo data (runs the full audio pipeline, ~10s)..."
  (cd "$BACKEND" && ./venv/bin/python seed_data/generate_seed.py)
  echo "Seeding done."
}

start_backend() {
  if backend_running; then
    echo "Backend already running at $API_URL"
    return
  fi
  echo "Starting backend (log: $BACKEND_LOG)..."
  # setsid detaches into a fresh session so the server survives
  # shell/tool lifecycle management (SIGTERM to the caller's group).
  (cd "$BACKEND" && setsid nohup ./venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 >>"$BACKEND_LOG" 2>&1 </dev/null &)
  for _ in $(seq 1 30); do backend_running && break; sleep 0.5; done
  backend_running || { echo "ERROR: backend failed to start — see $BACKEND_LOG"; exit 1; }
  echo "Backend up at $API_URL"
}

start_frontend() {
  if frontend_running; then
    echo "Frontend already running at $WEB_URL"
    return
  fi
  echo "Starting frontend (log: $FRONTEND_LOG)..."
  (cd "$FRONTEND" && setsid nohup npm run dev -- --port 5173 >>"$FRONTEND_LOG" 2>&1 </dev/null &)
  for _ in $(seq 1 30); do frontend_running && break; sleep 0.5; done
  frontend_running || { echo "ERROR: frontend failed to start — see $FRONTEND_LOG"; exit 1; }
  echo "Frontend up at $WEB_URL"
}

stop_backend() { pkill -f "uvicorn app.main:app" >/dev/null 2>&1 && echo "Backend stopped." || echo "Backend not running."; }
stop_frontend() { pkill -f "vite.*--port 5173" >/dev/null 2>&1 && echo "Frontend stopped." || echo "Frontend not running."; }

case "${1:-}" in
  --reset)
    stop_backend
    seed
    start_backend
    start_frontend
    ;;
  --stop)
    stop_backend
    stop_frontend
    exit 0
    ;;
  "")
    if ! is_seeded; then seed; fi
    start_backend
    start_frontend
    ;;
  *)
    echo "Usage: $0 [--reset|--stop]" >&2
    exit 1
    ;;
esac

cat <<'EOF'

  ── SidelineBox demo is live ─────────────────────────────────
    App:   http://localhost:5173
    API:   http://localhost:8000/docs
    Story: Jordan Rivera (healthy trend) + Casey Mitchell
           (green x5 -> red -> yellow -> green recovery)
    Guide: docs/DEMO_WALKTHROUGH.md
  ─────────────────────────────────────────────────────────────
EOF
