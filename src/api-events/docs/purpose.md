# api-events: purpose

`api-events` defines the 11 API event types. It is a library with no service and no data.

## Responsible for

- One JSON Schema per event type, in `../schemas/`.
- `EVENT_TYPES`, one TypeScript type per event, and the `ApiEvent` union.
- `validateEvent`, which checks an event `Detail` against the schema for its `type`.
- Schema shapes that match the response shapes in `src/core-api/openapi.yaml`.

## Not responsible for

- Building or sending events. `core-api` owns both.
- Svix event type registration and webhook dispatch. A later dispatcher component owns them.
- The EventBridge schema registry.
- Any data store. The library owns no data.
