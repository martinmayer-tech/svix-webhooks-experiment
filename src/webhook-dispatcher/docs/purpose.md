# webhook-dispatcher: purpose

`webhook-dispatcher` moves each `core-api` event from an SQS queue into Svix. It is a service with no data of its own.

## Responsible for

- Creating or updating the 11 event types in Svix at start, each with its JSON Schema (ADR-0014).
- Long-polling the dispatch queue and checking each EventBridge event against `api-events` (ADR-0013).
- Creating one Svix message for a customer or order event, in the application of its partner.
- Creating one Svix message per application for a product or category event.
- Setting `eventId` to `detail.id` in each message.
- Deleting a queue message only after every send succeeds.
- Reading the SQS and Svix settings, and stopping the start on a bad value (ADR-0013, ADR-0015).
- Serving `GET /health`.
- Starting tracing as `webhook-dispatcher`, with one process span per event under the SQS `AWSTraceHeader` and a client span per Svix call (ADR-0026).

## Not responsible for

- Creating partner applications and endpoints. A later `partner-portal` component owns them.
- Publishing events. `core-api` owns them.
- The event schemas. `api-events` owns them.
- Delivery and retries to partner endpoints. The Svix server owns them.
- Creating the SQS queue and the EventBridge rule. The Mac guide holds the AWS CLI steps.
