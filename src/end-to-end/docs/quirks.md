# end-to-end: quirks

## Child environments drop the E2E_ variables

Each child loses every `E2E_` variable, as well as each `AWS_`, `OTEL_`, and `TRACE_` variable and `SVIX_JWT_SECRET`. The config holds the run secrets in `E2E_TEST_` variables, so no child sees a secret it does not own. Each child gets only its own values, through the extra values the support passes. The plan named only `AWS_`, `OTEL_`, and `TRACE_` at first.

## Fake AWS runs in the test process

Fake AWS is the dispatcher's `tests/system/fake-aws.ts`. It runs inside the test process on a free port, not as a child. A recording front on port 4040 forwards each call to it. The front records each `PutEvents` entry, so the spec knows the event id of each write. `core-api` publishes through the front, and the dispatcher reads the queue through it.

## The secret scan covers more than the plan named

The scan holds 21 values. Beside the run secrets and the partner token, it holds the Svix signing key `SVIX_JWT_SECRET`. It holds each signing secret with and without its `whsec_` prefix. It also holds the Base64 Basic credentials that the receiver reads in the auth header.

## REQ-902 starts no partner site

The edge-case spec starts 11 processes, not 12. No edge case reads the site page, so its stack skips `partner-site` on 3830. REQ-901 starts the site through `EndToEndStack.startSite`.

## The full flow needs 12 writes for 11 types

ADR-0008 refuses to delete a customer that an order references. So the spec creates a second customer and deletes that one. Each BFF then lists 12 events, with two `customer.created` events. The site page shows 12 rows.

## Each spec file starts its own stack

The two spec files each start and stop a full stack, so the suite starts its children twice. They share the same ports, so Playwright runs them one after the other with one worker. The specs start their children themselves, not through Playwright `webServer`. `webServer` passes the whole runner environment to each command, and no child may inherit an `AWS_` value.
