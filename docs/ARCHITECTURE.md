# Architecture and acceptance boundaries

A multi-agent support studio with an explicit ticket lifecycle, paused/resumed SLA clocks, append-only internal notes and authenticated Socket.IO collision warnings.

## Domain guarantees

- OPEN → WAITING_CUSTOMER/RESOLVED; WAITING_CUSTOMER → OPEN/RESOLVED; RESOLVED → OPEN. A compiled C++20 state machine and PostgreSQL trigger enforce the same nine-cell transition table.
- WAITING_CUSTOMER and RESOLVED pause the SLA clock; reopening resumes the retained remaining milliseconds, not a fresh full deadline. SLA is elapsed wall-clock time, not a business-hours or regulatory SLA engine.
- Replies, notes and status changes require `expectedRevision`. Atomic row locks reject stale mutations with HTTP 409, rather than silently accepting concurrent agent replies from one revision.
- Socket.IO clients authenticate with the browser session or a bearer token. The server reports distinct viewers and composers, warns about collisions, removes disconnects and expires stale presence after 45 seconds. Heartbeats revalidate session revocation; one-hour socket age is bounded.
- Mutations publish socket updates **after** commit. Presence is advisory; it never replaces revision checks.
- Internal notes are only available through authenticated agent routes. Messages and audit events reject UPDATE/DELETE.

Replies are recorded in this demo database, **not sent to external email/chat**. No customer-facing API is exposed. Assignment is recorded when an agent posts; advanced routing, attachment scanning and inbound/outbound integrations are outside this snapshot.

## Demo walkthrough

Use two independent browser profiles (not two tabs sharing one cookie jar). Sign in as Emma (`emma`) and Léo (`leo`) with `demo-progress2023`. Open the same ticket; each sees the other's presence. Type in one composer to trigger a collision warning in the other. Record a reply, inspect live propagation, then pause/resolve/reopen the SLA.

The Socket.IO path is `/apps/ticketdesk/socket.io`. The standalone NestJS host and the workbench attach the same transport to their HTTP server; no browser calls localhost to reach a second service. The workbench's two-database LRU can evict an idle showcase and disconnect its sockets; independently deployed services with persistent PostgreSQL do not use that LRU. Horizontal scale would require shared presence/pub-sub, sticky transport routing and distributed session/rate-limit policy.
## Runtime and deployment

The UI is a real Next.js 16 App Router static export, served locally by a NestJS 11 application. All scripts, styles, fonts and illustrations are self-contained. CSP uses hashes of Next's generated inline bootstrap scripts rather than allowing arbitrary inline JavaScript. Rebuild before starting after frontend changes.

The API uses scrypt-hashed **seeded demo identities**, opaque one-hour sessions, HttpOnly/SameSite cookies for browsers and bearer tokens for native/API clients. State-changing cookie requests require `X-Requested-With: progression`; mismatched browser origins are rejected. Session tokens are hashed in the database. Demo users are not an external identity provider. Change `DEMO_PASSWORD` before creating a fresh database if needed. Existing passwords do not silently change on restart.

Without configuration, PGlite runs an ephemeral embedded PostgreSQL database. Set `DATABASE_PATH` to a writable directory for persistent PGlite, or `DATABASE_URL` for the real PostgreSQL adapter (`pg.Pool`, bounded connections, BEGIN/COMMIT/ROLLBACK and SQL row/table locks). The same integration suites were run against embedded PGlite **and a real PostgreSQL 17.12 instance**. Use a dedicated database per service. Do not point destructive test fixtures at production data.

The Compose manifest provides PostgreSQL 17 with a named data volume, a readiness check and this service. It requires a URL-safe `DB_PASSWORD` in your shell. Container execution itself was not tested in this sandbox. Use `DEMO_AUTH_ENABLED=true` explicitly to allow seeded demo auth when NODE_ENV is production; real production use still requires a real identity provider, least-privilege database roles, retention/backup policy, monitoring, TLS and an independent security review.

## Verification

```sh
npm run build
npm run typecheck
npm test
# Optional: uses CREATE/DROP DATABASE privileges on a local test server only:
ADMIN_DATABASE_URL=postgresql://user:password@localhost:5432/postgres npm run test:postgres
npm audit --audit-level=moderate
```

`test:postgres` creates a uniquely named temporary database, runs the suite against it, then drops it. Domain tests do not validate regulatory certification, scale or production identity integration. PostgreSQL triggers reject application-level UPDATE/DELETE operations but do not defend against a database owner altering triggers or truncating tables.

Git dates in this curriculum are retrospective reconstructions, not contemporaneous work records. Intermediate prefix snapshots may not build. GitHub Issue and PR events use real server-assigned dates.

## Migration and privilege boundary

The checked-in SQL uses idempotent CREATE statements and trigger replacements; it is a baseline schema, not a versioned migration runner. Apply schema changes through a reviewed migration workflow for durable production data. The provided database connection owns its demo schema; least-privilege role separation and off-system audit retention remain deployment work.
