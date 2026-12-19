# partner-site: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `fastify` 5.12.8 | Serves the page, the script, the config, and the contract, and sets the reply headers |

The page uses no framework and no build step. The browser runs `public/app.js` as written. The site holds no credential.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `api-events` | The site imports it | `EVENT_TYPES`, for `/config.json` and the type filter |
| `tracing` | The site imports it | `startTracing` and `tracingPlugin`. No site file imports an OpenTelemetry package (ADR-0026) |
| `partner-bff` | The page calls it from the browser | `GET /v1/summary`, `GET /v1/webhooks`, and `GET /v1/webhooks/{id}` across origins, with no credentials |

The site server makes no call to the BFF. Only the page in the browser calls it. The BFF must name the site origin in `BFF_ALLOWED_ORIGIN`.

## External services

| Service | Use |
|---------|-----|
| ADOT collector | With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the site sends its spans there over OTLP/HTTP (ADR-0028) |

The page in the browser sends no span.
