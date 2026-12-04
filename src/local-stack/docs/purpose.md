# local-stack: Purpose

Last updated: 0000002-platform-skeleton

`local-stack` runs the third-party services that every component needs, for local work and CI. It owns `docker-compose.yml` at the repo root, `.env.example`, the `ensure-env` script, and the PostgreSQL init script.

It creates no tables and holds no application data. The Svix server owns the `svix` database and its Redis keys (ADR-0002).
