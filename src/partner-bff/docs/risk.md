# partner-bff: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The read token reaches a log line or a BFF reply (R-001) | low | high | The token goes only into the receiver call. Fastify redacts `authorization`. An upstream fault logs the operation and a fixed reason only. Unit and system tests check replies and logs |
| The BFF has no user sign-in, so any local caller reads the events (R-005) | medium | medium | The BFF binds to `127.0.0.1` by default and allows one CORS origin (ADR-0023). Loopback is the only safe bind |
| The summary reads `stats` from one list call, so a wrong count goes unseen (R-010) | low | low | The BFF answers 502 for `stats` outside the receiver contract. Receiver tests check the counts |
