# partner-bff: purpose

`partner-bff` reads one partner's receiver and serves webhook views and a summary for a site. Each partner runs one BFF (ADR-0020). The BFF owns no data. It reads events only through the receiver read API (ADR-0021).

## Responsible for

- Serving webhook views. A view is the stored event plus `resource`, `action`, and `subjectId`.
- Serving a summary with `total`, a count per event type, and `lastReceivedAt` from one receiver call (ADR-0021).
- Checking the list query before the receiver call. Each request makes at most one receiver call.
- Answering 502 `UPSTREAM_ERROR` with a fixed message when the receiver fails, replies outside its contract, or takes over 2 s.
- Sending the read token only to the receiver, and allowing one CORS origin (ADR-0023).
- Serving the contract and `GET /health`.
- Reading the settings, and stopping the start on a bad value.

## Not responsible for

- Checking and keeping deliveries. `partner-receiver` owns that.
- The event schemas. `api-events` owns them.
- The partner site and user sign-in. Roadmap row 0000041 adds them.
- Tracing and rate limiting.
