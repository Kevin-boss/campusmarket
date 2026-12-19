# Campus Market

Campus Market is a secure student-to-student marketplace for listings, orders, and wallet-backed checkout. Prices are stored as integer **XAF** amounts and rendered as `FCFA`. The project is based on the CampusMarket running case in **CYCP5107 Secure Programming — Level 4**, with security controls traced from Chapter 1 through Chapter 9.

> This repository uses React for the client and a deliberately small Express API so it can run on a free Node deployment platform without a paid database. The API boundaries mirror the Laravel + React examples in the handout: server-side allow-list validation, cookie sessions, CSRF, policies, resources, rate limits, transactions-as-domain-invariants, safe logging, OpenAPI, CI security gates, and deployment hardening.

## What is included

- Marketplace dashboard with search, categories, featured listings, and a clear XAF price system.
- Secure registration, login, logout, session rotation, CSRF protection, and generic authentication errors.
- Public listing reads; authenticated seller-only create/delete; buyer-owned order history; object-level authorization on every order action.
- Strict Zod validation, unknown-field rejection, integer XAF prices, pagination caps, safe error envelopes, request IDs, and safe audit events.
- Wallet checkout that refuses negative balances and uses an atomic in-memory lock per wallet to model the required transaction/lock invariant.
- SSRF-safe preview endpoint with HTTPS-only allow-list, no redirects, timeout, and response-size limits.
- CSP, HSTS in production, `HttpOnly`, `SameSite`, `Secure` production cookies, explicit CORS, compression, rate limiting, and body-size limits.
- Security tests, ESLint, npm audit, Semgrep custom rule, Gitleaks, Dependabot, GitHub Actions gates, SBOM generation, release checklist, data inventory, incident runbook, and OpenAPI.

## Requirements

- Node.js 22 or newer.
- npm 10 or newer.
- Git.
- Optional for the full security toolchain: Docker, Semgrep, Gitleaks, and OSV-Scanner.

## Run locally

```bash
cp .env.example .env
# Generate a real secret before sharing or deploying:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
# Put the result in SESSION_SECRET.
npm install
npm install --prefix client
npm run dev
```

Open `http://localhost:5173`. The API is proxied through the Vite development server. The health endpoint is `http://localhost:3000/health` and the OpenAPI contract is `http://localhost:3000/docs/openapi.json`.

Demo accounts are shown in the login panel:

- `student@campus.cm` / `CampusDemo!2026`
- `seller@campus.cm` / `CampusDemo!2026`
- `admin@campus.cm` / `CampusDemo!2026`

Demo data is in-memory and resets when the server restarts. Do not use demo credentials in a real deployment.

## Verify the repository

```bash
npm test
npm run lint
npm audit --audit-level=high
npm run build
npm run security
```

`npm run security` runs the local checks that are available. It never scans a system you do not own. For a running local copy, the passive ZAP baseline command is documented in `docs/SECURITY-TESTING.md`.

## Free deployment: Render

Render's free web service is the simplest supported deployment for this repository. It is suitable for a demo or coursework deployment; its filesystem is ephemeral, so move the repository layer to a managed database before production use.

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads `render.yaml`.
3. Set the generated `SESSION_SECRET` if Render does not generate it automatically. Use at least 32 random bytes. Set `APP_ORIGIN` to the final HTTPS Render URL, for example `https://campus-market.onrender.com`.
4. Set `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`, `NODE_ENV=production`, and leave `TRUST_PROXY=true` because Render terminates TLS at its proxy.
5. Deploy and verify `/health`, `/docs/openapi.json`, and the browser UI.
6. For a real deployment, replace the in-memory repository with the managed database adapter described in `docs/ARCHITECTURE.md`, add backups, and rotate all secrets.

The container also works on any Docker-compatible free tier:

```bash
docker build -t campus-market .
docker run --rm -p 3000:3000 --env-file .env campus-market
```

## Security posture

Read [`docs/SECURITY.md`](docs/SECURITY.md) for the requirement-to-control-to-test matrix, [`docs/THREAT-MODEL.md`](docs/THREAT-MODEL.md) for DFD/STRIDE, and [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) before deployment. The project intentionally fails closed: errors return a generic message and request ID, private data is scoped to the authenticated principal, client-provided roles/statuses/owners are ignored, and secrets are never committed.

## Repository map

```text
client/                 React/Vite application
server/                 Express API, validation, sessions, domain services
  auth.js               Password/session/CSRF helpers
  data.js               Seed data and repository abstraction
  security.js           headers, rate limits, request IDs, safe errors
  index.js              route composition and API contract
public/                 route manifest and security.txt
scripts/                security gate and SBOM helper
tests/                  negative security tests and API regression tests
docs/                   threat model, requirements, OpenAPI, runbook, release docs
.github/                CI, Dependabot, PR security checklist
Dockerfile              non-root production container
render.yaml             free Render deployment blueprint
architecture.md         design, stack, and serving decisions
requirements.md         product requirements and acceptance criteria
```

## License and responsible use

This coursework project is provided for educational use. Only test security controls against systems and data you own or have written permission to assess. See `SECURITY.md` for vulnerability reporting.
