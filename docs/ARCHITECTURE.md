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

