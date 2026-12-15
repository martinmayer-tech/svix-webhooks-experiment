---
title: "Acceptance Evidence - 0000041-partner-site"
summary: "Checks, security, and execution evidence for the partner site PR."
---
# Acceptance Evidence - 0000041-partner-site

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `fastify` and `yaml` are on no avoid list. `fastify` is a preferred HTTP framework. The page uses no library |
| `npm audit --omit=dev` | 0 vulnerabilities over 93 production dependencies |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 493 passed, 0 failed (3 in `api-events`, 51 in `core-api`, 71 in `partner-bff`, 171 in `partner-portal`, 112 in `partner-receiver`, 52 in `partner-site`, 33 in `webhook-dispatcher`) |
| System tests (`npm run test:system`) | 66 passed, 0 failed (38 in `core-api`, 6 in `partner-portal`, 5 in `partner-receiver`, 14 in `partner-site`, 3 in `webhook-dispatcher`) |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 0.

P2 reruns: 1. The first full suite failed REQ-305 AC-3 at 2472 ms, because the local Svix held 37 stale applications (backlog 0000039). After the agent cleared them, the second run passed.

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-601 site settings and headers | `src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts`, 38 | The webServer waits on `/health` | yes |
| REQ-602 summary and list | none | `src/partner-site/tests/system/req-602-summary-and-list.spec.ts`, 3 | yes |
| REQ-603 filter, paging, and detail | none | `src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts`, 4 | yes |
| REQ-604 empty and error states | none | `src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts`, 4 | yes |
| REQ-605 system site flow | none | `src/partner-site/tests/system/req-605-system-site-flow.spec.ts`, 3 | yes |
| REQ-606 Mac site check | `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts`, 13 | none | yes |

## Measures

| Measure | Target | Result |
|---------|--------|--------|
| Page load p95, 20 loads with 1000 events | under 1 s | 47 ms |

## Security

No critical, high, or medium finding. The overall rating is low.

- S-001 and S-002, both low: `SITE_BFF_URL` accepts wildcard or separator characters in the host, and `http:` for any host.
- The site raises the likelihood of 0000023 S-001, the BFF DNS rebinding gap. Backlog entry 0000042 holds it.

Backlog entry 0000043 holds S-001, S-002, S-003, S-005, S-006, and S-008 for production. See `plan/current/security-report.md`.

## Execution

The agent ran the site, a receiver, and a BFF, and drove Chromium through the page. It verified all 17 criteria by observation:

- Bad settings stopped the start with exit 1 and named `SITE_BFF_URL`.
- `/` and `/app.js` carried the page policy with the BFF origin in `connect-src`.
- The page showed the summary and 20 rows. It filtered by type, loaded the older page, and opened one payload as indented JSON.
- An empty store showed `No webhooks yet.`. A stopped BFF showed `The webhook service is not reachable.` with no rows. A restarted BFF brought the rows back.
- Markup in a product name showed as text. No `img` element appeared, and no script ran.
- The Mac guide site section ran end to end on Docker Engine after the receiver check. The page listed the Svix delivery.

Safari and Chrome on a Mac did not run the guide. Chromium on Linux did. See `plan/current/verification-report.md`.

## Search evidence

No report named a missing program. The agent started the Docker daemon in the session with `dockerd`. `docker`, `dockerd`, and `fuser` resolved under `/usr/bin`.

## Docs edit pass

- Changed docs: 16 user-facing files under `docs/`, `src/README.md`, and `src/partner-site/docs/`.
- Cycles: 2. The pass made 9 edits in 6 files. One fixed a guide note that repeated a `kill %2` step after the BFF had restarted.
- Final `prose-check.mjs` exit code: 0.
