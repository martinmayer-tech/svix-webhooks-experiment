# core-api: quirks

## Version holds

ADR-0006 holds three dev dependencies below their latest major.

| Library | Held at | Latest | Why | What lifts the hold |
|---------|---------|--------|-----|---------------------|
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 8.75.0 needs a version below 6.1.0 | A `typescript-eslint` release that supports TypeScript 7 |
| `@playwright/test` | 1.63.0 | 1.65.2 | The cloud session's browser build matches 1.63.0 | A session image with a newer browser build |
| `@types/node` | 22.20.7 | 26.6.11 | The runtime is Node 22 | A move to a newer Node runtime |

## Avoid-list exception: `ajv`

The TypeScript library standard lists `ajv` used directly as "avoid", and prefers `zod`.

- **Library and version:** `ajv` 8.20.0 with `ajv-formats` 3.0.1.
- **Why no alternative exists:** the schemas come from `openapi.yaml`, which holds JSON Schema (ADR-0003). `zod` builds schemas in TypeScript and doesn't validate a JSON Schema document. Fastify validates with `ajv` already. `src/validator.ts` only needs a second `ajv` instance, so that bodies skip type coercion.
- **What triggers a re-evaluation:** a Fastify release that sets coercion per request part, or a move away from a contract-first schema source.

## Id case

The contract's `format: uuid` accepts an uppercase UUID. The stores compare ids by case, and `core-api` returns lowercase ids. A path with the uppercase form of a stored id gets 404. A request body with that form gets 422 `REFERENCE_NOT_FOUND`. Backlog 0000031 holds the fix.

## Empty JSON body

A call with `content-type: application/json` and an empty body gets 400 `VALIDATION_ERROR`. Fastify's JSON parser rejects the empty body. Send no content type on a `DELETE`. Backlog 0000033 holds the fix.

## At-least-once event delivery

The drainer sends each event at least once (ADR-0010). A consumer can see one event twice. This happens when `PutEvents` accepts an entry but the response fails, or when a retry follows a thrown call that reached the bus. Every event carries a new UUID in `Detail.id`. A consumer drops a repeat by that `id`. The dispatcher in roadmap row 4 must drop repeats this way.

## The SDK makes one attempt

`src/events/client.ts` sets `maxAttempts: 1` on the EventBridge client (ADR-0011). The SDK default of 3 attempts would stack on the drainer retries. The drainer owns every retry, with backoff from 200 ms and a 5 s timeout for each call. A change to the retry count belongs in the drainer.

## Events lost on a crash

The outbox is in memory. A crash or a `SIGKILL` loses the queued events (ADR-0010). `SIGINT` and `SIGTERM` start a clean stop instead. `app.close()` drains once with a 2 s limit, so a clean stop loses nothing in a short queue. Backlog 0000037 holds the durable outbox.

## The publish span covers the outbox wait

The publish span starts when the route enqueues the event, not when `PutEvents` runs. Its length is the time in the outbox plus the call. A retried entry keeps the header of its first try, so every try stays in one trace.
