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
