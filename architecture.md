# Campus Market architecture and design

## Product architecture

Campus Market is a same-origin React single-page application served by an Express API. The client never owns authorization decisions: it renders UI affordances, while every protected action is enforced by the API. Prices are integers in XAF, never floating point. The current repository adapter is in-memory and intentionally isolated behind `server/data.js`; a production adapter can replace it with the managed database without changing route contracts.

The stack follows the handout's Laravel + React teaching model while remaining easy to run on a free Node platform: React/Vite client, Express server, Zod Form-Request-like validation, cookie sessions, CSRF token, resource-shaped JSON, OpenAPI, and GitHub Actions security gates. No user-controlled HTML is rendered.

### Request path

```text
Browser → HTTPS edge → Express security middleware
  → request ID / safe logging / body limits / CORS / Helmet
  → route rate limiter
  → cookie session + CSRF verification
  → Zod allow-list validation
  → policy/object authorization
  → repository/domain service
  → resource-shaped JSON response
```

### Domain model

- **User**: UUID, name, email, bcrypt password hash, role (`student`, `seller`, `admin`), XAF wallet balance.
- **Listing**: UUID, seller UUID, title, description, category, integer XAF price, stock, status.
- **Order**: UUID, buyer UUID, listing UUID, quantity, amount in XAF, status.
- **Session**: opaque random identifier mapped server-side to user and expiry; only the opaque ID is in the cookie.
- **Audit event**: timestamp, request ID, actor ID, event name, object ID; never passwords, tokens, card data, or full request bodies.

## Design direction

Three possible directions were considered:

1. **Campus Editorial** (0.07): a warm, newspaper-like marketplace with paper textures and serif headlines.
2. **Signal Market** (0.05): a dark, high-contrast terminal-inspired market for technically minded students.
3. **Courtyard Commerce** (0.08): a warm, tactile campus bulletin board with cobalt ink, cream paper, and lime wayfinding.

**Chosen direction: Courtyard Commerce.**

- **Design movement:** modern campus bulletin board; physical notices translated into a calm, digital marketplace.
- **Core principles:** useful at a glance; trustworthy without corporate coldness; information dense but not cramped; locally grounded through XAF and student language.
- **Color philosophy:** deep ink navy anchors trust, chalk cream keeps the surface human, and electric lime marks availability and action. Orange is reserved for attention and risk.
- **Layout paradigm:** a left rail that behaves like a campus notice strip, with an offset content column and asymmetrical listing cards rather than a centered generic dashboard.
- **Signature elements:** lime “pin” markers, oversized XAF price stamps, and thin cobalt rules that echo ruled paper.
- **Interaction philosophy:** every action gives a clear, small confirmation; protected operations surface trust cues such as “seller-only” and “secure checkout.”
- **Animation:** subtle 160–220ms slide/fade on cards and filters; no looping decorative motion; respect reduced motion.
- **Typography:** `DM Sans` for interface text and `Space Grotesk` for display labels; system fallbacks preserve the layout offline.
- **Brand essence:** the safer way for students to buy and sell what campus life needs. Personality: practical, neighborly, alert.
- **Brand voice:** headlines are direct and local; CTAs are verbs. Example lines: “Find the useful stuff nearby.” and “Sell it before semester ends.”
- **Wordmark/logo:** a cobalt square containing a lime location pin made from two offset rounded rectangles; the wordmark uses a compact grotesk with a deliberately open “a.”
- **Signature brand color:** `#C8F34A` lime wayfinding.

## Serving and deployment

Development uses port 3000 for the API and Vite port 5173 for the client. Production Express serves the built client from `client/dist` and listens on `PORT`/3000. Render and the Dockerfile run as a non-root user. No secrets are emitted to the client bundle. See `docs/DEPLOYMENT.md` for platform-specific hardening and the managed database migration plan.
