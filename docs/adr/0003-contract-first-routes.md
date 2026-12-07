---
title: "ADR 0003: Contract-first routes from openapi.yaml"
summary: "core-api loads its request schemas from its OpenAPI file at start-up, and a test checks route parity."
status: "accepted"
component: "core-api"
version: "0.1.0"
---
# ADR-0003 - Contract-first routes from openapi.yaml

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0003-contract-first-routes.md`
**Date:** 2026-12-07T22:38:58Z

## Context

The API standard makes the OpenAPI spec the source of truth. Partners build clients from it. Code-first tools generate the spec from routes, which reverses that order.

## Decision

- `src/core-api/openapi.yaml` is the contract. `plan/_archive/0000018-walking-skeleton-2026-12-07/openapi-spec.yaml` is its plan-time copy.
- At start-up, `core-api` parses the file. It resolves each `$ref` and sets each route's Fastify `schema` for params, query, and body from the operation.
- A contract test compares the method and path pairs of the file with the registered routes.
- The system API tests validate each response body against the contract with Ajv.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `@fastify/swagger` code-first | Spec always matches code | The code becomes the source of truth | Breaks the API standard |
| `fastify-openapi-glue` | Wires routes from the spec | Extra dependency, less control over errors | A small loader covers one file |
| Hand-written schemas plus a manual spec | No loader | Two sources drift | R-001 |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Owns the loader and the contract |

## Consequences

**Positive:**
- A contract change changes validation with no code change.

**Negative:**
- The loader must strip keywords that Ajv in draft-07 mode doesn't know.

**Risks:**
- A `$ref` cycle would loop the resolver. The contract has none, and the resolver guards depth.

## Related ADRs

- ADR-0002 - depends-on
