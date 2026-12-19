# Security testing and triage

## Automated tests

`npm test` runs the negative API suite with two identities. It proves generic authentication failures, CSRF enforcement, unknown-field rejection, role immutability, object-level order access, server-computed order amounts, insufficient-funds protection, pagination caps, and the SSRF host allow-list. The tests reset only the isolated in-memory store; no shared production database is mutated.

## Static and composition checks

The CI pipeline runs ESLint, `npm audit --audit-level=high`, Semgrep's JavaScript rules plus `.semgrep/rules.yml`, and Gitleaks. `npm ci --ignore-scripts` avoids arbitrary install hooks. `npm run sbom` emits CycloneDX-shaped `sbom-backend.json` and `sbom-frontend.json`; OSV-Scanner is an optional local check and should be a required release gate once installed in the CI runner.

## Passive dynamic scan

Only scan a staging/test copy you own. With the server running on port 3000:

```bash
docker run --rm --network host -v "$PWD:/zap/wrk/:rw" -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://127.0.0.1:3000 -r zap-report.html
```

For an API contract scan:

```bash
docker run --rm -v "$PWD:/zap/wrk/:rw" -t ghcr.io/zaproxy/zaproxy:stable \
  zap-api-scan.py -t /zap/wrk/docs/openapi.json -f openapi -r zap-api-report.html
```

The baseline is passive. It should confirm headers, cookie flags, and obvious misconfiguration; it will not prove object-level authorization. A manual two-account replay is still required.

## Triage record

| Tool/rule | Finding | Decision | Evidence/fix |
| --- | --- | --- | --- |
| ESLint | Unsafe unused variable or stale hook | Block | Fix before merge. |
| npm audit | High/critical dependency advisory | Block | Upgrade/replace and regenerate lockfile. |
| Semgrep `p/javascript` | User input reaches a sink | Block | Validate and use repository methods. |
| Custom Semgrep | Concatenated raw query | Block | No raw query construction. |
| Gitleaks | Secret in code/history | Block | Revoke, rotate, remove from history. |
| OSV-Scanner | Vulnerable transitive dependency | Block high/critical | Upgrade or document time-bound exception. |
| ZAP passive | Missing CSP/HSTS/cookie flag | Block | Helmet/cookie configuration and re-scan. |
| ZAP passive | Informational technology disclosure | Fix | Remove banners if actionable. |
| Manual BOLA replay | User B sees user A order | Block | Scope query/policy and add regression test. |
| Manual mass assignment | Client role/status changed | Block | Strict input schema and server derivation. |
| Manual CSRF | State change without token succeeds | Block | Require header/cookie token. |
| Fuzzed pagination | Huge response or crash | Block | Coerce and cap at 50. |

## Review checklist

Trace request body, query string, cookie, headers, external responses, and database values to each sink: authorization, repository lookup, file path, HTML output, outbound request, log, and error response. Ask whether the value was validated, authorized, encoded, bounded, and removed from logs. Review deleted checks and tests as carefully as added code. A security-sensitive change is incomplete without its negative regression test.
