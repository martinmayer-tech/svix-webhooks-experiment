# Dependency Graph

> Living document. Shows how components depend on each other and on services. Update it in place.

Last updated: 0000002-platform-skeleton

```mermaid
flowchart LR
    PT[platform-telemetry] -->|runtime: OTLP HTTP| J[jaeger in local-stack]
    LS[local-stack] --> P[postgres]
    LS --> R[redis]
    LS --> K[kafka]
    LS --> X[svix]
    LS --> J
    X --> P
    X --> R
```

| Component | Depends on | Kind |
|-----------|-----------|------|
| platform-telemetry | Jaeger from local-stack | runtime, optional |
| local-stack | none | none |

Per-component detail: [platform-telemetry](../src/platform-telemetry/docs/dependencies.md), [local-stack](../src/local-stack/docs/dependencies.md).
