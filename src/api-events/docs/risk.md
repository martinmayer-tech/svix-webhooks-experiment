# api-events: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| An event schema drifts from the response shape in `openapi.yaml` (R-004) | medium | high | A `core-api` unit test validates each emitted event. The system test validates each `Detail` at the fake |
| A resource change in `openapi.yaml` needs a matching schema change (ADR-0009) | medium | medium | The breaking change policy requires an ADR. The emission test fails on a mismatch |
| The hand-written types drift from the schemas | low | low | The unit tests check one sample for each type against its schema, and the emission tests check real events |
| Another publisher sends an event with a `urn:uuid:` id, and the dispatcher refuses it (ADR-0043) | low | low | Accepted. `core-api` is the only publisher, and it makes plain ids. The error line names the message id |
| The two copies of the `uuid` pattern drift apart | low | medium | `core-api` and `api-events` each test a prefixed id. REQ-1501 covers both |
