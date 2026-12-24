#!/usr/bin/env bash
set -euo pipefail
compose=(docker compose --env-file "${VOICE_CHANGER_ENV_FILE:-.env.example}" -f docker-compose.yml)
if [[ ${1:-} == --ingress ]]; then
  compose+=(-f docker-compose.ingress.yml)
  shift
fi
exec "${compose[@]}" up -d --build --wait "$@"
