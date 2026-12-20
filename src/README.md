# src/

Components live here. Each component is a subfolder with a `component.yml` manifest.

See [plan/feature-structure.md](../plan/feature-structure.md) for the canonical layout.

| Component | Purpose |
|-----------|---------|
| [core-api](core-api/docs/purpose.md) | Partner CRUD API that publishes one event per write |
| [api-events](api-events/docs/purpose.md) | The 11 event schemas, types, and validator |
| [webhook-dispatcher](webhook-dispatcher/docs/purpose.md) | Sends each event to every Svix application |
| [partner-portal](partner-portal/docs/purpose.md) | Onboards partners and registers their endpoints in Svix |
| [partner-receiver](partner-receiver/docs/purpose.md) | Checks and keeps each Svix delivery for one partner endpoint |
| [partner-bff](partner-bff/docs/purpose.md) | Serves one partner's stored events as webhook views and a summary |
| [partner-site](partner-site/docs/purpose.md) | Serves one partner's page, which shows the webhooks that arrived through the BFF |
| [tracing](tracing/docs/purpose.md) | Starts OpenTelemetry tracing in each service, and holds the ADOT collector configs |
| [end-to-end](end-to-end/docs/purpose.md) | Proves the whole webhook chain in one Playwright run, as a test-only workspace |
