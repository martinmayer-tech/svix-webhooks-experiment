# Security Report - Walking skeleton with products CRUD

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Version:** 0.1.0

> The review is advisory and makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** core-api
**Review Scope:** all

The review found no critical or high finding. P2 fixed one high finding before this review: the percent-encoded auth bypass (commit 0b42070). A request to `/%61pi/v1/products` with no key now returns 401.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | config | core-api | `src/core-api/src/app.ts` has no rate limit on `/api/v1/`. The API standard needs one on public endpoints | Add a per-key rate limit before any public deployment. Backlog 0000029 | accepted |
| S-002 | low | auth | core-api | `src/core-api/src/server.ts` reads keys from `CORE_API_KEYS` with no expiry or rotation, as ADR-0005 states | Move to a secret store with rotation before production | accepted |
| S-003 | low | data-exposure | core-api | `src/core-api/src/store.ts` holds data in an unbounded `Map`. Many creates grow memory until the process fails | Cap the store size, or rate limit creates (S-001) | accepted |
| S-004 | low | config | core-api | `src/core-api/src/server.ts` serves plain HTTP. It binds to `127.0.0.1` by default, so only the local host can reach it | Put TLS in front before any deployment | accepted |
| S-005 | informational | auth | core-api | `src/core-api/src/auth.ts` hashes both keys with SHA-256 and compares with `timingSafeEqual`, with no early exit across keys | None | mitigated |
| S-006 | informational | auth | core-api | `src/core-api/src/auth.ts` decides on the matched route pattern, so encoded paths can't skip the check | None | mitigated |
| S-007 | informational | data-exposure | core-api | `src/core-api/src/errors.ts` returns a fixed message for 500 errors. The verification run found no stack trace and no key in responses or the server log | None | mitigated |

Injection: no query, template, or shell receives request input. Path traversal: `src/core-api/src/app.ts` reads one fixed file, `openapi.yaml`. Fastify parses bodies with its 1 MiB default limit.

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| All 2026-12-07 installs | lockfile | none (`npm audit`, 0 found) | none | none |
| typescript, @playwright/test, @types/node | held, ADR-0006 | none found | none | Lift the holds when their triggers occur |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Unauthenticated read or write | Call `/api/v1/` with no key or an encoded path | core-api | low | high | Key check on the matched route, tested | none |
| Key guessing | Many requests with guessed keys | core-api | low | high | UUID-length keys | No rate limit (S-001) |
| Memory exhaustion | Many creates | core-api | medium | medium | Body limit 1 MiB | No store cap (S-003) |
| Contract bypass | Send types that need coercion | core-api | low | medium | Body validator with no coercion | none |

## Risk Register Cross-Reference

| Risk | State in code |
|------|---------------|
| R-001 contract drift | Mitigated. The parity test and the response validation run on each suite |
| R-002 Ajv keyword support | Mitigated. The loader strips OpenAPI-only keywords, and every route loads its schema at start-up |
| R-003 key timing leak | Mitigated. See S-005 |
| R-004 CI runner gaps | Open until the P4 CI run |
| R-005 a real key in the repo | Mitigated. No default key in code. Tests make a random key per run |

## Recommendations

1. Add a per-key rate limit before any public deployment (S-001).
2. Cap the in-memory store (S-003).
3. Use a secret store with rotation and TLS before production (S-002, S-004).
