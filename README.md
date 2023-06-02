# TicketDesk

A multi-agent support studio with an explicit ticket lifecycle, paused/resumed SLA clocks, append-only internal notes and authenticated Socket.IO collision warnings.

## Domain guarantees

- OPEN → WAITING_CUSTOMER/RESOLVED; WAITING_CUSTOMER → OPEN/RESOLVED; RESOLVED → OPEN. A compiled C++20 state machine and PostgreSQL trigger enforce the same nine-cell transition table.
- WAITING_CUSTOMER and RESOLVED pause the SLA clock; reopening resumes the retained remaining milliseconds, not a fresh full deadline. SLA is elapsed wall-clock time, not a business-hours or regulatory SLA engine.
- Replies, notes and status changes require `expectedRevision`. Atomic row locks reject stale mutations with HTTP 409, rather than silently accepting concurrent agent replies from one revision.
- Socket.IO clients authenticate with the browser session or a bearer token. The server reports distinct viewers and composers, warns about collisions, removes disconnects and expires stale presence after 45 seconds. Heartbeats revalidate session revocation; one-hour socket age is bounded.
- Mutations publish socket updates **after** commit. Presence is advisory; it never replaces revision checks.
- Internal notes are only available through authenticated agent routes. Messages and audit events reject UPDATE/DELETE.

Replies are recorded in this demo database, **not sent to external email/chat**. No customer-facing API is exposed. Assignment is recorded when an agent posts; advanced routing, attachment scanning and inbound/outbound integrations are outside this snapshot.
