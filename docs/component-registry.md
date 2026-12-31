# Component Registry

> This doc lists each component in `src/` and links to its manifest and docs. Each manifest holds the component version and its feature id.

## Components

| Component | Manifest | Purpose doc | Interface contract | Owns data |
|-----------|----------|-------------|--------------------|-----------|
| core-api | [component.yml](../src/core-api/component.yml) | [purpose.md](../src/core-api/docs/purpose.md) | [interface-contract.md](../src/core-api/docs/interface-contract.md) | yes: products, categories, and the customers and orders of each partner in memory, and the event outbox in memory and a local file |
| api-events | [component.yml](../src/api-events/component.yml) | [purpose.md](../src/api-events/docs/purpose.md) | [interface-contract.md](../src/api-events/docs/interface-contract.md) | no |
| webhook-dispatcher | [component.yml](../src/webhook-dispatcher/component.yml) | [purpose.md](../src/webhook-dispatcher/docs/purpose.md) | [interface-contract.md](../src/webhook-dispatcher/docs/interface-contract.md) | no. Svix owns the applications, event types, and messages |
| partner-portal | [component.yml](../src/partner-portal/component.yml) | [purpose.md](../src/partner-portal/docs/purpose.md) | [interface-contract.md](../src/partner-portal/docs/interface-contract.md) | yes: partner applications with their token hashes, endpoints with their auth metadata, the `uid` of each, endpoint headers, and signing secrets, held in Svix. It reads Svix attempts and keeps none |
| partner-receiver | [component.yml](../src/partner-receiver/component.yml) | [purpose.md](../src/partner-receiver/docs/purpose.md) | [interface-contract.md](../src/partner-receiver/docs/interface-contract.md) | yes: the received events, in a capped memory store |
| partner-bff | [component.yml](../src/partner-bff/component.yml) | [purpose.md](../src/partner-bff/docs/purpose.md) | [interface-contract.md](../src/partner-bff/docs/interface-contract.md) | no. It reads events through the receiver API |
| partner-site | [component.yml](../src/partner-site/component.yml) | [purpose.md](../src/partner-site/docs/purpose.md) | [interface-contract.md](../src/partner-site/docs/interface-contract.md) | no. Its page reads webhooks through the BFF, and holds the sign-in token in memory only |
| tracing | [component.yml](../src/tracing/component.yml) | [purpose.md](../src/tracing/docs/purpose.md) | [interface-contract.md](../src/tracing/docs/interface-contract.md) | no. Each process holds its spans until export |
| end-to-end | [component.yml](../src/end-to-end/component.yml) | [purpose.md](../src/end-to-end/docs/purpose.md) | [interface-contract.md](../src/end-to-end/docs/interface-contract.md) | no. It writes only through public APIs |
| service-images | [component.yml](../src/service-images/component.yml) | [purpose.md](../src/service-images/docs/purpose.md) | [interface-contract.md](../src/service-images/docs/interface-contract.md) | no. It only packs the six services |
| aws-hosting | [component.yml](../src/aws-hosting/component.yml) | [purpose.md](../src/aws-hosting/docs/purpose.md) | [interface-contract.md](../src/aws-hosting/docs/interface-contract.md) | no. It describes the AWS resources, their alarms, and the event archive |

Each rate limit count lives in the memory of its own service for one minute (ADR-0045). No component shares a count.

Each service holds its own copy of `src/tls.ts` and serves HTTPS from two PEM files (ADR-0047). No component shares a certificate.

Each system suite that uses Svix deletes the Svix applications that it made (ADR-0049).
