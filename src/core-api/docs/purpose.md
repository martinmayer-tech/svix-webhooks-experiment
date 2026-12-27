# core-api: purpose

`core-api` serves the partner CRUD API. Partners call it to manage catalogue data with an API key. Each successful write also becomes an event on an Amazon EventBridge bus.

## Responsible for

- CRUD for products, categories, and customers, with offset pagination.
- Order create, read, list, and status change under `/api/v1/orders`.
- Referential checks across its own stores (ADR-0008).
- Request validation against `../openapi.yaml`.
- The API key check on every `/api/v1/` route.
- The in-memory products, categories, customers, and orders stores.
- One event per successful write, built to the schemas in `api-events` (ADR-0009).
- The outbox, its local file, and the drainer that sends events to EventBridge with retry (ADR-0010, ADR-0048).
- The five publisher settings and the check at start (ADR-0011).
- Starting tracing as `core-api` through the `tracing` package, with one server span per request and one publish span per event (ADR-0026, ADR-0027).

## Not responsible for

- Webhook dispatch. A later dispatcher component owns it.
- The event schemas. `api-events` owns them.
- EventBridge rules, targets, and the schema registry.
- Partner endpoint registration. `partner-portal` owns it.
- Any database. ADR-0004 keeps data in memory.
