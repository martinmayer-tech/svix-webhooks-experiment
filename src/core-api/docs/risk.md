# core-api: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The routes drift from `openapi.yaml` | low | high | The parity test and the response validation in tests |
| A timing leak in the key check | low | medium | SHA-256 digests compared with `crypto.timingSafeEqual` |
| A restart loses all data | high | low | Accepted. The north star allows in-memory data |
| An order total passes `Number.MAX_SAFE_INTEGER` | low | medium | Caps on line count and quantity, and a total check that returns 422 |
| Customer emails reach the logs | low | medium | The logger records no request bodies. A unit test checks the log of a customer create |
| A reference check and its write interleave | low | low | No `await` sits between a check and its write |
| A process exit or crash loses the events in the outbox (R-001) | medium | medium | `app.close()` drains once with a 2 s limit. ADR-0010 accepts the loss on a crash for a local proof |
| The local fake drifts from the real `PutEvents` protocol (R-002) | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check in `docs/mac-run-guide.md` runs against a real bus |
| An event body with a customer name or email reaches the logs (R-003) | low | medium | The drainer logs ids, types, and counts only. A unit test reads the log stream |
| An event schema drifts from the response shape in `openapi.yaml` (R-004) | medium | high | A unit test validates each emitted event. The system test validates each `Detail` at the fake |
| An AWS credential lands in the repo or the test config (R-005) | low | high | The SDK default chain reads credentials on the Mac only. Tests use the dummy pair `test` and `test` against the fake. The P3 secret scan runs on the diff |
| The SDK refuses to run in CI without credentials or a region (R-006) | medium | low | The Playwright config sets dummy static credentials and `eu-west-2` for the server process only |
| A slow or hung EventBridge call stalls the drainer, so the outbox grows (R-007) | low | medium | Each call has a 5 s timeout. The outbox holds at most 10,000 events and logs a drop of the oldest at error level |

The R-numbers in the last seven rows come from the risk register of feature 0000020-eventbridge-api-events.
