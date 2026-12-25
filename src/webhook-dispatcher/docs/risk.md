# webhook-dispatcher: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The SQS fake drifts from the real protocol (R-001) | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check runs against a real queue |
| Svix server starts slowly or fails in CI (R-002) | medium | low | A pinned image and a health wait before the tests |
| A payload reaches the logs (R-003) | low | medium | The consumer logs ids, types, and counts only. A unit test reads the log stream |
| The Svix token or JWT secret lands in the repo or a log (R-004) | low | high | Tests sign a token from a secret made per run. Settings errors name the variable only |
| A failure for one application resends the event to every application (R-005) | medium | low | Svix refuses a repeat `eventId` with 409, which the sender counts as sent |
| A poison message cycles until the redrive policy moves it (R-006) | low | low | The consumer deletes a body that fails its schema. The Mac guide sets `maxReceiveCount` 5 |
| The application list grows with partner count (R-007) | low | low | The sender keeps at most 8 calls in flight, so the delay stays flat for a proof-sized partner count. A later row can cache the list |
| With no SDK retries, a brief Svix fault delays a delivery by one SQS visibility timeout (0000050 R-001) | medium | low | Each message keeps its idempotency key, so a redelivery never sends twice (ADR-0014). ADR-0038 records the trade |
| The 404 hook ends the request before the tracing plugin starts its span (0000050 R-006) | low | low | The hook sits in the routes scope after `tracingPlugin`. The REQ-1204 span test still passes |
