# partner-bff: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The read token reaches a log line or a BFF reply (R-001) | low | high | The token goes only into the receiver call. Fastify redacts `authorization`. An upstream fault logs the operation and a fixed reason only. Unit and system tests check replies and logs |
| The sign-in token leaks, so its holder reads the partner's events (0000058 A-002) | medium | medium | The BFF binds to `127.0.0.1` by default. The log redacts the token. A bind beyond loopback needs TLS (ADR-0047) |
| A web page on any site sends 600 requests a minute from a user's browser, so that user gets 429 (0000058 S-002) | low | medium | Accepted. The page reads nothing, and the user waits at most a minute after it stops. Backlog 0000042 holds a fix |
| The allowlist misses a real host name (0000058 R-003) | medium | medium | The 421 names the cause, and `BFF_ALLOWED_HOSTS` adds names |
| The summary reads `stats` from one list call, so a wrong count goes unseen (R-010) | low | low | The BFF answers 502 for `stats` outside the receiver contract. Receiver tests check the counts |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| A running set-up holds a setting that the new checks refuse (0000051 R-007) | low | medium | The start error names the variable and never its value. Each token the Mac guide makes passes the check |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| Callers behind one shared address or proxy share a count, so one of them can lock out the rest (0000057 R-001) | low | medium | `TRUSTED_PROXY_ADDRESSES` names the proxies whose `X-Forwarded-For` the service believes, so each caller has its own count (ADR-0060). Callers behind one office address still share a count, and the operator can raise the limit |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |

The R-numbers with no feature number come from feature 0000023. Rows marked 0000051 come from feature 0000051-test-round-5.
