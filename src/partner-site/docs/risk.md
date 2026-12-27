# partner-site: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| Markup in an event value runs as script in the page (R-001) | low | high | The script writes values with `textContent` or `value` only. The page policy blocks inline script. A system test sends markup |
| A read token or signing secret reaches the page (R-002) | low | high | The site serves no secret. A system test scans the site replies and the page requests |
| `SITE_BFF_URL` and `BFF_ALLOWED_ORIGIN` drift apart, so CORS blocks every page call (R-003) | medium | medium | The tests and the Mac guide set both from one value. The page shows the error state on a CORS refusal |
| A late reply shows data after a sign-out (0000058 R-002) | low | high | Sign-out moves every request counter on. A system test holds a reply over a sign-out |
| A person uses a screen that someone left signed in (0000058 A-001) | medium | medium | **Sign out** clears the page. A reload signs out too |
| A stale reply overwrites a newer one after fast clicks (R-006) | medium | low | The page drops a reply whose request is no longer the latest |
| An operator binds the site beyond loopback (R-007) | low | medium | `HOST` defaults to `127.0.0.1`. Any address beyond loopback needs TLS (ADR-0047) |
| The page drops a late summary failure, so old numbers stay on show with no error (REQ-1507) | low | low | Accepted. The alternative clears a newer list. The next **Refresh** reads the summary again |
| The stop rule closes a socket before its reply leaves the process (0000051 R-004) | low | medium | The rule waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop |
| A running set-up holds a `HOST` that the new check refuses (0000051 R-007) | low | medium | The start error names the variable and never its value. The Mac guide keeps the default `HOST` for the site |
| `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one (0000051 R-013) | low | low | Accepted. The default is `127.0.0.1`, which binds one address |
| A certificate expires while the service runs, so each client refuses it (0000059) | medium | high | The log names the expiry at each load. `SIGHUP` loads the renewed files with no restart |

The R-numbers with no feature number come from feature 0000041. Rows marked 0000051 come from feature 0000051-test-round-5.
