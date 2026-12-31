# Decisions Index

> This doc lists each decision record in `docs/adr/`.

## All decision records

| ADR | Title | Status |
|-----|-------|--------|
| [ADR-0001](adr/0001-roadmap-split.md) | Roadmap split for the Svix partner webhooks proof | accepted |
| [ADR-0002](adr/0002-typescript-fastify-workspace.md) | TypeScript, Fastify, and npm workspaces | accepted |
| [ADR-0003](adr/0003-contract-first-routes.md) | Contract-first routes from openapi.yaml | accepted |
| [ADR-0004](adr/0004-core-api-in-memory-data.md) | core-api owns its data in memory | accepted |
| [ADR-0005](adr/0005-api-key-auth.md) | API key auth for core-api | accepted |
| [ADR-0006](adr/0006-support-libraries-and-version-holds.md) | Support libraries and version holds | accepted |
| [ADR-0007](adr/0007-order-model.md) | Orders snapshot prices and follow a status machine | accepted |
| [ADR-0008](adr/0008-referential-integrity.md) | core-api checks references and refuses orphaning deletes | accepted |
| [ADR-0009](adr/0009-api-events-package.md) | Event schemas live in a shared api-events package | accepted |
| [ADR-0010](adr/0010-event-outbox.md) | core-api owns an in-memory outbox with at-least-once delivery | accepted |
| [ADR-0011](adr/0011-eventbridge-client-and-settings.md) | Publish with the AWS SDK EventBridge client behind a settings switch | accepted |
| [ADR-0012](adr/0012-improve-and-measure.md) | Measure every feature on one scoreboard and add improvement rows | accepted |
| [ADR-0013](adr/0013-sqs-dispatch-queue.md) | Carry events from EventBridge to the dispatcher through an SQS queue | accepted |
| [ADR-0014](adr/0014-svix-tenancy-and-idempotency.md) | One Svix application per partner, with fan-out and eventId idempotency | accepted |
| [ADR-0015](adr/0015-svix-sdk-and-server.md) | Use the svix SDK 2.11.2 against Svix server v1.105.0 on PostgreSQL 16 | accepted |
| [ADR-0016](adr/0016-test-rounds.md) | Run five test-and-fix rounds after roadmap row 8 | accepted |
| [ADR-0017](adr/0017-partner-tokens-in-svix-metadata.md) | Partner tokens hashed in Svix application metadata | accepted |
| [ADR-0018](adr/0018-endpoint-auth-as-svix-headers.md) | Endpoint auth as Svix endpoint headers | accepted |
| [ADR-0019](adr/0019-svix-host-network-in-ci.md) | Run Svix on the CI host network with a loopback allowlist | accepted |
| [ADR-0020](adr/0020-one-receiver-and-bff-per-partner.md) | One receiver and one BFF process per partner | accepted |
| [ADR-0021](adr/0021-receiver-owns-events-in-memory.md) | The receiver owns received events in a capped memory store | accepted |
| [ADR-0022](adr/0022-receiver-check-order.md) | Receiver check order, 204 for repeats, and 401 with no detail | accepted |
| [ADR-0023](adr/0023-bff-loopback-without-sign-in.md) | BFF without user sign-in, bound to loopback with one CORS origin | accepted |
| [ADR-0024](adr/0024-static-site-with-cross-origin-bff-calls.md) | Static site page with direct cross-origin BFF calls | accepted |
| [ADR-0025](adr/0025-squash-merge-allow-rule.md) | Allow rule for the agent squash merge | accepted |
| [ADR-0026](adr/0026-opentelemetry-sdk-in-tracing-package.md) | OpenTelemetry JS SDK in a shared tracing package | accepted |
| [ADR-0027](adr/0027-trace-propagation-through-aws-and-svix.md) | Trace propagation through EventBridge, SQS, and Svix | accepted |
| [ADR-0028](adr/0028-adot-collector-and-credential-boundary.md) | ADOT collector from Docker Hub, with export to AWS on the Mac only | accepted |
| [ADR-0029](adr/0029-end-to-end-test-workspace.md) | A test-only end-to-end workspace that starts every service as a child process | accepted |
| [ADR-0030](adr/0030-core-api-fits-odd-input-to-its-contract.md) | core-api fits odd input to its contract at the boundary | accepted |
| [ADR-0031](adr/0031-receiver-id-check-and-bff-cursor-rule.md) | Receiver id check after the signature, and the BFF cursor rule | accepted |
| [ADR-0032](adr/0032-framework-errors-in-each-service-envelope.md) | Framework errors in each service envelope, and the dispatcher adopts the core-api envelope | accepted |
| [ADR-0033](adr/0033-portal-private-host-check.md) | The portal refuses private endpoint hosts unless PORTAL_ALLOW_HTTP is on | accepted |
| [ADR-0034](adr/0034-core-api-decimal-page-numbers-and-oversized-drop.md) | core-api reads page numbers as decimal digits and drops an oversized event at once | accepted |
| [ADR-0035](adr/0035-core-api-event-order-and-event-time.md) | core-api event order and event time | accepted |
| [ADR-0036](adr/0036-portal-undoes-half-done-svix-changes.md) | The portal undoes half-done Svix changes and refuses the header names Svix refuses | accepted |
| [ADR-0037](adr/0037-receiver-and-bff-input-checks.md) | Receiver secret and timestamp checks, and the BFF URL and summary rules | accepted |
| [ADR-0038](adr/0038-bounded-svix-calls-with-no-sdk-retries.md) | Bounded Svix calls with no SDK retries | accepted |
| [ADR-0039](adr/0039-raw-http-client-errors-in-each-envelope.md) | Raw HTTP client errors in each service envelope | accepted |
| [ADR-0040](adr/0040-core-api-body-charset-and-settings-rules.md) | core-api body charset and settings rules | accepted |
| [ADR-0041](adr/0041-bounded-sqs-calls-and-the-stop-rule.md) | Bounded SQS calls and one stop rule for every service | accepted |
| [ADR-0042](adr/0042-portal-undo-after-a-lost-create-reply.md) | The portal clears a create whose reply it never got | accepted |
| [ADR-0043](adr/0043-shared-input-rules-in-every-service.md) | The round 3 and 4 input rules reach every service | accepted |
| [ADR-0044](adr/0044-first-real-partner-roadmap.md) | Split the first real partner goal into six rows | accepted |
| [ADR-0045](adr/0045-rate-limits.md) | Rate limits in memory, with one small limiter per service | accepted |
| [ADR-0046](adr/0046-bff-sign-in-token-and-host-allowlist.md) | One sign-in token per BFF, held in page memory, and a host allowlist | accepted |
| [ADR-0047](adr/0047-tls-in-each-service.md) | TLS in each service, and no clear text beyond loopback | accepted |
| [ADR-0048](adr/0048-outbox-file.md) | core-api keeps its outbox in a local file | accepted |
| [ADR-0049](adr/0049-dispatch-at-scale.md) | 32 Svix calls in flight, and a measured partner count | accepted |
| [ADR-0050](adr/0050-portal-host-lookup.md) | The portal looks each host name up, and private hosts have their own switch | accepted |
| [ADR-0051](adr/0051-two-step-token-reissue.md) | A token reissue takes two writes | accepted |
| [ADR-0052](adr/0052-hosted-partner-roadmap.md) | Split the hosted partner goal into seven rows | accepted |
| [ADR-0053](adr/0053-one-owner-per-record.md) | Each customer and order has one partner, and its events go there only | accepted |
| [ADR-0054](adr/0054-partner-api-keys.md) | A partner key reaches the records of one partner | accepted |
| [ADR-0055](adr/0055-delivery-log-and-replay.md) | Partners read and repeat their deliveries through the portal | accepted |
| [ADR-0056](adr/0056-test-events-from-schema-examples.md) | A test event is the example of its event schema | accepted |
| [ADR-0057](adr/0057-endpoint-change-and-turn-on.md) | A new endpoint URL needs its auth again, and a turn-on checks the endpoint first | accepted |
| [ADR-0058](adr/0058-signing-secret-rotation.md) | Svix makes each new signing secret, and the old one signs for 24 hours more | accepted |
| [ADR-0059](adr/0059-bundles-and-images.md) | Each service ships as one bundle in a distroless image | accepted |
| [ADR-0060](adr/0060-trusted-proxy-addresses.md) | Each service takes the caller address from listed proxies only | accepted |
| [ADR-0061](adr/0061-aws-layout.md) | CloudFormation templates run the system on AWS Fargate, with one stack for each partner | accepted |
| [ADR-0062](adr/0062-certificate-at-start.md) | Each task makes its own certificate, and the outbox guard can move to a local folder | accepted |
| [ADR-0063](adr/0063-valkey-svix-queue.md) | Svix keeps its queue in Valkey on AWS | accepted |
| [ADR-0064](adr/0064-trace-trust.md) | A service trusts the trace of a caller on its own host only | accepted |
| [ADR-0065](adr/0065-alarms-from-logs-and-aws-metrics.md) | Alarms read AWS metrics and log lines, and the operations guide holds each repair | accepted |
| [ADR-0066](adr/0066-developer-page-in-the-portal.md) | The portal serves one public developer page, made from the event schemas | accepted |
| [ADR-0067](adr/0067-sample-receivers-with-no-package.md) | The sample receivers use no package | accepted |
| [ADR-0068](adr/0068-a-conflict-is-no-proof-of-delivery.md) | The dispatcher checks each 409, and keeps each event that it refuses | accepted |
| [ADR-0069](adr/0069-event-archive-on-the-bus.md) | The bus keeps an archive of 14 days for a replay | accepted |
| [ADR-0070](adr/0070-fifty-database-connections.md) | Svix opens at most 50 database connections | accepted |

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
