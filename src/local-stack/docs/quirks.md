# local-stack: Quirks

Last updated: 0000002-platform-skeleton

- **The Compose file sits at the repo root.** The criterion runs `docker compose up --wait` from the root, so the file lives there and not under `src/local-stack/` (ADR-0002).
- **The init script runs once.** PostgreSQL runs `postgres/init/` only on an empty data volume. After a change to it, run `docker compose down --volumes`.
- **The PostgreSQL health check uses TCP.** The init server listens on the socket only. A TCP check passes only after init ends, so Svix never meets a missing `svix` database.
- **The env script also fills `POSTGRES_PASSWORD`.** REQ-003 first named only the Svix secret. The script fills both, so the repo holds no database password.
- **Image pulls in this session.** Docker Hub answered 429 during P2. The agent pulled `postgres:16`, `redis:7`, and `svix/svix-server:v1.105.0` from `mirror.gcr.io` and tagged them locally. The Compose file names the Docker Hub images.
- **Component manifests omit the web toolkit key of the `stack` section.** The pack suite `test-0000042-req-010-pack-wording-allowlist.sh` bans the key name in tracked files outside its allowlist. Neither component uses a web toolkit, so the manifests leave the key out.
