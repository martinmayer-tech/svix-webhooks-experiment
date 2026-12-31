# partner-receiver: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| A signing secret, auth value, or read token reaches a log line (R-001) | low | high | Fastify redacts the auth and signature headers. A request log line holds only the method and the route. Unit tests read the log stream |
| A forged delivery passes the checks and lands in the store (R-002) | low | high | The fixed check order from ADR-0022. Unit tests cover each check and the order |
| Auth or read token checks leak timing (R-003) | low | medium | The receiver compares SHA-256 digests with `timingSafeEqual` |
| An unbounded store exhausts memory (R-004) | medium | medium | `RECEIVER_MAX_EVENTS` caps the store, and the oldest event leaves first |
| A body parser changes the bytes before `Webhook.verify` reads them (R-007) | medium | high | The receiver keeps every body as raw text. Unit tests sign and send real bytes |
| A cap eviction drops a `svix-id`, so a late retry lands again (R-008) | low | low | Accepted for a proof. The default cap of 1000 outlasts the retry window of a test run |
| A restart empties the store (R-009) | medium | low | Svix keeps each message and can resend it |
| The secret check or its error echoes part of the signing secret (0000049 R-007) | low | high | The message is fixed text. REQ-1303 AC-1 asserts that no message holds the refused body |
| The SDK decoder refuses a secret that Svix issues (0000049 R-008) | low | medium | The check calls the same decoder the receiver uses to verify. Svix issues standard base64 keys of 24 bytes, the minimum the check takes |
| The timestamp check refuses a real Svix delivery (0000049 R-009) | low | medium | Svix sends whole seconds as digits. The end-to-end suite delivers through real Svix |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| A running set-up holds a setting that the new checks refuse (0000051 R-007) | low | medium | The start error names the variable and never its value. Each token the Mac guide makes passes the check |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| Callers behind one shared address or proxy share a count, so one of them can lock out the rest (0000057 R-001) | low | medium | `TRUSTED_PROXY_ADDRESSES` names the proxies whose `X-Forwarded-For` the service believes, so each caller has its own count (ADR-0060). Callers behind one office address still share a count, and the operator can raise the limit |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |

Rows marked 0000049 come from feature 0000049-test-round-3. Rows marked 0000051 come from feature 0000051-test-round-5. The other R-numbers come from feature 0000023.
