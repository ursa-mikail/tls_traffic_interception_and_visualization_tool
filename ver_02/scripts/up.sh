#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR/.."
COMPOSE="$ROOT/docker/docker-compose.yml"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║          🔬 TLSVision — Starting Up          ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ── Port cleanup ──────────────────────────────────────────────────────────────
PORTS=(3000 3001 5432 8080 8443 9080 9443)
echo "🔍 Clearing ports ${PORTS[*]}..."
for port in "${PORTS[@]}"; do
  if command -v lsof &>/dev/null; then
    pids=$(lsof -ti ":$port" 2>/dev/null || true)
    if [ -n "$pids" ]; then
      echo "  ⚠️  Port $port occupied (PID $pids) — releasing..."
      echo "$pids" | xargs kill -9 2>/dev/null || true
      sleep 0.3
    fi
  fi
done
echo "✅ Ports clear"
echo ""

# ── Build ─────────────────────────────────────────────────────────────────────
echo "🏗️  Building Docker images (this may take a minute on first run)..."
docker compose -f "$COMPOSE" build --parallel 2>&1 | grep -E "^(#|Step|Successfully|ERROR|error)" || true
echo ""

# ── Start ─────────────────────────────────────────────────────────────────────
echo "🚀 Starting services..."
docker compose -f "$COMPOSE" up -d
echo ""

# ── Health check ──────────────────────────────────────────────────────────────
echo "⏳ Waiting for backend to be healthy..."
for i in $(seq 1 30); do
  if curl -sf http://localhost:3001/api/v1/health > /dev/null 2>&1; then
    echo "✅ Backend healthy"
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "⚠️  Backend did not respond after 60s. Check logs: docker compose -f docker/docker-compose.yml logs backend"
    exit 1
  fi
  printf "   [%d/30] waiting...\r" "$i"
  sleep 2
done

echo ""
echo "╔══════════════════════════════════════════════════╗"
echo "║           ✅ TLSVision is running!               ║"
echo "╠══════════════════════════════════════════════════╣"
echo "║                                                  ║"
echo "║  🌐  UI            http://localhost:3000         ║"
echo "║  📡  API           http://localhost:3001         ║"
echo "║  🔒  TLS Server A  https://localhost:8443        ║"
echo "║  🔒  TLS Server B  https://localhost:9443        ║"
echo "║  📬  Plain A       http://localhost:8080         ║"
echo "║  📬  Plain B       http://localhost:9080         ║"
echo "║  🗄️   PostgreSQL    localhost:5432               ║"
echo "║                                                  ║"
echo "╠══════════════════════════════════════════════════╣"
echo "║  📋 Logs:  make logs                             ║"
echo "║  🛑 Stop:  ./scripts/down.sh                     ║"
echo "║  🧹 Clean: ./scripts/clean.sh                    ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""
