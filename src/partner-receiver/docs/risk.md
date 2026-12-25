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

Rows marked 0000049 come from feature 0000049-test-round-3. The other R-numbers come from feature 0000023.
