# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The goal is to prove Svix as the way partners register webhook callbacks for API events. Today the system holds one service, `core-api`, which serves CRUD for products, categories, customers, and orders to partners.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| core-api | microservice | Serves the partner CRUD API from its OpenAPI contract | active |

## Communication Patterns

```mermaid
flowchart LR
    P[Partner client] -->|REST, x-api-key| C[core-api]
```

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| In-memory products store | core-api | none |
| In-memory categories store | core-api | none |
| In-memory customers store | core-api | none |
| In-memory orders store | core-api | none |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| fastify | npm | core-api |
| yaml | npm | core-api |
| ajv and ajv-formats | npm | core-api |

## Key Architectural Decisions

- ADR-0002: every service uses TypeScript on Node 22 with Fastify in one npm workspace.
- ADR-0003: `core-api` takes its request schemas from `openapi.yaml`.
- ADR-0004: `core-api` holds its data in memory, with no database.
- ADR-0005: partners call `core-api` with an API key.
- ADR-0007: an order copies each product price and moves through a fixed status machine.
- ADR-0008: `core-api` refuses a missing reference and a delete that orphans data.
