# partner-receiver: purpose

`partner-receiver` checks and keeps each Svix delivery for one partner endpoint. Each partner runs one receiver (ADR-0020). The receiver owns the received events in a capped memory store (ADR-0021). `partner-bff` reads them through the receiver read API.

## Responsible for

- Checking the endpoint auth header that `RECEIVER_AUTH_TYPE` names, in constant time (ADR-0018, ADR-0022).
- Verifying the Svix signature and timestamp over the raw body with the `svix` SDK `Webhook` class (ADR-0022).
- Answering 204 for a repeat `svix-id` and changing nothing.
- Checking each new message against its `api-events` schema, and answering 400 with the failing paths.
- Keeping at most `RECEIVER_MAX_EVENTS` events in memory. The oldest event leaves first (ADR-0021).
- Serving stored events newest first behind the read token. Each list reply carries counts over the whole store (ADR-0021).
- Serving the contract and `GET /health`.
- Reading the settings, and stopping the start on a bad value.
- Starting tracing as `partner-receiver` through the `tracing` package, with one server span per request. A stored delivery adds `event.id`, `event.type`, and `svix.message.id` (ADR-0026).

## Not responsible for

- Registering endpoints and issuing signing secrets. `partner-portal` and the Svix server own them.
- Delivery and retries. The Svix server owns them.
- The event schemas. `api-events` owns them.
- Webhook views and the summary for a site. `partner-bff` owns them.
- The partner site and rate limiting.
