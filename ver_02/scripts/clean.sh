#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE="$SCRIPT_DIR/../docker/docker-compose.yml"
CERTS_DIR="$SCRIPT_DIR/../certs"

echo "🧹 Full TLSVision cleanup..."

# Stop containers
echo "🛑 Stopping containers..."
docker compose -f "$COMPOSE" down --volumes --remove-orphans 2>/dev/null || true

# Remove images
echo "🗑️  Removing images..."
docker compose -f "$COMPOSE" down --rmi local 2>/dev/null || true

# Kill any stray processes on our ports
PORTS=(3000 3001 5432 8080 8443 9080 9443)
echo "🔍 Releasing ports..."
for port in "${PORTS[@]}"; do
  pids=$(lsof -ti ":$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "  Killing PID(s) on port $port: $pids"
    echo "$pids" | xargs kill -9 2>/dev/null || true
  fi
done

# Remove certs
if [ -d "$CERTS_DIR" ]; then
  echo "🔑 Removing generated certificates..."
  rm -rf "$CERTS_DIR"
fi

# Prune dangling docker resources
echo "🐳 Pruning dangling Docker resources..."
docker system prune -f 2>/dev/null || true

echo ""
echo "✅ Clean complete — run ./scripts/up.sh to start fresh"
