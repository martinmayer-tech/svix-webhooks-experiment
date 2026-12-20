---
title: "Scope - End-to-end proof and Mac run guide"
summary: "In, out, and deferred boundaries for the end-to-end proof slice."
status: "active"
version: "0.9.0"
---
# Scope - End-to-end proof and Mac run guide

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Version:** 0.9.0

## In Scope

- A new `src/end-to-end` test-only workspace with its manifest, docs, Playwright config, and Vitest config (ADR-0029).
- A system support file that starts fake AWS, six services, four receivers, and four BFFs on ports 3800 to 3830 and 4040.
- The full-flow spec: endpoint registration in the portal page, twelve writes for all 11 event types, four BFF reads, and the site in Chromium.
- The edge-case spec: a rejected write, a deleted endpoint, and a stopped receiver.
- The flow time check over 20 writes and the secret scan of pages, BFF replies, and process logs.
- A `## North-star coverage` table in `docs/mac-run-guide.md` and its Vitest check.
- Updates to the living docs, `src/README.md`, the docs indexes, and the `product.yml` component row.

## Out of Scope

- Changes to any service. A bug the run finds goes to `plan/backlog/` or a test round (ADR-0016). The story map names it as a gap.
- Trace checks. REQ-805 proves the trace path through a real collector. The story map names it as a gap.
- Real AWS in CI or the cloud session. The Mac guide covers AWS (ADR-0028). The story map names it as a gap.
- A Docker Compose stack or a Dockerfile per service (ADR-0029).
- A change to `.github/workflows/ci.yml`. The existing `System API tests` step runs every workspace's `test:system` script.
- A new Mac check section. The guide gains a table only.
- Load or soak tests. The flow time check measures 20 sequential writes.

## Deferred

- Nothing deferred.
