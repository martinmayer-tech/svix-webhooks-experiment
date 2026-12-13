# Dependency Graph

> This doc shows which component calls which. Each component's `docs/dependencies.md` holds the detail.

## Graph

```mermaid
flowchart LR
    P[Partner client] --> C[core-api]
    C --> A[api-events]
    C --> E[Amazon EventBridge]
    E --> Q[Amazon SQS]
    D[webhook-dispatcher] --> Q
    D --> A
    D --> S[Svix server]
    O[Operator or partner] --> W[partner-portal]
    W --> A
    W --> S
```

## Edges

| From | To | Method | Contract |
|------|----|--------|----------|
| Partner client | core-api | REST | `src/core-api/openapi.yaml` |
| core-api | api-events | Import | The event schemas and types in `src/api-events/schemas/` |
| core-api | Amazon EventBridge | `PutEvents` over HTTPS | Source `core-api`, one detail type for each event type |
| Amazon EventBridge | Amazon SQS | Rule with source `core-api` | The rule targets the dispatch queue, which has a dead-letter queue |
| webhook-dispatcher | Amazon SQS | `ReceiveMessage` and `DeleteMessage` over HTTPS | EventBridge events with source `core-api` |
| webhook-dispatcher | api-events | Import | `EVENT_TYPES`, `loadSchema`, and `validateEvent` |
| webhook-dispatcher | Svix server | Svix SDK over HTTP | Event type upsert, application list, and message create |
| Operator or partner | partner-portal | REST and the portal page | `src/partner-portal/openapi.yaml` |
| partner-portal | api-events | Import | `EVENT_TYPES` |
| partner-portal | Svix server | Svix SDK over HTTP | Application, endpoint, header, and secret calls |
