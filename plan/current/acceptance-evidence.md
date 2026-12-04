# Acceptance evidence - 0000002-platform-skeleton

## Checks

| Check | Result |
|-------|--------|
| Library audit | pass. `pino` is the preferred logger. No avoided library is installed |
| Semantic coverage | 5 requirements, 13 criteria. 11 verified by run, 2 (REQ-005) verified by the first CI run |
| Lint | exit 0, clean clone |
| Type check | exit 0, clean clone |
| Unit tests | 4 files, 18 tests passed, clean clone |
| Archetype gates | no gates installed, exit 0 |
| Pack suite against baseline | 3 new failed suites. Cycle 1 fixed 2. `test-0000493-req-004-handoff-text.sh` stays failed, see the build log |
| Self-correct cycles | 1 |

## CI

First run on the pushed branch: job `check` passed, job `stack` passed with every service healthy after 15 seconds.

## Security

No critical or high finding. P3 fixed medium finding S-001 (open ports) in `docker-compose.yml:15`. The run accepts medium finding S-002 (transitive npm advisories) and files it as backlog 0000019. See `security-report.md`.

## Execution

- `npm run stack:up` on empty volumes: every service healthy after 12 seconds.
- Svix answered 200 on health and on an authorised app list. PostgreSQL held the `svix` database. Kafka created and listed a topic.
- `platform-telemetry` logged one JSON line and sent one span. The Jaeger API listed the span under the logged trace id.
- Error paths: a missing template, an unset secret, and an unhealthy service each exit 1 with a clear message.
- Not verifiable: none.

## Docs edit pass

Changed docs: 4 living docs, `README.md`, 3 ADRs, and the change record. One cycle, inline. `prose-check.mjs check --files` exit 0.
