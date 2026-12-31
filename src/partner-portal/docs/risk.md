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
| A DNS name changes to a private address after the host check (0000048 R-001, 0000062 R-001) | medium | medium | The portal checks each address at registration (ADR-0050). The Svix default subnet blocklist refuses private addresses at send time |
| A run registers a loopback endpoint with `PORTAL_ALLOW_PRIVATE_HOSTS` off and gets 400 (0000048 R-002, 0000062 R-002) | low | medium | Every Playwright config, the end-to-end support file, and the Mac guide turn both switches on |
| A deploy turns `PORTAL_ALLOW_PRIVATE_HOSTS` on and so loses the private host check (0000048 R-003) | low | medium | `PORTAL_ALLOW_HTTP` alone keeps the check. The contract marks the switch as local only |
| A router error reply or log line echoes the raw path (0000048 R-007) | low | medium | The handler sends a fixed message and logs the error code only. REQ-1204 tests check the reply and the log |
| A metadata restore also fails after a failed header write, so the view shows the new auth type while Svix sends the old header (0000049 R-004) | low | medium | The portal logs `webhook service undo failed` with the operation, the Svix status, and the partner id. The partner can repeat the change |
| An application delete also fails after a failed onboarding, so a pending partner stays listed (0000049 R-005) | low | low | The log line names the step. The pending partner holds no valid token, so it cannot act |
| Svix refuses a header name outside the probe list, so the partner still gets 502 (0000049 R-006) | medium | low | Accepted. The probe tested about 100 names in common use (ADR-0036) |
| A portal write that meets a brief Svix fault returns 502 where a retry might have passed (0000050 R-002) | medium | low | The partner sees 502 and can repeat the call. The portal undo rule still holds (ADR-0036, ADR-0038) |
| The undo deletes an endpoint that another request made (0000051 R-002) | low | high | It deletes by a random `uid` that one request sent once. REQ-1506 AC-1 holds an older endpoint with the same URL |
| Svix applies a create after the last undo try, so a leftover stays (0000051 R-003) | low | medium | Accepted. One `webhook service create unconfirmed` warning names the operation, and the partner for an endpoint |
| A start error, an undo line, or a raw reply holds a secret or request bytes (0000051 R-008) | low | high | Each text is fixed. REQ-1503, REQ-1504, and REQ-1506 assert it with a marker value |
| A long Svix outage makes each failed create add up to 4 delete calls (0000051 R-010) | medium | low | Accepted. Each call takes at most 5 s, and no try starts more than about 15 s after the failure |
| The old token still works after a reissue whose second write failed (0000062 R-004) | low | medium | The reply holds `oldTokenRevoked: false`, and one error line names the partner. The operator reissues again |
| A DNS fault refuses a good URL (0000062 R-003) | low | low | The partner sees 400 for `url` and can repeat the call |
| The undo cap leaves a leftover endpoint during a long outage (0000062 R-005) | low | low | One warning names the partner for each |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| A running set-up holds a setting that the new checks refuse (0000051 R-007) | low | medium | The start error names the variable and never its value. Each token the Mac guide makes passes the check |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| Callers behind one shared address or proxy share a count, so one of them can lock out the rest (0000057 R-001) | low | medium | `TRUSTED_PROXY_ADDRESSES` names the proxies whose `X-Forwarded-For` the service believes, so each caller has its own count (ADR-0060). Callers behind one office address still share a count, and the operator can raise the limit |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |
| The response text shows a partner what a host inside the network answered (0000064 R-001) | low | high | The host check and the Svix subnet blocklist both refuse such a host before each send |
| A partner replays again and again, and slows Svix for all (0000064 R-002) | medium | medium | One replay a minute for each endpoint, five for each partner, and 10 open message reads for each partner |
| A replay to a broken receiver ends the automatic retries of many events (0000064 S-001) | low | high | The portal needs a delivered newest attempt before a replay. A receiver that fails one event type only can still pass |
| A partner takes a test event for a real one (0000064 R-003) | medium | low | Each example has a fixed id and a name that starts with Example |
| A stolen partner token moves an endpoint and reads later events (0000065 R-002) | low | high | The operator reissues the token (ADR-0051). A new URL needs the auth again, so the stored secret stays hidden (ADR-0057) |
| After a turn-on, a partner expects the events that it missed while the endpoint was off (0000065 R-003) | medium | medium | The page, the contract, and `quirks.md` say that those events never arrive |
| The headers change and the URL write fails, so the old URL gets the new secret (0000065 R-004) | low | medium | The same change sent again repairs it. Svix retries each refused delivery |
| Two portal processes change one endpoint at once, so a URL gets the secret of the other change (0000065 S-001) | low | high | The endpoint lock covers one process (ADR-0057). Run one portal process only |

Rows marked 0000048 come from feature 0000048-test-round-2. Rows marked 0000049 come from feature 0000049-test-round-3. Rows marked 0000050 come from feature 0000050-test-round-4. Rows marked 0000051 come from feature 0000051-test-round-5. Rows marked 0000062 come from feature 0000062-portal-endpoint-safety. Rows marked 0000064 come from feature 0000064-delivery-log-and-replay. Rows marked 0000065 come from feature 0000065-endpoint-control. The other R-numbers come from feature 0000022.
