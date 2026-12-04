# local-stack: Dependencies

Last updated: 0000002-platform-skeleton

| Dependency | Version | Kind | Purpose |
|------------|---------|------|---------|
| `postgres` | 16 | service | Databases for each owner, starting with `svix` |
| `redis` | 7 | service | Svix queue and cache |
| `apache/kafka` | 4.3.2 | service | Event broker in single-node KRaft mode |
| `svix/svix-server` | v1.105.0 | service | Webhook dispatch |
| `jaegertracing/all-in-one` | 1.76.0 | service | Trace store and UI |
| `tsx` | 4.23.15 | dev library | Runs the `ensure-env` script |
| Docker with Compose v2 | host | tool | Runs the stack |
