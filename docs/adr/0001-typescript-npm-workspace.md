---
title: "ADR 0001: TypeScript npm workspace on Node 22"
summary: "The product builds as one npm workspace over src/*, in TypeScript on Node 22, with ESLint, tsc, and Vitest."
status: "proposed"
component: "platform-telemetry"
version: "0.1.0"
---
# ADR-0001 - TypeScript npm workspace on Node 22

**Skill:** [plan](../../ravintio-zero/skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Component:** all components
**File:** `docs/adr/0001-typescript-npm-workspace.md`
**Date:** 2026-12-04

## Context

Initiative 0000001 builds several Node services that share telemetry code and one CI job. The design declares TypeScript on Node 22 with Vitest. The chart approves `typescript`, `tsx`, `eslint`, `typescript-eslint`, and `vitest`.

## Decision

The repo root holds one `package.json` with npm workspaces over `src/*`. Each component under `src/` is a workspace package. A shared `tsconfig.base.json` sets strict mode and `NodeNext` modules. Root scripts run ESLint, `tsc --noEmit`, and `vitest run` across every workspace. Packages export TypeScript source, and `tsx` runs scripts with no build step.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One package per repo folder with no workspace | No workspace setup | Duplicate config, no shared lockfile | Later steps share code across components |
| pnpm or Turborepo | Faster installs, task caching | Extra tool, not on the approved list | Not approved at chart |
| Jest | Mature | Slower TypeScript setup | Design names Vitest |

## Affected Components

| Component | Impact |
|-----------|--------|
| platform-telemetry | Workspace package under `src/platform-telemetry` |
| local-stack | Workspace package under `src/local-stack` |

## Consequences

**Positive:**
- One `npm ci` and one lockfile for every component.
- One lint, type check, and test command for CI.

**Negative:**
- Packages export TypeScript source, so a consumer needs `tsx` or a build step to run them.

**Risks:**
- A workspace that needs a different Node version breaks the shared toolchain.

## Related ADRs

- 0003 - related-to

## Supersedes

- none

## Superseded By

- none
