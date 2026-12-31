---
title: "ADR 0059: one bundle and one image for each service"
summary: "esbuild makes one file for each service. One Dockerfile copies it onto a small Node image with no shell."
status: "proposed"
component: "service-images"
version: "0.24.0"
---
# ADR-0059 - One bundle and one image for each service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Component:** service-images
**Decided by:** agent
**File:** `docs/adr/0059-bundles-and-images.md`
**Date:** 2026-12-31T11:51:10Z

## Context

Each service starts from TypeScript through `tsx`, a development tool at the repo root. A hosted service then needs the whole repo and its development packages. A container host needs an image, and a hosted image must hold no tool that helps an attacker.

## Decision

- `esbuild` makes one file for each service, with every package inside. The repo already installs it through `tsx`.
- The build copies the contract, the page, and the event schemas beside the bundle, where the service looks for them. No service code changes for this.
- One `Dockerfile` serves all six images. It copies a built folder and runs no install, so the build needs no network beyond the base image.
- The base is `gcr.io/distroless/nodejs22-debian12:nonroot`, pinned by digest. It has no shell and runs as user 65532.
- Each image sets `HOST=0.0.0.0`, so it refuses to start without a certificate (ADR-0047).
- Each image holds a health check that calls its own `/health`. The container host runs it, because the image has no `curl`.
- `core-api` and `partner-portal` run as one container each. Both keep state in their process (ADR-0048, ADR-0057).

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `tsc` output with production `node_modules` | No bundler | The workspace packages export TypeScript, so each needs a second set of exports and a build order | More moving parts for a larger image |
| `tsx` in the image | No build step | Ships a compiler, and about 150 packages that the service never calls | It widens the attack surface |
| `node:22-bookworm-slim` as the base | A shell for debugging | About 120 MB larger, with a shell and `npm` | A hosted service needs neither |
| A build inside the `Dockerfile` | One command from a clean clone | Each image installs every package again | CI already holds the packages |

## Affected Components

| Component | Impact |
|-----------|--------|
| service-images | New. Holds the build, the `Dockerfile`, and the health check |

## Consequences

**Positive:**
- An operator runs a service with Node only, or with Docker only.

**Negative:**
- A stack trace needs the source map, which sits beside the bundle.
- Nobody can open a shell in a container.

**Risks:**
- The digest does not move by itself, so an operator must renew it for security fixes.

## Related ADRs

- ADR-0047 - extends
- ADR-0048 - related-to
