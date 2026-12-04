# Svix Webhooks Experiment

A prototype product API. Product changes flow out as Kafka events and as Svix webhooks.

## Requirements

- Node 22 and npm
- Docker with Compose v2

## Start

```bash
npm ci
npm run stack:up     # writes .env on first run, then waits up to 120 seconds for every service
npm test
npm run stack:down
```

`npm run stack:env` writes a git-ignored `.env` from `.env.example` with random secrets. It keeps an existing `.env`.

## Checks

| Command | Runs |
|---------|------|
| `npm run lint` | ESLint over the workspace |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |

## Local stack

| Service | Host port |
|---------|-----------|
| PostgreSQL 16 | 5432 |
| Redis 7 | 6379 |
| Kafka (KRaft) | 9092 |
| Svix server | 8071 |
| Jaeger UI, OTLP gRPC, OTLP HTTP | 16686, 4317, 4318 |

## Layout

- `src/platform-telemetry`: shared logger and tracing bootstrap.
- `src/local-stack`: env script, database init, and docs for `docker-compose.yml`.
- `plan/` and `docs/`: plans, ADRs, and living docs.
