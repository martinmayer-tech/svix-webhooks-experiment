# core-api: purpose

`core-api` serves the partner CRUD API. Partners call it to manage catalogue data with an API key.

## Responsible for

- Products CRUD under `/api/v1/products`, with offset pagination.
- Request validation against `../openapi.yaml`.
- The API key check on every `/api/v1/` route.
- The in-memory products store.

## Not responsible for

- Webhook dispatch. A later dispatcher component owns it.
- Partner endpoint registration. `partner-portal` owns it.
- Any database. ADR-0004 keeps data in memory.
