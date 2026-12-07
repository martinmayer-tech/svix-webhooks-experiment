---
title: "Scope - Walking skeleton with products CRUD"
summary: "In, out, and deferred boundaries for the walking skeleton."
status: "active"
version: "0.1.0"
---
# Scope - Walking skeleton with products CRUD

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Version:** 0.1.0

## In Scope

- An npm workspace at the repo root with lint, type check, Vitest, and Playwright Test scripts.
- `core-api` in `src/core-api/`: products CRUD under `/api/v1/products`, with offset pagination and an in-memory store.
- The error envelope for 400, 401, 404, and 500 responses.
- API key auth through the `x-api-key` header, with keys from `CORE_API_KEYS`.
- `GET /health` and `GET /openapi.yaml`, both public.
- A contract test, unit tests, and Playwright system API tests.
- The `build-and-test` job in `.github/workflows/ci.yml`.
- `docs/mac-run-guide.md` and its manifest.

## Out of Scope

- Categories, customers, and orders. Roadmap row 2.
- Events and EventBridge. Roadmap row 3.
- Svix, the partner services, and tracing. Rows 4 to 7.
- Any database or Docker Compose stack.
- Search and sort on the products list. The story map names it as a gap.

## Deferred

- Nothing deferred.
