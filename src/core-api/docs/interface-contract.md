# core-api: interface contract

The contract is `../openapi.yaml`, OpenAPI 3.1. It is the source of truth (ADR-0003).

## Inputs

| Interface | Type | Auth |
|-----------|------|------|
| `GET /health` | HTTP | none |
| `GET /openapi.yaml` | HTTP | none |
| `/api/v1/products` and `/api/v1/products/{id}` | HTTP | `x-api-key` |

## Errors

Every error body is `{ "error": { "code", "message", "details" } }`. `details` appears only when a request breaks the contract. The codes are `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404), `BAD_REQUEST` (any other 4xx that Fastify raises), and `INTERNAL_ERROR` (500).

The validator does not coerce a body: `{"name": 123}` returns 400 `VALIDATION_ERROR`. It does coerce query and path values to the contract types, so `limit=2` reads as the number 2.

## Configuration

| Variable | Required | Meaning |
|----------|----------|---------|
| `CORE_API_KEYS` | yes | Comma-separated API keys. Start-up fails without one. |
| `PORT` | no | Listen port. The default is 3000. |
| `HOST` | no | Listen address. The default is `127.0.0.1`. |
