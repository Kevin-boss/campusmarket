# Campus Market threat model

## Scope and trust boundaries

The system has four trust zones. The student browser is untrusted and controls query strings, JSON bodies, headers, cookies, and any file it might upload in a future version. The HTTPS edge is a transport boundary and must forward only the request, not become a source of trust. The Campus Market API is the policy boundary: it authenticates, validates, authorizes, applies business invariants, and emits safe resources. The repository/database is a protected data boundary; only the API should reach it. External preview hosts are a separate untrusted dependency and are never fetched without an allow-list and network egress controls.

```text
[Student browser]
  | HTTPS + HttpOnly session + CSRF header
  v
[Render/HTTPS edge] -- X-Request-ID --> [Express API]
                                      |-- cookies/auth/validation/policies
                                      v
                              [Repository / DB]
                                      |
                              [safe resources]

[Student-supplied preview URL] -- allow-list + HTTPS + no redirects + limits --> [approved host]
```

## Assets

User credentials and session identifiers are high-value assets. Wallet balances, order history, phone numbers, seller notes, and audit events are personal or commercially sensitive. Listing integrity and payment state are business assets: an attacker must not edit another seller's listing, change an order total, pay twice, or make a wallet negative. Availability matters during registration, browse, and checkout, but this coursework deployment is not a high-availability payment system.

## STRIDE analysis

| Threat | Abuse case | Control | Verification |
| --- | --- | --- | --- |
| Spoofing | Attacker guesses or steals a login/session. | bcrypt password hashing, login limiter, generic failure, opaque expiring HttpOnly session, rotation after login. | `tests/api-security.test.js` authentication cases. |
| Tampering | Buyer submits another seller ID, price, role, or paid status. | Server derives seller, price, buyer, and status; strict schemas; role is not mass-assignable. | Unknown-field and listing ownership tests. |
| Repudiation | User denies a sensitive action. | Request IDs and safe structured audit events; no secrets in logs. | `docs/SECURITY-TESTING.md`, log review checklist. |
| Information disclosure | Buyer reads another buyer's order or private profile data. | Object policy scopes orders to buyer; resource serializers expose only needed fields; generic 404. | Cross-user order test. |
| Denial of service | Huge body, pagination abuse, login brute force, public scraping. | 32 KB JSON limit, pagination cap 50, route rate limits, login rate limit, compression. | Rate-limit and bounds tests; ZAP baseline. |
| Elevation of privilege | Student changes role to admin or seller. | Server ignores client role; `requireRole` on listing creation; admin-only exception is explicit. | Mass-assignment test. |

## Risk decisions

The in-memory repository is accepted only for coursework/demo deployment because a free stateless host can lose its filesystem and memory. It is not acceptable for real money or personal data. Real payment processing is explicitly out of scope; wallet checkout demonstrates the atomic state transition without handling card data. MFA, email verification, and password recovery are deferred until an identity provider and recovery policy are selected. These decisions are recorded rather than hidden.

## Abuse cases to demonstrate

A useful oral defence can show five attacks: send `role: admin` to `PATCH /api/v1/me`; request another user's order ID; submit `per_page=100000`; call payment without a CSRF token; and submit an unapproved preview host. The expected outcomes are respectively a successful profile update with role unchanged, generic 404, 422, 403, and 422. These are negative security tests, not just manual claims.
