# end-to-end: interface contract

The suite serves no API. Its inputs are the public contracts it calls and two settings. Its outputs are pass signals.

## Pass signals

| Command | Signal |
|---------|--------|
| `npm run test:system -w src/end-to-end` | Playwright exit code. Exit 0 only when every REQ-901 to REQ-903 check holds |
| `npm test -w src/end-to-end` | Vitest exit code for the REQ-904 guide check |

Playwright runs with one worker and no retries. The CI `test:system` step runs the suite with every other workspace.

## Settings

| Variable | Use |
|----------|-----|
| `SVIX_SERVER_URL` | The base URL of the local Svix server. Required |
| `SVIX_JWT_SECRET` | The secret that the Svix server signs tokens with. Required. The config signs a Svix token from it |

`playwright.config.ts` throws before any test when a variable is unset, and the error names it. The config then makes each run secret once with `??=` as an `E2E_TEST_` variable. Each value is new for each run. The run secrets are these:

- the Svix token
- the `core-api` key
- the operator token
- the Bearer token
- the API key
- the Basic password
- four read tokens, one per receiver

## Contracts the suite calls

| Contract | Calls |
|----------|-------|
| `src/core-api/openapi.yaml` | Category, product, customer, and order writes that emit the 11 event types, and one rejected product create |
| `src/partner-portal/openapi.yaml` | Partner create, endpoint list, and signing secret read |
| The portal page | Sign-in, endpoint register for each auth type, and endpoint delete |
| `src/partner-bff/openapi.yaml` | `GET /v1/webhooks?limit=100` on each of four BFFs |
| The partner site page | The webhook rows and the `order.created` detail in Chromium |
| Svix API | `DELETE /api/v1/app/{id}/` at the end of each spec file, for the run's application |

The suite writes only through these contracts. It reads no service store.

## Child environment

Each child and the Chromium browser inherit five runner keys only: `PATH`, `HOME`, `TMPDIR`, `LANG`, and `TZ`. The allowlist reads key names first, so the support reads no other runner value. The child then takes `AWS_ACCESS_KEY_ID=test`, `AWS_SECRET_ACCESS_KEY=test`, `AWS_REGION=eu-west-2`, and `HOST=127.0.0.1`. No child gets an OTLP endpoint, so tracing stays off.

## Ports

| Port | Process |
|------|---------|
| 3800 | `core-api` |
| 3801 | `webhook-dispatcher` |
| 3802 | `partner-portal`, with `PORTAL_ALLOW_HTTP=true` and `PORTAL_ALLOW_PRIVATE_HOSTS=true` |
| 3810 to 3813 | `partner-receiver` for None, Bearer, API key, and Basic |
| 3820 to 3823 | `partner-bff`. BFF 382n reads receiver 381n |
| 3830 | `partner-site`, which reads the Bearer BFF on 3821. REQ-901 only |
| 4040 | The fake AWS front in the test process |

No other workspace uses these ports.

## Stack support

`tests/system/support.ts` exports `EndToEndStack`. Each spec file starts its stack through it.

| Method | Use |
|--------|-----|
| `startCore(partnerCount)` | Starts fake AWS, the dispatcher, and the portal. Creates the partners, one by default, then starts `core-api` with a key for each |
| `signIn(page)` | Signs in to the portal page with the partner token |
| `listEndpoints()` | Lists the partner's endpoints through the portal API |
| `readSigningSecrets()` | Reads each endpoint's signing secret, keyed by receiver port |
| `startPartnerPaths(options)` | Starts four receivers, then four BFFs. `siteBffPort` names the BFF that allows the site origin |
| `startSite(bffPort)` | Starts the partner site against one BFF |
| `stop()` | Stops every child, deletes each Svix application, and closes fake AWS. Each step runs after a partial start too |
