# webhook-dispatcher: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The SQS fake drifts from the real protocol (R-001) | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check runs against a real queue |
| Svix server starts slowly or fails in CI (R-002) | medium | low | A pinned image and a health wait before the tests |
| A payload reaches the logs (R-003) | low | medium | The consumer logs ids, types, and counts only. A unit test reads the log stream |
| The Svix token or JWT secret lands in the repo or a log (R-004) | low | high | Tests sign a token from a secret made per run. Settings errors name the variable only |
| A failure for one application resends a catalogue event to every application (R-005) | medium | low | Svix refuses a repeat `eventId` with 409, and the sender then checks the message |
| A poison message cycles until the redrive policy moves it (R-006) | low | low | SQS moves it to the dead-letter queue after 5 tries on the Mac and 20 on AWS |
| The application list grows with partner count (R-007) | low | low | 200 applications list in 11 ms. `docs/quirks.md` holds the delay by partner count (ADR-0049) |
| Events times partners pass the rate of the Svix server, so webhooks arrive late (0000061 A-001) | medium | medium | A load spec proves 100 partners at 5 events a second. The queue keeps each event |
| 32 calls in flight slow a small Svix server (0000061 R-003) | low | medium | `SVIX_MAX_IN_FLIGHT` goes down to 1 |
| With no SDK retries, a brief Svix fault delays a delivery by one SQS visibility timeout (0000050 R-001) | medium | low | Each message keeps its event id, so a redelivery creates no second message (ADR-0014). ADR-0038 records the trade |
| The 404 hook ends the request before the tracing plugin starts its span (0000050 R-006) | low | low | The hook sits in the routes scope after `tracingPlugin`. The REQ-1204 span test still passes |
| A receive limit at or below the long poll fails every quiet poll (0000051 R-001) | low | high | The limit is the poll time plus 5 s. REQ-1502 AC-1 checks the 25 s value and a quiet poll |
| A batch in hand with a hung SQS holds a stop for up to 50 s (0000051 R-005) | low | medium | Accepted. SQS returns each message and Svix refuses a repeat, so a `SIGKILL` loses no event (ADR-0014) |
| An aborted receive uses one of the 5 receives before the dead-letter queue (0000051 R-006) | low | low | Accepted. Only a stop or a hung call aborts one |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| A running set-up holds a setting that the new checks refuse (0000051 R-007) | low | medium | The start error names the variable and never its value. Each token the Mac guide makes passes the check |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |
| A wrong `partnerId` stops an event (0000063) | low | medium | The event ends in the dead-letter queue, and an error line names its id and type. A partner key sets the id itself, so only an operator can mistype it |
| The check after a 409 resends a message that still waits in a slow Svix queue (0000069 R-001) | medium | low | The `svix-id` stays the same, and the developer page asks each partner to compare it |
| A partner refuses a resend, which Svix does not try again (0000069 R-002) | low | medium | The delivery log shows the failure, and the partner can replay it (ADR-0055) |
