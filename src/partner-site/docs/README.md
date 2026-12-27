# partner-site

The site serves one partner's page. The page reads that partner's BFF from the browser and shows the webhooks that arrived. See [purpose.md](purpose.md).

## Run it locally

1. Start `partner-receiver` and `partner-bff`. See [the BFF README](../../partner-bff/docs/README.md). Start the BFF with `BFF_ALLOWED_ORIGIN=http://127.0.0.1:3500`, so that the page may call it. Note its `BFF_SIGN_IN_TOKEN`.

2. In another shell, start the site against the BFF. It listens on `http://127.0.0.1:3500/`.

   ```sh
   SITE_BFF_URL=http://127.0.0.1:3400 npm start --workspace @svix-webhooks-experiment/partner-site
   ```

3. Open `http://127.0.0.1:3500/` in a browser, and sign in with that token.

Any `HOST` beyond loopback needs TLS (ADR-0047). The settings are in [interface-contract.md](interface-contract.md).

## Run the unit tests

The unit tests need no network, no receiver, and no BFF.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/partner-site
```

## Run the system tests

The system tests start a receiver, a BFF, and the site, then drive the page in Chromium. They need no Svix server.

```sh
npx playwright install chromium
npm run test:system --workspace @svix-webhooks-experiment/partner-site
```

## Send spans

Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP/HTTP collector, such as `http://127.0.0.1:4318`. The service then sends its spans as `partner-site`, and each request log line carries `trace_id` and `span_id`. With the variable unset, the service sends no span. See [the tracing README](../../tracing/docs/README.md).

## Run the check on the Mac

For the steps, see [Partner site check in the Mac run guide](../../../docs/mac-run-guide.md#partner-site-check).
