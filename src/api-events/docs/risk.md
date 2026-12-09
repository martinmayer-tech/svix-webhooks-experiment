# api-events: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| An event schema drifts from the response shape in `openapi.yaml` (R-004) | medium | high | A `core-api` unit test validates each emitted event. The system test validates each `Detail` at the fake |
| A resource change in `openapi.yaml` needs a matching schema change (ADR-0009) | medium | medium | The breaking change policy requires an ADR. The emission test fails on a mismatch |
| The hand-written types drift from the schemas | low | low | The unit tests check one sample for each type against its schema, and the emission tests check real events |
