# partner-site: purpose

`partner-site` serves one partner's page. The page reads that partner's `partner-bff` from the browser and shows the webhooks that arrived. Each partner runs one site beside its BFF (ADR-0020). The site owns no data and serves no secret (ADR-0024).

## Responsible for

- Serving the page at `/` and its script at `/app.js` with the page policy.
- Serving `/config.json` with the BFF origin and the 11 event types from `api-events`.
- Asking for the sign-in token, holding it in memory only, and sending it to the BFF alone (ADR-0046).
- Showing the summary, the newest-first list, the type filter, the older page, the detail, and the refresh control.
- Showing the loading, empty, and error states.
- Writing every BFF value with `textContent` or `value`, never with `innerHTML`.
- Sending `x-content-type-options: nosniff` on every reply.
- Serving the contract and `GET /health`.
- Reading the settings, and stopping the start on a bad value.
- Starting tracing as `partner-site` through the `tracing` package, with one server span per request (ADR-0026).

## Not responsible for

- Reading the receiver and serving webhook views. `partner-bff` owns that.
- Checking and keeping deliveries. `partner-receiver` owns that.
- The event schemas. `api-events` owns them.
- Checking the sign-in token. `partner-bff` owns that.
- Live updates.
