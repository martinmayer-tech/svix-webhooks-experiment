# aws-hosting: interface contract

## Stacks

| Template | Default stack name | Needs first |
|----------|--------------------|-------------|
| `registry.yaml` | `webhooks-registry` | nothing |
| `system.yaml` | `webhooks` | The images, and the system secret |
| `partner.yaml` | `webhooks-{partner}` | The system stack, a registered endpoint, and the partner secret |

## Parameters of `system.yaml`

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `Domain` | The domain that holds each host name | none |
| `HostedZoneId` | The public Route 53 zone of the domain | none |
| `RegistryStack` | The name of the registry stack | `webhooks-registry` |
| `ImageTag` | The tag of the six service images | none |
| `SecretArn` | The full ARN of the system secret | none |
| `PartnerKeys` | `on` once the secret holds `CORE_API_PARTNER_KEYS` | `off` |
| `AlarmEmail` | The address that gets each alarm | none |
| `BackupDays` | The days of database backups, from 1 to 35 | `1` |

## Parameters of `partner.yaml`

| Parameter | Meaning | Default |
|-----------|---------|---------|
| `PartnerName` | 2 to 20 lower-case letters and digits. It starts with a letter, and is not `api` or `portal` | none |
| `Slot` | A number from 1 to 999 that no other partner stack uses | none |
| `SystemStack`, `RegistryStack` | The names of the other stacks | `webhooks`, `webhooks-registry` |
| `ImageTag` | The tag of the six service images | none |
| `SecretArn` | The full ARN of the partner secret | none |
| `AuthType` | `none`, `bearer`, `apiKey`, or `basic`, as in the portal | `bearer` |
| `ApiKeyHeader`, `BasicUsername` | The public half of those two auth types | `X-API-Key`, `webhooks` |

## Host names

| Host | Service |
|------|---------|
| `api.{domain}` | `core-api` |
| `portal.{domain}` | `partner-portal` |
| `{partner}-receiver.{domain}` | `partner-receiver` |
| `{partner}-bff.{domain}` | `partner-bff` |
| `{partner}.{domain}` | `partner-site` |

Any other host gets 404. Port 80 redirects to 443.

## Secrets

Each secret is one JSON object in AWS Secrets Manager. A task does not start when a key is missing.

| Secret | Keys |
|--------|------|
| System | `CORE_API_KEYS`, `PORTAL_OPERATOR_TOKEN`, `SVIX_JWT_SECRET`, `SVIX_AUTH_TOKEN`, and `CORE_API_PARTNER_KEYS` with `PartnerKeys=on` |
| Partner | `RECEIVER_SIGNING_SECRET`, `RECEIVER_READ_TOKEN`, `BFF_SIGN_IN_TOKEN`, and the key of the auth type |

The auth type decides the last key: `RECEIVER_AUTH_TOKEN`, `RECEIVER_API_KEY`, or `RECEIVER_BASIC_PASSWORD`.

`system.yaml` makes the database password itself.

## Alarms

Each alarm sends an email at its start and at its end. Its name follows the name of its stack, as in `webhooks-lost-events`.

| Alarm | Starts when |
|-------|-------------|
| `lost-events` | A service drops one event |
| `outbox-faults` | `core-api` fails to reach the bus, or to write its outbox file |
| `dead-letters` | One event sits in the dead-letter queue |
| `failed-events` | The dispatcher keeps events for a retry for 3 minutes |
| `old-events` | The dispatcher leaves an event unread for over 300 s |
| `api-down`, `hub-down`, `partner-down` | A task has no healthy target for 5 minutes, or reports nothing |
| `server-errors` | The services give 5 or more 5xx replies in 5 minutes |
| `no-answer` | The load balancer finds no working service for 5 or more calls in 5 minutes |
| `database-space` | The Svix database has under 2 GB of free space |
| `stopped-queue` | Svix fails to read its queue in Valkey for 3 minutes |
| `retry-memory` | The Valkey node is over 75% full |
| `api-memory`, `hub-memory` | A task uses over 85% of its memory for 15 minutes |
| `lost-traces` | A service or a collector fails to send its traces |

`partner-down` sits in each partner stack. The other 15 sit in `system.yaml`, with one dashboard.

## Event archive

The bus keeps each event of `core-api` for 14 days. The outputs `EventArchiveArn`, `EventBusArn`, and `EventRuleArn` are the three addresses that a replay needs.

## Log metrics

The namespace is the name of the system stack.

| Metric | Counts |
|--------|--------|
| `LostEvents`, `OutboxFaults`, `QueueFaults`, `LostTraces` | Log lines with fixed messages |
| `EventsSent`, `EventsFailed` | The `sent` and `failed` fields of the `dispatch batch` line |

## Secret maker

`npm run -s make-secrets system` prints the first four system keys. `npm run -s make-secrets partner` prints every partner key but `RECEIVER_SIGNING_SECRET`, which the portal makes. Any other word gives exit code 1. The Svix token lasts for ten years.
