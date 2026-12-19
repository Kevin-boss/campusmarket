#!/usr/bin/env bash
set -euo pipefail
base="${1:-http://127.0.0.1:3000}"
curl --fail --silent --show-error "$base/health" | grep -q '"status":"ok"'
curl --fail --silent --show-error "$base/docs/openapi.json" | grep -q 'Campus Market API'
curl --fail --silent --show-error "$base/.well-known/security.txt" | grep -q 'Contact:'
printf 'Smoke checks passed for %s\n' "$base"
