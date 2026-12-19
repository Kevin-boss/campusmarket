# Campus Market security requirements and evidence

This sheet translates CYCP5107 Chapters 1–9 into testable controls. Status means implemented in this repository unless the row says “production follow-up.”

| # | Security requirement | STRIDE | Control in project | Test/evidence | OWASP category | Status |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Passwords are never stored in plaintext and login errors do not reveal which field failed. | Spoofing | bcrypt cost 12; one generic login response. | `login rejects wrong credentials`; inspect `server/data.js`. | A07 Identification and Authentication Failures | Implemented |
| R2 | Repeated login and API abuse are rate limited. | DoS | Dedicated login, API, and public limiters with `Retry-After`/standard headers. | Rate-limit configuration and `tests/api-security.test.js`. | A04 Insecure Design | Implemented |
| R3 | A user cannot read, pay, or delete another user's object. | Information disclosure / Elevation | `buyerId` and owner checks before resource lookup; generic 404. | Cross-user order and listing tests. | A01 Broken Access Control | Implemented |
| R4 | Client cannot set role, owner, amount, status, or unknown fields. | Tampering / Elevation | Zod `.strict()` schemas and server-derived values. | Unknown-field test and order amount assertion. | A05 Injection / A01 | Implemented |
| R5 | Browser state-changing requests require a CSRF token. | Tampering | Double-submit token cookie/header; session-bound token after login. | Missing-token test. | A01 Broken Access Control | Implemented |
| R6 | Sensitive fields are encrypted at rest and are not logged. | Information disclosure | AES-256-GCM for phone field; safe request logger excludes bodies. | `server/crypto.js`; log review checklist. | A02 Cryptographic Failures | Implemented |
| R7 | Input and output are safe for their context. | Tampering / Information disclosure | Server allow-lists, bounds, JSON only; React renders text, never HTML. | Semgrep custom rule; client code inspection; ZAP baseline. | A05 Injection | Implemented |
| R8 | API abuse cannot fetch internal resources or unbounded data. | DoS / Information disclosure | Pagination cap; SSRF preview requires HTTPS and host allow-list, no redirects, bounded fetch design. | Validation tests and `server/validation.js`. | A10 SSRF / A04 | Implemented |
| R9 | Wallet checkout is atomic and never becomes negative or double-debits. | Tampering / DoS | Per-wallet lock, server-computed total, stock/status invariant, single paid transition. | Payment negative test and domain function. | A04 Insecure Design | Implemented in demo adapter |
| R10 | Releases are blocked when code/dependency/secrets checks fail. | Tampering / Repudiation | GitHub Actions tests, lint, npm audit, Semgrep, Gitleaks, SBOM, Dependabot. | `.github/workflows/security.yml`. | A03 Software Supply Chain Failures | Implemented |
| R11 | Production uses hardened transport and secret configuration. | Information disclosure | `COOKIE_SECURE`, HSTS, CSP, no debug output, non-root Docker, external env secrets. | `Dockerfile`, `render.yaml`, `docs/RELEASE-CHECKLIST.md`. | A02 / A05 | Implemented |
| R12 | Security incidents have a clear reporting and response path. | Repudiation | `security.txt`, runbook, retention/data inventory, request IDs. | `public/.well-known/security.txt`, `docs/INCIDENT-RUNBOOK.md`. | A09 Security Logging and Monitoring Failures | Implemented |

## Coding standard

The code follows the handout's “reject, do not repair” rule. Request data is parsed against a small allow-list and only the parsed object reaches the domain layer. No raw SQL or shell command is built from input. HTML is not accepted as a content type and the React client never uses `dangerouslySetInnerHTML`. Identifiers are UUIDs for enumeration resistance, but policies remain mandatory. Errors fail closed and return a safe message plus request ID.

## Residual risk and next controls

Before production, replace the in-memory repository with a managed database using a least-privilege runtime user, migrations, unique constraints, row locks, encrypted backups, and restore tests. Add MFA or a platform identity provider, email verification, privacy export/deletion jobs, an external audit sink, active ZAP against a staging copy, and a compliant payment provider with signed webhooks and idempotency keys. These are not implied to be complete by the demo.
