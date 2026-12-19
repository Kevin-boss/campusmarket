# Campus Market requirements

## Product requirements

| ID | Requirement | Acceptance evidence |
| --- | --- | --- |
| P1 | Students can browse, search, and filter marketplace listings. | Home page renders seeded listings and filters update results. |
| P2 | Prices are stored and displayed in XAF/FCFA. | API uses integer `priceXaf`; UI formats `XAF`. |
| P3 | Registered users can log in, log out, and manage their own profile. | Auth routes and profile form; session cookie is HttpOnly. |
| P4 | Sellers can create and delete their own listings. | Protected API routes and owner policy tests. |
| P5 | Buyers can create orders and pay from their wallet. | Order route computes total server-side and refuses insufficient balance. |
| P6 | Buyers can only view and mutate their own orders. | Cross-user negative tests return 404. |
| P7 | The project is ready for Git upload and free-tier deployment. | README, render.yaml, Dockerfile, CI, lockfiles, docs. |

## Security acceptance criteria

- All security requirements in `docs/SECURITY.md` are implemented or explicitly marked as a production follow-up.
- All untrusted input is validated server-side using allow-lists and bounded sizes.
- Authentication uses slow password hashing, generic login failures, rate limiting, session rotation, expiry, and logout invalidation.
- Browser state uses `HttpOnly`, `SameSite`, and production `Secure` cookies; state-changing routes require a CSRF token.
- Every protected object route checks the authenticated user against the object owner/buyer; UI hiding is never the only control.
- Unknown fields, client roles, ownership, status, price totals, and payment state are never mass-assigned.
- SQL injection, XSS, SSRF, unsafe redirects, unsafe deserialization, sensitive logging, and verbose errors are addressed by design.
- API responses are versioned, paginated with a cap, rate limited, resource-shaped, and consistently enveloped.
- Automated tests include negative security cases; CI gates include test, lint, SCA, SAST, secret scanning, and SBOM generation.
- Deployment uses debug off, external secrets, HTTPS, HSTS, safe headers, non-root runtime, health checks, and a rollback/runbook.

## Explicit scope decisions

- This demo does not process real card data or integrate a payment provider. Wallet payment is a domain simulation; production checkout must use a compliant payment provider and webhook verification.
- The repository adapter is in-memory to keep the free deployment self-contained. It must be replaced by a managed database before handling real data.
- MFA, email verification, and password reset are documented extension points, not silently represented as complete. They require a mail/SMS provider and identity recovery policy.
