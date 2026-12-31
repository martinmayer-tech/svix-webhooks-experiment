# partner-portal: purpose

`partner-portal` lets partners register webhook endpoints in Svix. An operator creates each partner, and the partner manages their own endpoints. The service owns no database. Svix holds every record.

## Responsible for

- Creating and listing partner applications in Svix, and issuing or reissuing a one-time partner token (ADR-0017).
- Checking each partner token in constant time, and keeping each partner inside their own application.
- Creating, listing, reading, deleting, and changing the auth of endpoints. The four auth options are None, Bearer, API key, and Basic (ADR-0018).
- Keeping an endpoint disabled until Svix stores its auth headers.
- Returning the Svix signing secret of an endpoint, and the 11 event type names.
- Serving the portal page, the contract, and `GET /health`. The page sends a strict content security policy.
- Serving the developer page, the event schemas, and four sample receivers, with no token (ADR-0066).
- Reading the settings, and stopping the start on a bad value.
- Starting tracing as `partner-portal` through the `tracing` package, with one server span per request and a client span for each Svix call (ADR-0026).

## Not responsible for

- Sending events to Svix. `webhook-dispatcher` owns that.
- Publishing events. `core-api` owns that.
- The event schemas and type names. `api-events` owns them.
- Delivery, retries, and signing of webhooks. The Svix server owns them.
- The partner receiver, BFF, and site. Roadmap row 6 adds them.
- Partner self sign-up.
