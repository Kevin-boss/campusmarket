# Deployment notes

## Free Render path

The supported free path is the Docker web service declared in `render.yaml`. Render terminates TLS before the container, so `TRUST_PROXY=true` is required for correct secure-cookie behavior. Use an exact `APP_ORIGIN`, not a wildcard. Render injects a generated `SESSION_SECRET`; never replace it with a value committed to `.env`.

The application listens on `0.0.0.0:$PORT`, exposes `/health` without authentication, and serves the built React bundle from Express. The container creates and uses a non-root `app` user. The service is suitable for a coursework demo; free instances may sleep and the in-memory store resets on restart.

## Database migration plan

Replace `server/data.js` with a repository backed by a managed MySQL/PostgreSQL service. Add migrations for users, listings, orders, sessions, audit events, and unique constraints. Use a read/write runtime account with no schema-alteration privileges, a separate migration account, parameterized queries/ORM methods, row locks on wallet/order updates, and an idempotency key for payment commands. Keep the same route resource and policy contracts.

## Production checklist

Run `composer install --no-dev` and Laravel cache commands only if the teaching implementation is ported to Laravel. In this Node implementation, the equivalent is `npm ci --omit=dev --ignore-scripts`, `npm run build`, and the Docker production start command. In both stacks, debug is off, secrets are external, HTTPS/HSTS are on, logs are safe, and backups are tested.
