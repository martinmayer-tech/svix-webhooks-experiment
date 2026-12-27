# Execution Plan - TLS on every reachable service

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Version:** 0.17.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1801-start-check.md](requirements/req-1801-start-check.md) | The two settings and the start check |
| [req-1802-https-service.md](requirements/req-1802-https-service.md) | HTTPS, the reload, and the stop |
| [req-1803-outbound-check.md](requirements/req-1803-outbound-check.md) | The clear-text check on outbound URLs |
| [req-1804-tls-flow.md](requirements/req-1804-tls-flow.md) | The flow over TLS |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1801 AC-1 |
| AC-2 | REQ-1802 AC-1 |
| AC-3 | REQ-1801 AC-2 |
| AC-4 | REQ-1802 AC-2 |
| AC-5 | REQ-1803 AC-1 |
| AC-6 | REQ-1804 AC-1 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Protocol | TLS 1.2 or later | REQ-1802 AC-1 |
| NFR-002 | Availability | Stop time | A silent socket closes within 2 s, and every socket within 8 s | REQ-1802 AC-3 |
| NFR-003 | Availability | Renewal | An open connection works across a reload | REQ-1802 AC-2 |

## API Summary

The run adds no path, field, or reply. `plan/current/openapi-spec.yaml` records that.

## Data Model Summary

The run adds no stored data.

## Component Interactions

```mermaid
flowchart LR
    H{HOST on loopback?} -->|yes| O[start]
    H -->|no| C{certificate pair set?}
    C -->|no| X[stop, name both settings]
    C -->|yes| V{pair valid now?}
    V -->|no| Y[stop, name the setting]
    V -->|yes| T[serve HTTPS]
    T -->|SIGHUP| R{pair valid?}
    R -->|yes| N[use the new pair]
    R -->|no| K[keep the old pair, log an error]
```

## Test impact

The scan grepped `src/*/tests` for `HOST`, `http://` with a remote name, and the stop rule.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | Settings tests that take a remote `HOST` with no certificate | U1-tls-in-services |
| Public interface change | Settings tests that take `http` to a remote name, such as `http://receiver.test:3300` | U2-outbound-check |
| Output change | none found | none |
| Doc text | `test-req-507` reads the receiver section of the Mac guide | U4-living-docs |

## Branch-point reads

Base: `origin/main` at `feccbc0`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/tls.ts | new | U1-tls-in-services |
| src/core-api/src/server.ts | feccbc0 | U1-tls-in-services |
| src/core-api/src/app.ts | feccbc0 | U1-tls-in-services |
| src/core-api/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/webhook-dispatcher/src/tls.ts | new | U1-tls-in-services |
| src/webhook-dispatcher/src/settings.ts | aa47c61 | U2-outbound-check |
| src/webhook-dispatcher/src/server.ts | aa47c61 | U1-tls-in-services |
| src/webhook-dispatcher/src/app.ts | aa47c61 | U1-tls-in-services |
| src/webhook-dispatcher/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/partner-portal/src/tls.ts | new | U1-tls-in-services |
| src/partner-portal/src/settings.ts | aa47c61 | U2-outbound-check |
| src/partner-portal/src/server.ts | feccbc0 | U1-tls-in-services |
| src/partner-portal/src/app.ts | 6ffb628 | U1-tls-in-services |
| src/partner-portal/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/partner-receiver/src/tls.ts | new | U1-tls-in-services |
| src/partner-receiver/src/server.ts | feccbc0 | U1-tls-in-services |
| src/partner-receiver/src/app.ts | 6ffb628 | U1-tls-in-services |
| src/partner-receiver/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/partner-bff/src/tls.ts | new | U1-tls-in-services |
| src/partner-bff/src/settings.ts | 6ffb628 | U2-outbound-check |
| src/partner-bff/src/server.ts | 6ffb628 | U1-tls-in-services |
| src/partner-bff/src/app.ts | 6ffb628 | U1-tls-in-services |
| src/partner-bff/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/partner-site/src/tls.ts | new | U1-tls-in-services |
| src/partner-site/src/settings.ts | aa47c61 | U2-outbound-check |
| src/partner-site/src/server.ts | aa47c61 | U1-tls-in-services |
| src/partner-site/src/app.ts | aa47c61 | U1-tls-in-services |
| src/partner-site/src/stop-rule.ts | aa47c61 | U1-tls-in-services |
| src/core-api/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/core-api/tests/unit/test-req-1802-https-service.test.ts | new | U1-tls-in-services |
| src/core-api/tests/unit/certificates.ts | new | U1-tls-in-services |
| src/webhook-dispatcher/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/partner-portal/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/partner-receiver/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/partner-bff/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/partner-site/tests/unit/test-req-1801-start-check.test.ts | new | U1-tls-in-services |
| src/partner-bff/src/receiver-client.ts | 17b9d3f | U2-outbound-check |
| src/partner-portal/src/svix-api.ts | aa47c61 | U2-outbound-check |
| src/webhook-dispatcher/src/svix-api.ts | 6f4dfb0 | U2-outbound-check |
| src/core-api/src/events/settings.ts | aa47c61 | U2-outbound-check |
| src/core-api/tests/unit/test-req-1803-outbound-check.test.ts | new | U2-outbound-check |
| src/partner-bff/tests/unit/test-req-1803-outbound-check.test.ts | new | U2-outbound-check |
| src/partner-portal/tests/unit/test-req-1803-outbound-check.test.ts | new | U2-outbound-check |
| src/webhook-dispatcher/tests/unit/test-req-1803-outbound-check.test.ts | new | U2-outbound-check |
| src/partner-site/tests/unit/test-req-1803-outbound-check.test.ts | new | U2-outbound-check |
| src/partner-site/tests/system/req-1804-tls-flow.spec.ts | new | U3-tls-flow |
| src/partner-site/tests/system/support.ts | 6ffb628 | U3-tls-flow |
| src/core-api/component.yml | 6ffb628 | U4-living-docs |
| src/core-api/docs/interface-contract.md | 6ffb628 | U4-living-docs |
| src/core-api/docs/quirks.md | feccbc0 | U4-living-docs |
| src/core-api/docs/risk.md | feccbc0 | U4-living-docs |
| src/core-api/docs/test-coverage.md | 6ffb628 | U4-living-docs |
| src/webhook-dispatcher/component.yml | aa47c61 | U4-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | aa47c61 | U4-living-docs |
| src/webhook-dispatcher/docs/quirks.md | aa47c61 | U4-living-docs |
| src/webhook-dispatcher/docs/risk.md | aa47c61 | U4-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | aa47c61 | U4-living-docs |
| src/partner-portal/component.yml | 6ffb628 | U4-living-docs |
| src/partner-portal/docs/interface-contract.md | 6ffb628 | U4-living-docs |
| src/partner-portal/docs/quirks.md | feccbc0 | U4-living-docs |
| src/partner-portal/docs/risk.md | feccbc0 | U4-living-docs |
| src/partner-portal/docs/test-coverage.md | 6ffb628 | U4-living-docs |
| src/partner-receiver/component.yml | 6ffb628 | U4-living-docs |
| src/partner-receiver/docs/interface-contract.md | 6ffb628 | U4-living-docs |
| src/partner-receiver/docs/quirks.md | feccbc0 | U4-living-docs |
| src/partner-receiver/docs/risk.md | feccbc0 | U4-living-docs |
| src/partner-receiver/docs/test-coverage.md | 6ffb628 | U4-living-docs |
| src/partner-bff/component.yml | 6ffb628 | U4-living-docs |
| src/partner-bff/docs/interface-contract.md | 6ffb628 | U4-living-docs |
| src/partner-bff/docs/quirks.md | 6ffb628 | U4-living-docs |
| src/partner-bff/docs/risk.md | 6ffb628 | U4-living-docs |
| src/partner-bff/docs/test-coverage.md | 6ffb628 | U4-living-docs |
| src/partner-site/component.yml | 6ffb628 | U4-living-docs |
| src/partner-site/docs/interface-contract.md | 6ffb628 | U4-living-docs |
| src/partner-site/docs/quirks.md | 6ffb628 | U4-living-docs |
| src/partner-site/docs/risk.md | 6ffb628 | U4-living-docs |
| src/partner-site/docs/test-coverage.md | 6ffb628 | U4-living-docs |
| src/webhook-dispatcher/deploy/compose.trust.yaml | new | U4-living-docs |
| src/partner-receiver/docs/README.md | 47ad832 | U4-living-docs |
| src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts | 6ffb628 | U4-living-docs |
| docs/mac-run-guide.md | 6ffb628 | U4-living-docs |
| docs/architecture-overview.md | 6ffb628 | U4-living-docs |
| docs/component-registry.md | 6ffb628 | U4-living-docs |
| docs/decisions-index.md | 6ffb628 | U4-living-docs |
| docs/dependency-graph.md | 6ffb628 | U4-living-docs |
| product.yml | 6ffb628 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-tls-in-services | none | src/core-api/src/tls.ts, src/core-api/src/server.ts, src/core-api/src/app.ts, src/core-api/src/stop-rule.ts, src/webhook-dispatcher/src/tls.ts, src/webhook-dispatcher/src/server.ts, src/webhook-dispatcher/src/app.ts, src/webhook-dispatcher/src/stop-rule.ts, src/partner-portal/src/tls.ts, src/partner-portal/src/server.ts, src/partner-portal/src/app.ts, src/partner-portal/src/stop-rule.ts, src/partner-receiver/src/tls.ts, src/partner-receiver/src/server.ts, src/partner-receiver/src/app.ts, src/partner-receiver/src/stop-rule.ts, src/partner-bff/src/tls.ts, src/partner-bff/src/server.ts, src/partner-bff/src/app.ts, src/partner-bff/src/stop-rule.ts, src/partner-site/src/tls.ts, src/partner-site/src/server.ts, src/partner-site/src/app.ts, src/partner-site/src/stop-rule.ts, src/core-api/tests/unit/test-req-1801-start-check.test.ts, src/core-api/tests/unit/test-req-1802-https-service.test.ts, src/core-api/tests/unit/certificates.ts, src/webhook-dispatcher/tests/unit/test-req-1801-start-check.test.ts, src/partner-portal/tests/unit/test-req-1801-start-check.test.ts, src/partner-receiver/tests/unit/test-req-1801-start-check.test.ts, src/partner-bff/tests/unit/test-req-1801-start-check.test.ts, src/partner-site/tests/unit/test-req-1801-start-check.test.ts | 1 | The outbound check uses its loopback rule | none |
| U2-outbound-check | U1-tls-in-services | src/partner-bff/src/settings.ts, src/partner-portal/src/settings.ts, src/webhook-dispatcher/src/settings.ts, src/partner-site/src/settings.ts, src/partner-bff/src/receiver-client.ts, src/partner-portal/src/svix-api.ts, src/webhook-dispatcher/src/svix-api.ts, src/core-api/src/events/settings.ts, src/core-api/tests/unit/test-req-1803-outbound-check.test.ts, src/partner-bff/tests/unit/test-req-1803-outbound-check.test.ts, src/partner-portal/tests/unit/test-req-1803-outbound-check.test.ts, src/webhook-dispatcher/tests/unit/test-req-1803-outbound-check.test.ts, src/partner-site/tests/unit/test-req-1803-outbound-check.test.ts | 2 | It uses the finished module | none |
| U3-tls-flow | U1-tls-in-services, U2-outbound-check | src/partner-site/tests/system/req-1804-tls-flow.spec.ts | 3 | It drives the finished services | ports 3300 to 3500 |
| U4-living-docs | U1-tls-in-services, U2-outbound-check, U3-tls-flow | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/webhook-dispatcher/docs/risk.md, src/webhook-dispatcher/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/risk.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/risk.md, src/partner-bff/docs/test-coverage.md, src/partner-site/component.yml, src/partner-site/docs/interface-contract.md, src/partner-site/docs/quirks.md, src/partner-site/docs/risk.md, src/partner-site/docs/test-coverage.md, src/webhook-dispatcher/deploy/compose.trust.yaml, src/partner-receiver/docs/README.md, src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts, docs/mac-run-guide.md, docs/architecture-overview.md, docs/component-registry.md, docs/decisions-index.md, docs/dependency-graph.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one depends on the last.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | An operator has a certificate from some authority | The service stays on loopback |
| A-002 | A proxy that ends TLS can speak TLS to the service | The proxy must run on the same host |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
