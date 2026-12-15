---
title: "Verification Report - 0000041-partner-site"
summary: "Each acceptance criterion checked against a running site, receiver, and BFF in Chromium, and the Mac guide steps under Docker Compose."
---
# Verification Report - 0000041-partner-site

## What ran

- The site through `node --import tsx src/server.ts`, on port 3511 for the header checks and on 3520 for the page checks.
- A receiver on 3320 with auth `none`, and a BFF on 3420 with `BFF_ALLOWED_ORIGIN=http://127.0.0.1:3520`. Each had a random signing secret and read token.
- A Node script signed deliveries in the Svix v1 scheme and sent them straight to the receiver. A Playwright script drove Chromium through the page.
- `curl` sent the header and settings checks.
- For the Mac guide, one bash script ran the "Partner receiver and BFF check" and then the "Partner site check". It used Docker Compose, the portal, and a real Svix delivery. Chromium stood in for Safari and Chrome.
- The agent stopped every process and removed every container it started for the checks. It then restarted its own Svix and Postgres containers.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-601 AC-1 valid settings and health | HTTP API | verified | The site started with `SITE_BFF_URL` alone. `GET /health` returned 200 `{"status":"ok"}` |
| REQ-601 AC-2 bad settings | CLI | verified | A URL with a path and a missing variable each stopped the start with exit 1. Each message named `SITE_BFF_URL` |
| Brief AC-2, REQ-601 AC-3 page policy and config | HTTP API | verified | `/` and `/app.js` returned `default-src 'self'; connect-src 'self' http://127.0.0.1:3400; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. A 404 still carried `nosniff`. `/config.json` returned the BFF origin and 11 event types |
| Brief AC-3, REQ-602 AC-1 summary | Web UI | verified | After 23 deliveries, the summary showed 23. In the guide run it showed `1` and `product.created: 1` |
| REQ-602 AC-2 newest first | Web UI | verified | The first page held 20 rows. In the guide run, the row read type `product.created`, resource `product`, and action `created` |
| REQ-602 AC-3 refresh | Web UI | verified | **Refresh** read the new deliveries and kept the selected type |
| Brief AC-4, REQ-603 AC-1 type filter | Web UI | verified | `product.created` listed 20 rows of that type only. `order.created` listed none and showed `No webhooks yet.` |
| REQ-603 AC-2 older page | Web UI | verified | **Older page** replaced the 20 rows with the 3 oldest and then hid itself |
| REQ-603 AC-3 open one webhook | Web UI | verified | **Open** showed the id and indented JSON. In the guide run the payload held `"name": "Check product"` |
| Brief AC-5, REQ-604 AC-1 empty store | Web UI | verified | An empty store showed `No webhooks yet.`, a total of 0, and `Never` |
| REQ-604 AC-2 BFF failure | Web UI | verified | With the BFF stopped, **Refresh** showed `The webhook service is not reachable.`, no rows, and an empty total |
| REQ-604 AC-3 loading and recovery | Web UI | verified | A held list call showed `Loading webhooks.`. After the BFF restarted, **Refresh** showed 20 rows |
| Brief AC-7, REQ-605 AC-1 real services | Web UI | verified | The page read a real BFF over a real receiver in Chromium. The console held no CSP violation |
| Brief AC-6, REQ-605 AC-2 markup as text | Web UI | verified | A product name of `<img src=x onerror=…><script>…</script>` showed as literal text. The page held 0 `img` elements, and `window.__xss` stayed undefined |
| Brief AC-8, REQ-605 AC-3 page load | System test run | verified | The clean clone run measured a page load p95 of 47 ms over 20 loads with 1000 events, under the 1 s target |
| Brief AC-9, REQ-606 AC-1 guide section | CLI | verified | Each site set-up and run step printed its stated output. The config held `bffUrl` `http://127.0.0.1:3400`. The summary call carried `access-control-allow-origin: http://127.0.0.1:3500` |
| REQ-606 AC-2 browser check | Web UI | verified | In Chromium the page showed the delivered `product.created` row and its payload. After the BFF stopped, **Refresh** showed the error state. Logs held no secret |

## Not verifiable

- Safari and Chrome on a Mac did not run the guide. Chromium on Linux did. The REQ-606 browser check rests on Chromium here.

## Limits of this run

- The script first ran the guide without job control. `kill %3` then reached only the `npm` process, so the old BFF kept port 3400. With `set -m`, as in an interactive terminal, `kill` stopped the whole job, and the check passed. This run did not observe zsh job control on a Mac.
- Docker Engine on Linux ran Compose, not Docker Desktop on a Mac.
