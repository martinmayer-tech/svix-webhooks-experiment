# core-api: interface contract

The contract is `../openapi.yaml`, OpenAPI 3.1. It is the source of truth (ADR-0003).

## Inputs

| Interface | Type | Auth |
|-----------|------|------|
| `GET /health` | HTTP | none |
| `GET /openapi.yaml` | HTTP | none |
| `/api/v1/products` and `/api/v1/products/{id}` | HTTP | `x-api-key` |
| `/api/v1/categories` and `/api/v1/categories/{id}` | HTTP | `x-api-key` |
| `/api/v1/customers` and `/api/v1/customers/{id}` | HTTP | `x-api-key` |
| `/api/v1/orders`, `/api/v1/orders/{id}`, and `/api/v1/orders/{id}/status` | HTTP | `x-api-key` |

## Errors

Every error body is `{ "error": { "code", "message", "details" } }`. `details` appears when a request breaks the contract or names a missing reference. Each entry names the field at fault. The codes are:

- `VALIDATION_ERROR` (400), or 422 for an order total above `Number.MAX_SAFE_INTEGER`.
- `UNAUTHORIZED` (401).
- `NOT_FOUND` (404).
- `CONFLICT` (409): a duplicate slug or email, or a delete that orphans data (ADR-0008).
- `INVALID_STATUS_TRANSITION` (409): an order status move that ADR-0007 forbids.
- `REFERENCE_NOT_FOUND` (422): a body names a missing category, customer, or product.
- `CURRENCY_MISMATCH` (422): order lines in more than one currency.
- `BAD_REQUEST` (any other 4xx that Fastify raises).
- `INTERNAL_ERROR` (500).

The validator does not coerce a body: `{"name": 123}` returns 400 `VALIDATION_ERROR`. It does coerce query and path values to the contract types, so `limit=2` reads as the number 2.

## Configuration

| Variable | Required | Meaning |
|----------|----------|---------|
| `CORE_API_KEYS` | yes | Comma-separated API keys. Start-up fails without one. |
| `PORT` | no | Listen port. The default is 3000. |
| `HOST` | no | Listen address. The default is `127.0.0.1`. |
