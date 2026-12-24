#!/usr/bin/env bash
set -euo pipefail
base=${1:-http://127.0.0.1:18450}
base=${base%/}
request=(curl --fail --silent --show-error --connect-timeout 5 --max-time 10)
health=$("${request[@]}" "$base/health")
grep -Fq '"status":"ok"' <<<"$health"
grep -Fq '"app":"voice-changer-web"' <<<"$health"
home=$("${request[@]}" "$base/")
grep -Fq 'Voice effects' <<<"$home"
grep -Fq 'Robot' <<<"$home"
board=$("${request[@]}" "$base/?tab=soundboard")
grep -Fq 'VoiceChanger · Soundboard' <<<"$board"
grep -Fq 'Sound pads' <<<"$board"
for suffix in js css; do
  path=$(grep -oE "/assets/[^\" ]+\\.$suffix" <<<"$home" | sed -n '1p')
  [[ -n $path ]]
  "${request[@]}" "$base$path" --output /dev/null
done
for asset in art/robot.webp audio/sample.wav audio/Applause.wav; do
  "${request[@]}" "$base/$asset" --output /dev/null
done
echo 'Verified VoiceChanger readiness, studio, soundboard, client bundles and media.'
