# local-stack: Interface contract

Last updated: 0000002-platform-skeleton

## Commands

| Command | Effect |
|---------|--------|
| `npm run stack:env` | Writes `.env` from `.env.example` with random secrets. Keeps an existing `.env` |
| `npm run stack:up` | Runs `stack:env`, then `docker compose up --detach --wait --wait-timeout 120` |
| `npm run stack:down` | Stops the stack and keeps the volumes |

## Services

Every host port binds to `127.0.0.1` only.

| Service | Image | Host port | Compose address | Health check |
|---------|-------|-----------|-----------------|--------------|
| `postgres` | `postgres:16` | 5432 | `postgres:5432` | `pg_isready` over TCP |
| `redis` | `redis:7` | 6379 | `redis:6379` | `redis-cli ping` |
| `kafka` | `apache/kafka:4.3.2`, KRaft | 9092 | `kafka:29092` | `kafka-broker-api-versions.sh` |
| `svix` | `svix/svix-server:v1.105.0` | 8071 | `svix:8071` | `svix-server healthcheck` |
| `jaeger` | `jaegertracing/all-in-one:1.76.0` | 16686 UI, 4317 and 4318 OTLP | `jaeger:4318` | admin port 14269 |

## Variables

| Variable | Source | Used by |
|----------|--------|---------|
| `POSTGRES_USER` | `.env.example`, default `postgres` | `postgres`, `svix` |
| `POSTGRES_PASSWORD` | random, from `ensure-env` | `postgres`, `svix` |
| `POSTGRES_DB` | `.env.example`, default `app` | `postgres` |
| `SVIX_JWT_SECRET` | random, from `ensure-env` | `svix` |

Compose stops with `run npm run stack:env first` when a secret is unset.
