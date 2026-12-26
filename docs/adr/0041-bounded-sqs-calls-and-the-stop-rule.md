---
title: "ADR 0041: bounded SQS calls and one stop rule for every service"
summary: "Each SQS call gets its own abort signal and time limit, and a stop aborts an open receive. Every service answers open requests with Connection close, then closes every socket that carries no request."
status: "proposed"
component: "webhook-dispatcher"
version: "0.14.0"
---
# ADR-0041 - Bounded SQS calls and one stop rule for every service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0041-bounded-sqs-calls-and-the-stop-rule.md`
**Date:** 2026-12-26T19:31:57Z

## Context

An SQS call that never answers stalls the poll loop with no log line. `SIGTERM` then waits for the loop, so the process never ends (finding B1, against REQ-304).

The agent tested each option of `@aws-sdk/client-sqs` 3.1189.0 against a silent listener:

| Option | Result with a 1 s limit |
|--------|-------------------------|
| `requestTimeout` | The SDK logs a warning and the call stays open |
| `requestTimeout` with `throwOnRequestTimeout` | Each try fails after 1 s, so 3 tries take 3 s. A reply that stalls in its body stays open |
| `abortSignal` on `send` | The whole call fails after 1 s, retries and body included. A stalled credential lookup stays open |

Backlog 0000055 names a second wait. A request in flight at `SIGTERM` gets a keep-alive reply, and the process waits up to 72 s for that client.

The agent tested Fastify 5.12.8 with six kinds of client socket. By default, a stop closes only a socket that has already carried a reply. A connected socket that sent nothing held the stop for as long as the test ran. `forceCloseConnections: true` closed every socket at once and lost the reply in flight.

## Decision

The dispatcher bounds each SQS call:

- Each call takes its own `AbortController` signal and races it, as the `core-api` outbox does. The race also bounds a stalled credential lookup.
- A receive may take `SQS_WAIT_SECONDS` plus 5 s. A delete may take 5 s. The SDK keeps its 3 tries inside that limit.
- A call over its limit rejects with a fixed message. After a receive, the poll loop logs one line, waits 1 s, and polls again. After a delete, the consumer logs one line and goes on with the batch.
- `stop()` aborts an open receive and the 1 s wait, and logs no error for either. It never aborts a send or a delete.
- A batch that `receive` has returned runs to its end. SQS redelivers any message that an aborted receive had claimed.
- On a stop, the dispatcher stops its consumer and its HTTP server together, so the two waits never add up.

Every service follows one stop rule in its own `src/stop-rule.ts`:

- `forceCloseConnections` keeps its default, and `return503OnClosing` is `false`. No contract lists 503.
- Once a stop starts, the last reply that each socket owes carries `Connection: close`. An earlier pipelined reply does not, because it would drop the replies behind it (security finding S-003).
- The rule tracks open replies per socket. A socket that closes takes its replies off the list, even if Node never sent them (S-002).
- When no request has been open for 250 ms, the service closes every remaining socket.
- After 8 s, the service closes every socket, whatever it carries. A trace flush of 2 s then still fits before a `SIGKILL` at 10 s, unless the service has other work to end.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Set `requestTimeout` with `throwOnRequestTimeout` | One client option | It bounds a try, not a call, and misses a stalled body | A stalled body would still stop the poll loop |
| Turn off the SDK retries as ADR-0038 does for Svix | One try is easier to bound | A brief SQS fault costs a 1 s wait and a log line | The signal bounds all tries together |
| Exit at once on a stop | Fastest stop | A batch in hand loses its deletes, so SQS sends each message again | The batch ends in bounded calls |
| Set `forceCloseConnections: true` | One option | The test lost the reply in flight | The design keeps that reply |
| Lower the keep-alive limit to 1 s | One option | A silent socket still holds the stop, and each client reconnects more often | It misses one case and costs every client |
| Put the stop rule in one shared package | One copy | A new workspace and a new import in six services | ADR-0032 keeps one copy per service |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | A signal and a limit on each SQS call, an abort on stop, and the stop rule |
| core-api | The stop rule |
| partner-portal | The stop rule |
| partner-receiver | The stop rule |
| partner-bff | The stop rule |
| partner-site | The stop rule |

## Consequences

**Positive:**
- A hung SQS shows in the log within the limit, and polling goes on.
- A service with no open request and no other work closes in under 2 s, whatever sockets its clients hold. A trace flush can add 2 s if the collector is down.
- A reply in flight still reaches its client.

**Negative:**
- Six copies of the stop rule need to stay in step.
- A batch in hand with a hung SQS makes each delete wait 5 s. Ten deletes can hold a stop for 50 s.
- An aborted receive can use up one of the 5 receives that SQS allows before the dead-letter queue.

**Risks:**
- A request that never ends its body holds the stop for 8 s. The outbox drain in `core-api` can then take 2 s, and an open undo in the portal 1 s. With a trace flush of 2 s, that stop can pass 10 s.
- `HOST=localhost` can bind a second address. Fastify does not wait for a reply in flight on that second one.

## Related ADRs

- ADR-0013 - extends
- ADR-0010 - related-to
- ADR-0032 - related-to
- ADR-0038 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
