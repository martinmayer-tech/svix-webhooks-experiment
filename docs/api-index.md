# API Index

> This doc lists each public API endpoint.

## Endpoints

| Method | Path | Component | Description | Auth |
|--------|------|-----------|-------------|------|
| GET | /health | core-api | Liveness check | none |
| GET | /openapi.yaml | core-api | The served contract | none |
| GET | /health | webhook-dispatcher | Liveness check. Returns `{ "status": "ok" }` on port 3100 | none |
| GET | /health | partner-portal | Liveness check. Returns `{ "status": "ok" }` on port 3200 | none |
| GET | /openapi.yaml | partner-portal | The served contract | none |
| GET | / | partner-portal | The portal page | none |
| GET | /app.js | partner-portal | The portal page script | none |
| GET | /developers | partner-portal | The developer page, with a quick start, the rules, and every event | none |
| GET | /developers.css | partner-portal | The style of the developer page | none |
| GET | /developers/schemas/{file} | partner-portal | The JSON Schema of one event type | none |
| GET | /developers/samples/{file} | partner-portal | One sample receiver in Node, Python, PHP, or Java | none |
| POST | /v1/partners | partner-portal | Create a partner and return its one-time token. A failed token write deletes that application | operator token |
| GET | /v1/partners | partner-portal | List partners with no token | operator token |
| POST | /v1/partners/{partnerId}/token | partner-portal | Reissue a partner token. The reply says if the old token stopped | operator token |
| GET | /v1/event-types | partner-portal | List the 11 event type names. A Svix fault in the token check gets 502 | partner token |
| POST | /v1/endpoints | partner-portal | Register an endpoint with None, Bearer, API key, or Basic auth. The portal stores the normalised URL and refuses a host with a private address in DNS | partner token |
| GET | /v1/endpoints | partner-portal | List the partner's endpoints, with a mark on each disabled one | partner token |
| GET | /v1/endpoints/{endpointId} | partner-portal | Read an endpoint | partner token |
| PATCH | /v1/endpoints/{endpointId} | partner-portal | Change the URL, description, event types, or auth. A different URL needs the auth again if the endpoint has an auth option | partner token |
| POST | /v1/endpoints/{endpointId}/enable | partner-portal | Turn a disabled endpoint on | partner token |
| DELETE | /v1/endpoints/{endpointId} | partner-portal | Delete an endpoint | partner token |
| PUT | /v1/endpoints/{endpointId}/auth | partner-portal | Replace the auth of an endpoint. A failed header write restores the old metadata | partner token |
| GET | /v1/endpoints/{endpointId}/secret | partner-portal | Read the Svix signing secret | partner token |
| POST | /v1/endpoints/{endpointId}/secret/rotate | partner-portal | Rotate the signing secret. The old one signs for 24 hours more | partner token |
| GET | /v1/endpoints/{endpointId}/attempts | partner-portal | List the delivery attempts with each response | partner token |
| POST | /v1/endpoints/{endpointId}/messages/{messageId}/retry | partner-portal | Send one message to the endpoint again | partner token |
| POST | /v1/endpoints/{endpointId}/replay | partner-portal | Replay each failed message from a date on, once a minute | partner token |
| POST | /v1/endpoints/{endpointId}/test | partner-portal | Send a test event to this endpoint only | partner token |
| GET | /health | partner-receiver | Liveness check. Returns `{ "status": "ok" }` on port 3300 | none |
| GET | /openapi.yaml | partner-receiver | The served contract | none |
| POST | /webhooks | partner-receiver | Check and keep one Svix delivery | endpoint auth header and Svix signature |
| GET | /v1/events | partner-receiver | List stored events newest first, with whole-store `stats` | read token |
| GET | /v1/events/{id} | partner-receiver | Read one stored event by `svix-id`. A bad URL gets 400 | read token |
| GET | /health | partner-bff | Liveness check. Returns `{ "status": "ok" }` on port 3400 | none |
| GET | /openapi.yaml | partner-bff | The served contract | none |
| GET | /v1/webhooks | partner-bff | List webhook views newest first | sign-in token |
| GET | /v1/webhooks/{id} | partner-bff | Read one webhook view. A bad URL gets 400 | sign-in token |
| GET | /v1/summary | partner-bff | Count stored events per event type, with `lastReceivedAt`. A receiver 400 gets 502 | sign-in token |
| GET | /health | partner-site | Liveness check. Returns `{ "status": "ok" }` on port 3500 | none |
| GET | /openapi.yaml | partner-site | The served contract | none |
| GET | / | partner-site | The partner page, with the page policy | none, loopback only |
| GET | /app.js | partner-site | The page script, with the page policy | none, loopback only |
| GET | /config.json | partner-site | The BFF origin and the 11 event types for the page | none, loopback only |
| GET | /api/v1/products | core-api | List a page of products, with an optional `categoryId` filter | operator or partner key |
| POST | /api/v1/products | core-api | Create a product | operator key |
| GET | /api/v1/products/{id} | core-api | Read a product | operator or partner key |
| PATCH | /api/v1/products/{id} | core-api | Update a product | operator key |
| DELETE | /api/v1/products/{id} | core-api | Delete a product | operator key |
| GET | /api/v1/categories | core-api | List a page of categories | operator or partner key |
| POST | /api/v1/categories | core-api | Create a category | operator key |
| GET | /api/v1/categories/{id} | core-api | Read a category | operator or partner key |
| PATCH | /api/v1/categories/{id} | core-api | Update a category | operator key |
| DELETE | /api/v1/categories/{id} | core-api | Delete a category with no references | operator key |
| GET | /api/v1/customers | core-api | List a page of customers | operator key, or partner key for its own records |
| POST | /api/v1/customers | core-api | Create a customer | operator key, or partner key for its own records |
| GET | /api/v1/customers/{id} | core-api | Read a customer | operator key, or partner key for its own records |
| PATCH | /api/v1/customers/{id} | core-api | Update a customer | operator key, or partner key for its own records |
| DELETE | /api/v1/customers/{id} | core-api | Delete a customer with no references | operator key, or partner key for its own records |
| GET | /api/v1/orders | core-api | List a page of orders, with an optional `customerId` filter | operator key, or partner key for its own records |
| POST | /api/v1/orders | core-api | Place an order | operator key, or partner key for its own records |
| GET | /api/v1/orders/{id} | core-api | Read an order | operator key, or partner key for its own records |
| PATCH | /api/v1/orders/{id}/status | core-api | Change an order's status | operator key, or partner key for its own records |

## Rate limits

`core-api`, `partner-portal`, and `partner-bff` answer 429 `RATE_LIMITED` past 600 requests a minute from one caller. `core-api`, `partner-portal`, `partner-bff`, and the `partner-receiver` read routes answer it after 20 wrong credentials from one address. `GET /health` and `POST /webhooks` have no limit (ADR-0045).

## Versioning Strategy

URI versioning. `core-api` uses the `/api/v1/` prefix. `partner-portal`, `partner-receiver`, and `partner-bff` use the `/v1/` prefix. `POST /webhooks` on `partner-receiver` has no prefix, because Svix calls the registered URL. `partner-site` serves a page and no versioned API, so its paths have no prefix.

## Full Specifications

| Component | OpenAPI Spec |
|-----------|-------------|
| core-api | `src/core-api/openapi.yaml` |
| partner-portal | `src/partner-portal/openapi.yaml` |
| partner-receiver | `src/partner-receiver/openapi.yaml` |
| partner-bff | `src/partner-bff/openapi.yaml` |
| partner-site | `src/partner-site/openapi.yaml` |
| webhook-dispatcher | `src/webhook-dispatcher/docs/interface-contract.md`. The component serves `/health` only and has no OpenAPI file |
| api-events | `src/api-events/schemas/`, one JSON Schema per event type. The library has no HTTP endpoint |
