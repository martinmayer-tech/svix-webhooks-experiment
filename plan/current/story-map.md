---
title: "Story Map - 0000048-test-round-2"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000048-test-round-2

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Page through core-api lists | Send `limit` or `offset` as `Infinity`, `1e400`, `0x10`, `0b11`, or `1e1` and get 400 | US-001 | REQ-1201 |
| Page through core-api lists | Send a plain whole number and get a page with numbers in `pagination` | US-001 | REQ-1201 |
| Publish events | Write a record whose event entry passes 262,144 bytes and see one log line | US-002 | REQ-1202 |
| Publish events | See the other events of the same drain reach EventBridge | US-002 | REQ-1202 |
| Onboard and register | Name a partner with 100 emoji and describe an endpoint with 200 emoji | US-003 | REQ-1203 |
| Onboard and register | Register an endpoint URL with a loopback, private, link-local, or metadata host and get 400 | US-003 | REQ-1203 |
| Onboard and register | Register a loopback endpoint in a local run with `PORTAL_ALLOW_HTTP` on | US-003 | REQ-1203 |
| Call a partner service | Send a path with a broken percent code and get 400 in the service envelope | US-004 | REQ-1204 |
| Call a partner service | Send a path part over the parameter limit and get 404 in the service envelope | US-004 | REQ-1204 |
| Call the dispatcher | Send an unknown path or a broken percent code and get the `core-api` envelope | US-004 | REQ-1204 |
| Register an endpoint | Register a DNS name that resolves to a private address and get 400 | none | gap: out of scope |
| Publish events | Measure the dispatch delay against the Svix application count | none | gap: out of scope |
| Harden services | Add rate limits, a durable outbox, and the other hardening items | none | gap: out of scope |

## Gaps

- Register a DNS name that resolves to a private address: the brief checks the URL text only. The Svix subnet allowlist stays the guard for names. `scope.md` lists it.
- Measure the dispatch delay against the Svix application count: backlog entry 0000039 needs a measurement run. The brief leaves it for a later round. `scope.md` lists it.
- Add rate limits, a durable outbox, and the other hardening items: backlog entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046 stay for later rounds. `scope.md` lists them.
- The roadmap gains no candidate row. Rounds 3 to 5 (ADR-0016) already take every gap.
