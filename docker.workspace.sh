#!/usr/bin/env bash
set -euo pipefail
compose=(docker compose -f docker-compose.yml -f docker-compose.dev.yml)
"${compose[@]}" up -d --build gateway workspace
if [[ $# -eq 0 ]]; then set -- bash; fi
exec "${compose[@]}" exec workspace "$@"
