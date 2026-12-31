# core-api: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The routes drift from `openapi.yaml` | low | high | The parity test and the response validation in tests |
| A timing leak in the key check | low | medium | SHA-256 digests compared with `crypto.timingSafeEqual` |
| A restart loses all data | high | low | Accepted. The north star allows in-memory data |
| An order total passes `Number.MAX_SAFE_INTEGER` | low | medium | Caps on line count and quantity, a total check that returns 422, and the `Money.amount` maximum in the contract (M-004) |
| Customer emails reach the logs | low | medium | The logger records no request bodies. A unit test checks the log of a customer create |
| A reference check and its write interleave | low | low | No `await` sits between a check and its write |
| A power loss loses the last lines of the outbox file (0000060 R-001) | low | medium | Accepted. It also loses all other `core-api` data (ADR-0004, ADR-0048) |
| Another user on the host reads names and emails from the outbox file (0000060 R-004) | low | high | Mode 0600, and the file empties when no event waits |
| A missing bus blocks the queue until an operator repairs it (0000060 R-006) | medium | medium | Each failed call logs a line. Past 10,000 events the oldest drops |
| The local fake drifts from the real `PutEvents` protocol (R-002) | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check in `docs/mac-run-guide.md` runs against a real bus |
| An event body with a customer name or email reaches the logs (R-003) | low | medium | The drainer logs ids, types, and counts only. A unit test reads the log stream |
| An event schema drifts from the response shape in `openapi.yaml` (R-004) | medium | high | A unit test validates each emitted event. The system test validates each `Detail` at the fake |
| An AWS credential lands in the repo or the test config (R-005) | low | high | The SDK default chain reads credentials on the Mac only. Tests use the dummy pair `test` and `test` against the fake. The P3 secret scan runs on the diff |
| The SDK refuses to run in CI without credentials or a region (R-006) | medium | low | The Playwright config sets dummy static credentials and `eu-west-2` for the server process only |
| A slow or hung EventBridge call stalls the drainer, so the outbox grows (R-007) | low | medium | Each call has a 5 s timeout. The outbox holds at most 10,000 events and logs a drop of the oldest at error level |
| The id hook misses an id field, so one route still compares by case (0000047 R-002) | medium | low | REQ-1101 tests a path id and the body ids. `src/ids.ts` lists each id field |
| The size split changes event order across batches (0000047 R-005) | low | low | The drainer closes a batch before the entry that would pass a limit, so the queue keeps write order. A partial failure retries only the failed entries, and a retried entry may arrive after later entries. EventBridge keeps no order, and each event carries its write time in `occurredAt` (ADR-0035). REQ-1102 AC-2 checks batch order |
| AWS counts a `PutEvents` entry differently from `entrySize` (0000047 A-001) | medium | low | A refused batch retries. The Mac bus check runs against a real bus |
| A client that sends `limit=1e1` or `offset=0x10` now gets 400 (0000048 R-004) | low | low | Accepted. The contract sets whole numbers, and the 400 names the field (ADR-0034) |
| An event near 256 KB drops with no delivery where it once sent (0000048 R-005) | low | medium | AWS refuses such an entry anyway. The error line names the event id, type, and size |
| The drop check counts an entry in a different way from the batch split (0000048 R-006) | low | low | Both use `entrySize`. REQ-1202 AC-3 sends an entry of exactly 262,144 bytes |
| A client sends JSON with `charset=utf8` or a quoted charset and now gets 400 (0000050 R-003) | low | low | The parser accepts both spellings in any case and strips quotes. REQ-1401 AC-1 checks `utf8` |
| A launcher passes `PORT=0` or an empty `PORT` and expects a random port (0000050 R-004) | low | medium | An empty value takes the default 3000. `PORT=0` stops the start with a named line |
| The early 404 hook lets an unknown `/api/v1/` path skip 401 (0000050 R-005) | low | medium | The hook comes after the key hook. REQ-1401 AC-2 checks 401 for an unknown path with no key |
| A client that sends a `urn:uuid:` id now gets 400 (ADR-0043) | low | low | Accepted. The contract names a plain UUID, and the 400 names the field |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| Callers behind one shared address or proxy share a count, so one of them can lock out the rest (0000057 R-001) | low | medium | `TRUSTED_PROXY_ADDRESSES` names the proxies whose `X-Forwarded-For` the service believes, so each caller has its own count (ADR-0060). Callers behind one office address still share a count, and the operator can raise the limit |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |

The R-numbers marked R-001 to R-007 come from the risk register of feature 0000020-eventbridge-api-events. Rows marked 0000047 come from feature 0000047-test-round-1. Rows marked 0000048 come from feature 0000048-test-round-2. Rows marked 0000050 come from feature 0000050-test-round-4. Rows marked 0000051 come from feature 0000051-test-round-5.
| A route forgets the partner check and shows a foreign record (0000063) | low | high | REQ-2202 runs each customer and order route with a foreign id and compares the reply with the one for an unknown id |
| A partner key leaks (0000063) | low | medium | It reaches one partner only. The operator removes it from `CORE_API_PARTNER_KEYS` and restarts |
| One partner fills the memory or the outbox that every partner shares (0000063 S-001, S-002) | low | high | Each partner has a record limit. A full outbox drops the events of its largest owner first |
| Partners behind one proxy share the wrong-key count, so one can lock out the rest (0000063 S-009) | medium | medium | The operator lists the proxy in `TRUSTED_PROXY_ADDRESSES` (ADR-0060). Partners behind one office address still share the count |
