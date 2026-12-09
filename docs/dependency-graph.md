# Dependency Graph

> This doc shows which component calls which. Each component's `docs/dependencies.md` holds the detail.

## Graph

```mermaid
flowchart LR
    P[Partner client] --> C[core-api]
    C --> A[api-events]
    C --> E[Amazon EventBridge]
```

## Edges

| From | To | Method | Contract |
|------|----|--------|----------|
| Partner client | core-api | REST | `src/core-api/openapi.yaml` |
| core-api | api-events | Import | The event schemas and types in `src/api-events/schemas/` |
| core-api | Amazon EventBridge | `PutEvents` over HTTPS | Source `core-api`, one detail type for each event type |
