# service-images: interface contract

## Commands

| Command | Result |
|---------|--------|
| `npm run build` | One folder for each service in `src/service-images/dist/` |
| `npm run images` | The build, then six images named `svix-webhooks-experiment/{service}:{tag}` |

`IMAGE_TAG` sets the tag. The default is `local`. `IMAGE_PLATFORM` sets the processor, and the default is that of the machine.

## The folder of a service

| Path | Content |
|------|---------|
| `bin/server.mjs` | The service and all its packages |
| `bin/server.mjs.map` | Source file names and lines, with no source text |
| `bin/health-check.mjs` | The health check |
| `bin/make-certificate.mjs` | The certificate maker |
| `task/` | An empty folder, which the image serves as `/run/task` |
| `openapi.yaml` | The contract, for a service that has one |
| `public/` | The page, for `partner-portal` and `partner-site` |
| `schemas/` | The event schemas |

## The image

| Property | Value |
|----------|-------|
| User | 65532 |
| Entry point | `/nodejs/bin/node` |
| Working folder | `/app` |
| `HOST` | `0.0.0.0`, so the start needs `TLS_CERT_FILE` and `TLS_KEY_FILE` (ADR-0047) |
| `PORT` | `8080` |
| Stop | `SIGTERM`, then exit code 0 within 10 s |
| Volume | `/run/task`, which user 65532 can write |
| Bad or missing setting | Exit code 1, and the log names the setting |
| Health check | `/nodejs/bin/node bin/health-check.mjs`, with exit code 0 or 1 |

`/nodejs/bin/node bin/make-certificate.mjs` writes a self-signed certificate and its key to `TLS_CERT_FILE` and `TLS_KEY_FILE` (ADR-0062). It names `localhost` and `127.0.0.1`. The exit code is 1 when it can not write them.

The dispatcher finishes its last batch before it stops. If SQS does not answer, that can take up to 50 s, so give it a longer stop time.

With `EVENTS_PUBLISHER=eventbridge`, `core-api` also needs a folder for `EVENT_OUTBOX_FILE`. User 65532 must be able to write to it.

The health check calls `/health` in its own container and reads `HOST`, `PORT`, and `TLS_CERT_FILE`. It accepts any certificate, because the call never leaves the container.
