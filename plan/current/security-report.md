# Security Report - Platform skeleton and local stack

**Skill:** [validate-and-accept](../skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Version:** 0.1.0

> It is advisory - the review makes no code changes. All findings require human review before action.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** platform-telemetry, local-stack
**Review Scope:** all

No critical or high finding.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | config | local-stack | `docker-compose.yml` first published Redis with no password, plus PostgreSQL, Kafka, and Svix, on every host interface | Bind each port to `127.0.0.1` | mitigated in P3 (`docker-compose.yml:15`, `:30`, `:40`, `:72`, `:89`) |
| S-002 | medium | dependency | platform-telemetry | 5 moderate npm advisories (`glob`, `minimatch`, `rimraf`, `gaxios`, `gcp-metadata`) arrive through `@opentelemetry/auto-instrumentations-node` 0.84.1 | Recheck on the next OpenTelemetry release, or narrow the instrumentations | accepted, backlog 0000019 |
| S-003 | low | config | local-stack | `.env` holds the PostgreSQL password and the Svix JWT secret in plain text | Keep `.env` git-ignored with mode 0600. `ensure-env.ts:37` writes it with `wx` and mode `0o600` | mitigated |
| S-004 | low | injection | local-stack | `ensure-env.ts` reads `.env.example` from the repo root | The script copies lines as they are, fills only exact `KEY=` lines, and refuses a template over 64 KiB (`ensure-env.ts:34`) | mitigated |
| S-005 | low | data-exposure | platform-telemetry | `createLogger` sets no redaction, so a later service could log a secret field | Add pino `redact` paths when a service first logs request data | open, for step 2 onward |
| S-006 | informational | config | platform-telemetry | Spans leave over plain HTTP to the OTLP endpoint | Local stack only. Use TLS for any remote collector | accepted |

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| `glob`, `minimatch`, `rimraf` (transitive) | via auto-instrumentations | GHSA advisories, moderate | medium | accept-risk, backlog 0000019 |
| `gaxios`, `gcp-metadata` (transitive) | via auto-instrumentations | follow the advisories above | medium | accept-risk, backlog 0000019 |
| direct dependencies | see `package.json` files | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| Network access to dev services | A host on the same network connects to Redis or Kafka | local-stack | low | medium | Ports bound to `127.0.0.1` | none |
| Committed secret | A developer commits `.env` | local-stack | low | high | `.gitignore:15`, empty secrets in `.env.example`, CI job fails on a committed ignored file | none |
| Secret in logs | A service logs a token field | platform-telemetry | low | medium | none yet | S-005 |

## Risk register cross-check

| Risk | Status after P3 |
|------|-----------------|
| R-001 image pull rate limits | open. CI retries the pull up to 3 times |
| R-002 slow Kafka start | mitigated. Local start took 12 seconds |
| R-003 image tag drift | mitigated. Every tag is fixed |
| R-004 committed secret | mitigated |
| R-005 shutdown with no collector | mitigated. A unit test covers it |

## Recommendations

1. Add pino `redact` paths when step 2 adds request logging (S-005).
2. Recheck the OpenTelemetry advisories on upgrade (S-002).
