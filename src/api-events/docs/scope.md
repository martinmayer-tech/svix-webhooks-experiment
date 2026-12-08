# api-events: scope

## In scope

- The 11 event schemas, their TypeScript types, `EVENT_TYPES`, and `validateEvent`.
- The event envelope: `id`, `type`, `occurredAt`, and `data`.

## Out of scope

- Building events and the outbox. `core-api` owns them.
- Svix and the dispatcher, which roadmap row 4 adds.
- The EventBridge schema registry.
- Any database.

## Deferred

Nothing.
