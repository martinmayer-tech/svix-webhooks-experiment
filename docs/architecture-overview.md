# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The goal is to prove Svix as the way partners register webhook callbacks for API events. The system holds one service and one library. The service, `core-api`, serves CRUD for products, categories, customers, and orders to partners. Each successful write also becomes an event on an Amazon EventBridge bus. The library, `api-events`, defines those events.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| core-api | microservice | Serves the partner CRUD API from its OpenAPI contract, and publishes one event per write | active |
| api-events | library | Defines the 11 event types as JSON Schemas, types, and a validator | active |

## Communication Patterns

```mermaid
flowchart LR
    P[Partner client] -->|REST, x-api-key| C[core-api]
    C -->|imports types and schemas| A[api-events]
    C -->|PutEvents, 10 per call| E[Amazon EventBridge bus]
```

`core-api` puts each event in an in-memory outbox and returns the response without waiting for the bus. A drainer sends batches to the bus and retries a failure. Delivery is at least once, so a consumer drops a repeat by `Detail.id`. With the default publisher `none`, `core-api` discards every event and calls no AWS service.

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| In-memory products store | core-api | none |
| In-memory categories store | core-api | none |
| In-memory customers store | core-api | none |
| In-memory orders store | core-api | none |
| In-memory event outbox | core-api | none |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| fastify | npm | core-api |
| yaml | npm | core-api |
| ajv and ajv-formats | npm | core-api, api-events |
| @aws-sdk/client-eventbridge | npm | core-api |
| Amazon EventBridge | AWS service | core-api |

## Key Architectural Decisions

- ADR-0002: every service uses TypeScript on Node 22 with Fastify in one npm workspace.
- ADR-0003: `core-api` takes its request schemas from `openapi.yaml`.
- ADR-0004: `core-api` holds its data in memory, with no database.
- ADR-0005: partners call `core-api` with an API key.
- ADR-0007: an order copies each product price and moves through a fixed status machine.
- ADR-0008: `core-api` refuses a missing reference and a delete that orphans data.
- ADR-0009: the `api-events` library owns the 11 event schemas, their types, and the validator.
- ADR-0010: `core-api` queues events in memory and delivers them at least once.
- ADR-0011: `core-api` publishes through the AWS SDK EventBridge client behind a settings switch.
