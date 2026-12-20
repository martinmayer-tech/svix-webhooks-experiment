# end-to-end: dependencies

## Libraries

The workspace has no runtime dependency (ADR-0029). It uses the root dev dependencies only.

| Library | Use |
|---------|-----|
| `@playwright/test` 1.63.0 | The system specs, with Chromium |
| `vitest` 5.1.2 | The REQ-904 guide check |
| `tsx` 4.23.15 | Runs each child service with `node --import tsx` |
| `typescript` 6.0.3 | The type check |

The full-flow spec imports `EVENT_TYPES` from `@svix-webhooks-experiment/api-events` through the workspace link.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `core-api` | The suite starts it and calls it | Writes through `src/core-api/openapi.yaml` |
| `webhook-dispatcher` | The suite starts it, and imports its fake AWS | `tests/system/fake-aws.ts` runs in the test process |
| `partner-portal` | The suite starts it and drives it | The portal page and `src/partner-portal/openapi.yaml` |
| `partner-receiver` | The suite starts four | One per auth type, each with its endpoint's signing secret |
| `partner-bff` | The suite starts four and reads them | `GET /v1/webhooks` in `src/partner-bff/openapi.yaml` |
| `partner-site` | The suite starts it and loads its page | The webhook rows and the order detail |
| `api-events` | The suite imports it | `EVENT_TYPES` |

No component depends on `end-to-end`.

## External services

| Service | Use |
|---------|-----|
| Svix server and PostgreSQL | Real deliveries to loopback receivers (ADR-0015, ADR-0019) |
| Chromium from Playwright | The portal and site pages |
