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

## Secret maker

`npm run -s make-secrets system` prints the first four system keys. `npm run -s make-secrets partner` prints every partner key but `RECEIVER_SIGNING_SECRET`, which the portal makes. Any other word gives exit code 1. The Svix token lasts for ten years.
