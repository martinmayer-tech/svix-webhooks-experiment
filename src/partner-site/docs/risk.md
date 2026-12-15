# partner-site: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| Markup in an event value runs as script in the page (R-001) | low | high | The script writes values with `textContent` or `value` only. The page policy blocks inline script. A system test sends markup |
| A read token or signing secret reaches the page (R-002) | low | high | The site holds no secret, and the page sends no credentials. A system test scans the site replies and the page requests |
| `SITE_BFF_URL` and `BFF_ALLOWED_ORIGIN` drift apart, so CORS blocks every page call (R-003) | medium | medium | The tests and the Mac guide set both from one value. The page shows the error state on a CORS refusal |
| A stale reply overwrites a newer one after fast clicks (R-006) | medium | low | The page drops a reply whose request is no longer the latest |
| An operator binds the site beyond loopback (R-007) | low | medium | `HOST` defaults to `127.0.0.1`. Loopback is the only safe bind |
