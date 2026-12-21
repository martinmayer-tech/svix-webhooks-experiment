# partner-site: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3500.

## Operations

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `getPage` | `GET /` | a browser | 200 with the page from `public/index.html` and the page policy |
| `getScript` | `GET /app.js` | a browser | 200 with the script from `public/app.js` and the page policy |
| `getConfig` | `GET /config.json` | the page | 200 `{ "bffUrl", "eventTypes" }` |

Every route is a `GET` with no auth. The site serves a page and no versioned API, so no path has a version prefix.

## Site config

`bffUrl` is the origin of `SITE_BFF_URL`. `eventTypes` holds the 11 `EVENT_TYPES` from `api-events`, in their order.

## Page policy

`/` and `/app.js` carry this `Content-Security-Policy`. `{bff-origin}` is the origin of `SITE_BFF_URL`.

```text
default-src 'self'; connect-src 'self' {bff-origin}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
```

Every reply carries `x-content-type-options: nosniff`, an unknown route included.

## BFF calls from the page

The page reads `/config.json`, then calls the BFF at `bffUrl`. Each call sends `credentials: 'omit'` and `cache: 'no-store'`.

| Page action | BFF call |
|-------------|----------|
| Load and **Refresh** | `GET /v1/summary` and `GET /v1/webhooks?limit=20` with the selected `eventType` |
| Filter change | `GET /v1/webhooks?limit=20` with the selected `eventType` |
| **Older page** | `GET /v1/webhooks?limit=20` with the selected `eventType` and the `nextCursor` as `cursor` |
| **Open** on a row | `GET /v1/webhooks/{id}` |

The BFF contract is `src/partner-bff/openapi.yaml`. A reply other than 200, a network fault, or a body that is not JSON shows the error state.

## Page states

| State | Text |
|-------|------|
| Loading | `Loading webhooks.` |
| Empty | `No webhooks yet.` |
| Error | `The webhook service is not reachable.` The page clears the rows, the summary, and the detail. It hides **Older page** |

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message" } }`.

| Status | Code | When |
|--------|------|------|
| 404 | `NOT_FOUND` | The route does not exist, or the framework raised a 4xx error, such as for a malformed or empty JSON body or a path with a broken percent code. The message is "The route does not exist." (REQ-1105) |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The reply carries one fixed message |

The site answers no 400. A framework 4xx error logs no line at error level. Any other fault logs one error line that names the error type only.

Each request logs one line with the method, the route, and the status code only.

## Spans

With tracing on, the site sends a `{method} {route template}` server span for each request as `partner-site`. The span carries the method, the route, and the status code only. The page in the browser makes no span.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SITE_BFF_URL` | An `http` or `https` URL with no path, query, fragment, or credentials | Required |
| `PORT` | 1 to 65535 | `3500` |
| `HOST` | An address | `127.0.0.1` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable. `src/settings.ts` exports `loadSettings`.
