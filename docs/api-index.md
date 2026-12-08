# API Index

> This doc lists each public API endpoint.

## Endpoints

| Method | Path | Component | Description | Auth |
|--------|------|-----------|-------------|------|
| GET | /health | core-api | Liveness check | none |
| GET | /openapi.yaml | core-api | The served contract | none |
| GET | /api/v1/products | core-api | List a page of products | api-key |
| POST | /api/v1/products | core-api | Create a product | api-key |
| GET | /api/v1/products/{id} | core-api | Read a product | api-key |
| PATCH | /api/v1/products/{id} | core-api | Update a product | api-key |
| DELETE | /api/v1/products/{id} | core-api | Delete a product | api-key |

## Versioning Strategy

URI versioning with the `/api/v1/` prefix.

## Full Specifications

| Component | OpenAPI Spec |
|-----------|-------------|
| core-api | `src/core-api/openapi.yaml` |
