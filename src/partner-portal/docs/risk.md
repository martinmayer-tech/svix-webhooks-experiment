# partner-portal: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| A partner token or auth secret reaches a log line or a response body (R-001) | low | high | Fastify redacts `authorization`. Views come from metadata only. Unit and system tests check both |
| A partner reaches another partner's endpoint (R-002) | low | high | Every Svix call uses the application id from the checked token. A foreign id gets 404 |
| Token checks leak timing (R-003) | low | medium | The portal compares SHA-256 digests with `timingSafeEqual` |
| CI cannot reach the test receiver from Svix (R-004) | medium | medium | Svix runs on the host network with a loopback allowlist (ADR-0019) |
| A header write fails after the endpoint create (R-005) | low | medium | The endpoint starts disabled. The portal deletes it and returns 502. A failed delete leaves it disabled |
| A test allowlist reaches production (R-006) | low | high | Only tests and the Mac guide set it. The guide marks it as test-only |
| The page runs injected script from an endpoint URL or description (R-007) | low | medium | The page sets text with `textContent`. The policy blocks inline script |
| Partner listing grows with every Svix application (R-008) | low | low | Accepted for a proof |
| A custom key header value is readable through the Svix API (R-009) | medium | medium | A probe showed that Svix masks only `Authorization` and `X-Api-Key`. The portal never returns a header value. The Svix token stays an operator secret |
| A DNS name that resolves to a private address still passes the host check (0000048 R-001) | medium | medium | Accepted. The Svix default subnet blocklist refuses private addresses at send time (ADR-0033) |
| A run registers a loopback endpoint with `PORTAL_ALLOW_HTTP` off and now gets 400 (0000048 R-002) | low | medium | Every Playwright config and the end-to-end support file turn the switch on |
| A deploy turns `PORTAL_ALLOW_HTTP` on and so loses the private host check (0000048 R-003) | low | medium | The switch opens both `http` and private hosts. The quirks and contract docs state it. Production keeps the switch off |
| A router error reply or log line echoes the raw path (0000048 R-007) | low | medium | The handler sends a fixed message and logs the error code only. REQ-1204 tests check the reply and the log |

Rows marked 0000048 come from feature 0000048-test-round-2. The other R-numbers come from feature 0000022.
