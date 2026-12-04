# Decisions Index

> Living document. Index of all ADRs across all features. Updated after every pipeline run.
> Do not archive this file. Update it in place.

Last updated: 0000002-platform-skeleton

## All Architecture Decision Records

| ADR | Title | Feature | Status | Summary |
|-----|-------|---------|--------|---------|
| [ADR-0001](adr/0001-typescript-npm-workspace.md) | TypeScript npm workspace on Node 22 | 0000002-platform-skeleton | active | One workspace over `src/*` with ESLint, tsc, and Vitest |
| [ADR-0002](adr/0002-local-stack-topology.md) | Local stack topology and Svix data ownership | 0000002-platform-skeleton | active | Root Compose stack with health checks. Svix owns its database |
| [ADR-0003](adr/0003-shared-telemetry-package.md) | Shared telemetry bootstrap package | 0000002-platform-skeleton | active | pino and OpenTelemetry through one package |

## Status Definitions

| Status | Meaning |
|--------|---------|
| active | Decision stands; implementation follows it |
| superseded | Replaced by a later ADR (reference provided in the ADR body) |
| amended | Core decision unchanged but conditions or scope updated |
