# Data Contract - partner-portal

**Component:** partner-portal
**Feature:** 0000022-partner-portal
**Owner:** partner-portal
**Schema Version:** none

> The portal has no database or table. Svix holds its data. This contract names what the portal owns in Svix and what each record holds.

## Owned records in Svix

The portal writes these records only through the Svix API.

### Partner application

| Field | Holds |
|-------|-------|
| `id` | The Svix application id. It is the partner id |
| `uid` | A random UUID that the portal sends with the create (ADR-0042). An application from before version 0.14.0 holds none and needs none |
| `name` | The partner name, 1 to 100 characters |
| `metadata.kind` | `partner`. It marks portal applications |
| `metadata.tokenSha256` | The SHA-256 hex of the full partner token. A new application holds `pending` until the portal writes the hash |
| `metadata.stagedTokenSha256` | One or two more accepted hashes, with a space between them. A reissue adds the key and its last write drops it (ADR-0051) |

The token takes the form `pp.{partnerId}.{secret}`. Svix never holds the token itself.

### Endpoint

| Field | Holds |
|-------|-------|
| `id` | The Svix endpoint id |
| `uid` | A random UUID that the portal sends with the create (ADR-0042). An endpoint from before version 0.14.0 holds none and needs none |
| `url`, `description`, `eventTypes` | The values the partner chose. An empty `eventTypes` means every type |
| `metadata.authType` | `none`, `bearer`, `apiKey`, or `basic` |
| `metadata.headerName` | The API key header name. Set for `apiKey` only |
| `metadata.username` | The Basic username. Set for `basic` only |

### Endpoint headers

| Auth type | Svix header |
|-----------|-------------|
| `none` | none |
| `bearer` | `Authorization: Bearer {token}` |
| `apiKey` | `{headerName}: {key}` |
| `basic` | `Authorization: Basic {base64(username:password)}` |

Secrets live only in the Svix endpoint headers. They never appear in metadata, a response, or a log. Svix masks only `Authorization` and `X-Api-Key`. A custom key header returns its value to a holder of the Svix token (see [quirks.md](quirks.md)).

## Invariants

- The portal returns no token hash, token, or auth secret in any response after creation.
- Every request reads and writes only inside the application that the verified token names.
- Endpoint metadata holds no secret.
- No reply and no log line holds a `uid`. The portal uses it only to undo its own create, and its routes accept only `app_` and `ep_` ids.
- An endpoint with auth headers delivers only after Svix stores its headers.
- `webhook-dispatcher` lists application ids and creates messages. It never writes an application.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| none | 0.5.0 | The portal has no schema. Svix owns its own tables | n/a | no |
