#!/usr/bin/env bash
set -euo pipefail

printf '\n== Campus Market security gate ==\n'
npm audit --audit-level=high
npm run lint
npm test
npm run build

if command -v semgrep >/dev/null 2>&1; then
  semgrep scan --config .semgrep/rules.yml --error server client
else
  echo 'Semgrep not installed; CI runs the SAST gate in the container.'
fi
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --source . --no-banner
else
  echo 'Gitleaks not installed; CI runs the secret scan action.'
fi
if command -v osv-scanner >/dev/null 2>&1; then
  osv-scanner scan -r .
else
  echo 'OSV-Scanner not installed; run it in CI or install it locally.'
fi
