# Component Registry

> This doc lists each component in `src/` and links to its manifest and docs. Each manifest holds the component version and its feature id.

## Components

| Component | Manifest | Purpose doc | Owns data |
|-----------|----------|-------------|-----------|
| core-api | [component.yml](../src/core-api/component.yml) | [purpose.md](../src/core-api/docs/purpose.md) | yes: products, categories, customers, orders, and the event outbox, in memory |
| api-events | [component.yml](../src/api-events/component.yml) | [purpose.md](../src/api-events/docs/purpose.md) | no |
| webhook-dispatcher | [component.yml](../src/webhook-dispatcher/component.yml) | [purpose.md](../src/webhook-dispatcher/docs/purpose.md) | no. Svix owns the applications, event types, and messages |
| partner-portal | [component.yml](../src/partner-portal/component.yml) | [purpose.md](../src/partner-portal/docs/purpose.md) | yes: partner applications with their token hash, endpoints with their auth metadata, and endpoint headers, held in Svix |
| partner-receiver | [component.yml](../src/partner-receiver/component.yml) | [purpose.md](../src/partner-receiver/docs/purpose.md) | yes: the received events, in a capped memory store |
| partner-bff | [component.yml](../src/partner-bff/component.yml) | [purpose.md](../src/partner-bff/docs/purpose.md) | no. It reads events through the receiver API |
| partner-site | [component.yml](../src/partner-site/component.yml) | [purpose.md](../src/partner-site/docs/purpose.md) | no. Its page reads webhooks through the BFF |
| tracing | [component.yml](../src/tracing/component.yml) | [purpose.md](../src/tracing/docs/purpose.md) | no. Each process holds its spans until export |
| end-to-end | [component.yml](../src/end-to-end/component.yml) | [purpose.md](../src/end-to-end/docs/purpose.md) | no. It writes only through public APIs |
