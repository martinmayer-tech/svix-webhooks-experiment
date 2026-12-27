# partner-bff: purpose

`partner-bff` reads one partner's receiver and serves webhook views and a summary for a site. Each partner runs one BFF (ADR-0020). The BFF owns no data. It reads events only through the receiver read API (ADR-0021).

## Responsible for

- Serving webhook views. A view is the stored event plus `resource`, `action`, and `subjectId`.
- Serving a summary with `total`, a count per event type, and `lastReceivedAt` from one receiver call (ADR-0021).
- Checking the list query before the receiver call. Each request makes at most one receiver call.
- Answering 502 `UPSTREAM_ERROR` with a fixed message when the receiver fails, replies outside its contract, or takes over 2 s.
- Checking the sign-in token on each `/v1` route, and refusing a host name off the allowlist (ADR-0046).
- Sending the read token only to the receiver, and allowing one CORS origin (ADR-0023).
- Serving the contract and `GET /health`.
- Reading the settings, and stopping the start on a bad value.
- Starting tracing as `partner-bff` through the `tracing` package, with one server span per request and a client span with `traceparent` for each receiver call (ADR-0026).

## Not responsible for

- Checking and keeping deliveries. `partner-receiver` owns that.
- The event schemas. `api-events` owns them.
- The partner site and its sign-in form. `partner-site` owns them.
- Named users. One token serves everyone at the partner.
