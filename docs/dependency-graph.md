# Dependency Graph

> This doc shows which component calls which. Each component's `docs/dependencies.md` holds the detail.

## Graph

```mermaid
flowchart LR
    P[Partner client] --> C[core-api]
```

## Edges

| From | To | Method | Contract |
|------|----|--------|----------|
| Partner client | core-api | REST | `src/core-api/openapi.yaml` |
