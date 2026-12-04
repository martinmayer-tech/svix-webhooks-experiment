# Verification Report - 0000002-platform-skeleton

## What ran

- Docker daemon 29.9.3 with Compose v5.7.1 in the session container.
- `npm run stack:up` on empty volumes, then probes against each service. The agent tore the stack down at the end of P3.
- `ensure-env.ts` through `npm run stack:env`, and through `tsx` in a scratch folder with no template.
- A scratch script that imports `platform-telemetry`, logs one line, and sends one span to Jaeger.

## Requirement coverage

| Requirement | Criterion | Test | Execution method | Outcome |
|-------------|-----------|------|------------------|---------|
| REQ-001 | AC-1 lint | none, the command is the check | `npm run lint` in a clean clone, exit 0 | verified |
| REQ-001 | AC-2 type check | none, the command is the check | `npm run typecheck` in a clean clone, exit 0 | verified |
| REQ-001 | AC-3 unit tests | all 4 test files | `npm test` in a clean clone: 4 files, 18 tests passed | verified |
| REQ-002 | AC-1 product id | `product-manifest.test.ts` | Test run reads `product.yml` | verified |
| REQ-002 | AC-2 component list | `product-manifest.test.ts` | Test run reads both `component.yml` files | verified |
| REQ-003 | AC-1 env on first run | `ensure-env.test.ts` | Moved `.env` aside and ran `npm run stack:env`: exit 0, both secrets 64 hex characters, mode 600, other lines equal to the template | verified |
| REQ-003 | AC-2 env kept | `ensure-env.test.ts` | Ran `npm run stack:env` again: message names the kept file, checksum unchanged | verified |
| REQ-003 | AC-3 stack healthy | CI job `stack` | `npm run stack:up` on empty volumes: exit 0 after 12 seconds, all 5 services healthy | verified |
| REQ-004 | AC-1 JSON log line | `logger.test.ts` | Scratch script printed one JSON line with level 30, `service`, `version`, and `msg` | verified |
| REQ-004 | AC-2 tracing endpoint | `tracing.test.ts` | Scratch script used the default endpoint, and Jaeger received the span | verified |
| REQ-004 | AC-3 start and shut down | `tracing.test.ts` | Scratch script exited 0 after `shutdown()`. Jaeger API listed trace `verify-span` with the logged trace id | verified |
| REQ-005 | AC-1 check job | CI | First CI run on the PR | pending CI, checked in P4 |
| REQ-005 | AC-2 stack job | CI | First CI run on the PR | pending CI, checked in P4 |

## Service probes

| Service | Probe | Observed |
|---------|-------|----------|
| postgres | `psql` query for database `svix` | one row, `svix` |
| svix | `GET /api/v1/health/` | 200 |
| svix | `GET /api/v1/app/` with a token from `svix-server jwt generate` | 200 |
| kafka | create and list topic `verify-step1` | topic created and listed |
| jaeger | `GET /` on 16686 and `POST /v1/traces` on 4318 | 200 and 200 |
| redis | Compose health check `redis-cli ping` | healthy |

## Error paths

| Path | Trigger | Observed |
|------|---------|----------|
| Missing template | `ensure-env.ts` in a folder with no `.env.example` | exit 1, message names the missing file |
| Unset secret | `docker compose --env-file /dev/null config` | exit 1, message `run npm run stack:env first` |
| Unhealthy in time | Removed `svix`, then `docker compose up --wait --wait-timeout 2` | exit 1, `application not healthy after 2s` |
| Recovery | `docker compose up --wait` | exit 0, all healthy |

## Not verifiable

None.
