# Design - 0000060-durable-outbox

## Feature
- Problem: a crash, a stop, or a bus outage of a few seconds loses the events that wait in memory.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000060-durable-outbox
- Version: 0.18.0, a minor bump from 0.17.0. `core-api` moves to 0.18.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I know that each accepted write has its event on disk, so that a crash loses none.
  - US-002: As a partner, I still get the events that waited when `core-api` stopped, so that I miss no change.
  - US-003: As an operator, I can lose the bus for an hour and lose no event, so that an AWS fault does not reach partners.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency and no database.
- Integrations: no contract changes.

## Architecture Layer
- Latency target: create p95 under 100 ms. An append takes microseconds.
- Availability target: a disk fault never fails a request.
- Scalability target: 10,000 waiting events, as before.
- Security:
  - The file holds names and email addresses, so only its owner can read it (mode 0600).
  - Each start error names the setting, and never the path (ADR-0043).
- Data privacy: `core-api` empties the file as soon as no event waits.
- Observability: log lines count the events read at start, the damaged lines, and the events left at a stop.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components: `src/core-api/src/events/outbox-file.ts` owns the file. `outbox.ts` calls it.
- Setting: `EVENT_OUTBOX_FILE`, a path. `EVENTS_PUBLISHER=eventbridge` needs it, so nobody runs without it by mistake.
- Format: JSON Lines. One line adds an event with its trace header, and a done line lists the ids that need no more work.
- Append: `enqueue` appends before the route answers. The operating system keeps the line when the process dies.
- Clean-up: the file goes to zero bytes when no event waits. Past 64 MB, `core-api` writes the waiting events to a fresh file.
- Start: read the lines, skip a damaged one, and queue each event with no done line, in its first order. A torn last line is a write that nobody got an answer for.
- Guard: a Unix socket beside the file, named by a hash of the path. The operating system frees it when the process dies.
- Outage: a call that fails as a whole uses up no try, and neither does an entry with an AWS fault code. The wait doubles from 200 ms to at most 30 s. An entry that the bus refuses by itself still drops after 5 tries.
- Disk fault: the event stays in memory, and `core-api` tries the file again every 5 s.
- Dependency order: the file and the drainer, then the crash test, then docs.
- Data ownership: `core-api` owns the file. No other component reads it.

## Component Paths
- src/core-api/
- src/webhook-dispatcher/
- src/tracing/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The file, the read at start, the guard, and the outage rule.
  - A crash test, and the Mac guide.
- Out: a durable store for the other data, and encryption.
- Deferred: a sync of each append, blocked until a set-up needs events to survive a power loss.

## Assumptions
- The file sits on a disk that outlives the process. Impact if wrong: a restart finds no file and loses the events.

## Risks
- A power loss or a system crash can lose the last lines. Likelihood low, impact medium. It also loses all other `core-api` data.
- An event goes out twice when the process dies between the call and the done line. Likelihood medium, impact low. Consumers drop repeats by id.
- A running set-up with no `EVENT_OUTBOX_FILE` stops at its next start. Likelihood high, impact low. The error names the setting.

## Dependencies
- Upstream: the outbox (ADR-0010), the order rule (ADR-0035), and the input rules (ADR-0043).
- Downstream: row 20 measures the dispatch delay with the file on.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1901 - outbox-file | ravintio-implement | One module |
| REQ-1902 - restart | ravintio-implement | One module and one system spec |
| REQ-1903 - outage | ravintio-implement | One rule in the drainer |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 10:22 PM UTC
