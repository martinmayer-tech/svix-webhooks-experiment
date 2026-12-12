# API Index

> This doc lists each public API endpoint.

## Endpoints

| Method | Path | Component | Description | Auth |
|--------|------|-----------|-------------|------|
| GET | /health | core-api | Liveness check | none |
| GET | /openapi.yaml | core-api | The served contract | none |
| GET | /health | webhook-dispatcher | Liveness check. Returns `{ "status": "ok" }` on port 3100 | none |
| GET | /api/v1/products | core-api | List a page of products, with an optional `categoryId` filter | api-key |
| POST | /api/v1/products | core-api | Create a product | api-key |
| GET | /api/v1/products/{id} | core-api | Read a product | api-key |
| PATCH | /api/v1/products/{id} | core-api | Update a product | api-key |
| DELETE | /api/v1/products/{id} | core-api | Delete a product | api-key |
| GET | /api/v1/categories | core-api | List a page of categories | api-key |
| POST | /api/v1/categories | core-api | Create a category | api-key |
| GET | /api/v1/categories/{id} | core-api | Read a category | api-key |
| PATCH | /api/v1/categories/{id} | core-api | Update a category | api-key |
| DELETE | /api/v1/categories/{id} | core-api | Delete a category with no references | api-key |
| GET | /api/v1/customers | core-api | List a page of customers | api-key |
| POST | /api/v1/customers | core-api | Create a customer | api-key |
| GET | /api/v1/customers/{id} | core-api | Read a customer | api-key |
| PATCH | /api/v1/customers/{id} | core-api | Update a customer | api-key |
| DELETE | /api/v1/customers/{id} | core-api | Delete a customer with no references | api-key |
| GET | /api/v1/orders | core-api | List a page of orders, with an optional `customerId` filter | api-key |
| POST | /api/v1/orders | core-api | Place an order | api-key |
| GET | /api/v1/orders/{id} | core-api | Read an order | api-key |
| PATCH | /api/v1/orders/{id}/status | core-api | Change an order's status | api-key |

## Versioning Strategy

URI versioning with the `/api/v1/` prefix.

## Full Specifications

| Component | OpenAPI Spec |
|-----------|-------------|
| core-api | `src/core-api/openapi.yaml` |
| webhook-dispatcher | `src/webhook-dispatcher/docs/interface-contract.md`. The component serves `/health` only and has no OpenAPI file |
| api-events | `src/api-events/schemas/`, one JSON Schema per event type. The library has no HTTP endpoint |
