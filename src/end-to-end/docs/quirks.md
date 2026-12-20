# end-to-end: quirks

## Child environments take an allowlist

Each child and the Chromium browser inherit five runner keys only: `PATH`, `HOME`, `TMPDIR`, `LANG`, and `TZ`. So no runner token, `AWS_` value, loader option, or `E2E_` run secret reaches them. The support then passes each child only the values it needs. The plan named a denylist of `AWS_`, `OTEL_`, and `TRACE_`. The P3 security review found that a denylist let other runner tokens through.

## Fake AWS runs in the test process

Fake AWS is the dispatcher's `tests/system/fake-aws.ts`. It runs inside the test process on a free port, not as a child. A recording front on port 4040 forwards each call to it. The front records each `PutEvents` entry, so the spec knows the event id of each write. `core-api` publishes through the front, and the dispatcher reads the queue through it.

## The secret scan covers more than the plan named

The scan holds 21 values. As well as the run secrets and the partner token, it holds the Svix signing key `SVIX_JWT_SECRET`. It holds each signing secret with and without its `whsec_` prefix. It also holds the Base64 Basic credentials that the receiver reads in the auth header.

## REQ-902 starts no partner site

The edge-case spec starts 11 processes, not 12. No edge case reads the site page, so its stack skips `partner-site` on 3830. REQ-901 starts the site through `EndToEndStack.startSite`.

## The full flow needs 12 writes for 11 types

ADR-0008 refuses to delete a customer that an order references. So the spec creates a second customer and deletes that one. Each BFF then lists 12 events, with two `customer.created` events. The site page shows 12 rows.

## Each spec file starts its own stack

The two spec files each start and stop their own stack, so the suite starts its children twice. They share the same ports, so Playwright runs them one after the other with one worker. The specs start their children themselves, not through Playwright `webServer`. `webServer` passes the whole runner environment to each command, and no child may inherit an `AWS_` value.
