#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE="$SCRIPT_DIR/../docker/docker-compose.yml"

echo "🛑 Stopping TLSVision..."
docker compose -f "$COMPOSE" down --remove-orphans

echo "✅ All services stopped"
