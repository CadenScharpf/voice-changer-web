#!/usr/bin/env bash
set -euo pipefail
if ! wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1; then
  nohup pnpm dev >/tmp/voice-changer-vite.log 2>&1 </dev/null &
fi
