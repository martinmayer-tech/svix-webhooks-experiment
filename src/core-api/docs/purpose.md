# core-api: purpose

`core-api` serves the partner CRUD API. Partners call it to manage catalogue data with an API key.

## Responsible for

- CRUD for products, categories, and customers, with offset pagination.
- Order create, read, list, and status change under `/api/v1/orders`.
- Referential checks across its own stores (ADR-0008).
- Request validation against `../openapi.yaml`.
- The API key check on every `/api/v1/` route.
- The in-memory products, categories, customers, and orders stores.

## Not responsible for

- Webhook dispatch. A later dispatcher component owns it.
- Partner endpoint registration. `partner-portal` owns it.
- Any database. ADR-0004 keeps data in memory.
