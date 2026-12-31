# partner-portal

The portal lets an operator onboard partners and lets each partner register webhook endpoints in Svix. See [purpose.md](purpose.md).

## Run it locally

1. Start Svix and PostgreSQL. Choose a database password and a JWT secret, and export them in your shell.

   ```sh
   export SVIX_DB_PASSWORD={db-password}
   export SVIX_JWT_SECRET={jwt-secret}
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml up -d
   ```

2. Make a Svix token and an operator token in the shell.

   ```sh
   export SVIX_AUTH_TOKEN=$(docker compose -f src/webhook-dispatcher/deploy/compose.yaml exec -T svix svix-server jwt generate | tr -d '\r' | sed 's/^Token (Bearer): //')
   export PORTAL_OPERATOR_TOKEN=$(openssl rand -base64 32)
   ```

3. Start the portal. It listens on `http://127.0.0.1:3200/`.

   ```sh
   SVIX_SERVER_URL=http://127.0.0.1:8071 npm start --workspace @svix-webhooks-experiment/partner-portal
   ```

Set `PORTAL_ALLOW_HTTP=true` and `PORTAL_ALLOW_PRIVATE_HOSTS=true` to register a receiver on your own machine. Leave both unset in production. The portal then asks DNS about each endpoint host, so it needs a DNS server that knows public names. The settings are in [interface-contract.md](interface-contract.md).

## Run the unit tests

The unit tests need no network and no Svix server.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/partner-portal
```

## Run the system tests

The system tests need Svix server v1.105.0 with PostgreSQL 16. The tests run a receiver on `127.0.0.1`. Svix must reach that address and must allow delivery to it. Run no other system suite on the same Svix server at the same time. The dispatcher sends each product or category event to every partner there. Each suite that uses Svix deletes the partners that appeared during its run.

- Set `SVIX_WHITELIST_SUBNETS='["127.0.0.1/32"]'` on the Svix server. The setting is test-only. Production keeps the Svix default, which blocks private addresses.
- Run Svix on the host network, so that its loopback is yours. The `Start Svix server` step in `.github/workflows/ci.yml` shows the `docker run` command (ADR-0019). A bridge network, such as the default Compose network, can't reach a receiver on your loopback.

Then run the tests from the repo root. The browser tests need Chromium. Run `npx playwright install chromium` once.

```sh
export SVIX_SERVER_URL=http://127.0.0.1:8071
export SVIX_JWT_SECRET={jwt-secret}
npm run test:system -w @svix-webhooks-experiment/partner-portal
```

`SVIX_JWT_SECRET` must match the Svix server. The tests sign a Svix token from it and make an operator token per run. The repo holds no token and no secret.

## Send spans

Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP/HTTP collector, such as `http://127.0.0.1:4318`. The service then sends its spans as `partner-portal`, and each request log line carries `trace_id` and `span_id`. With the variable unset, the service sends no span. See [the tracing README](../../tracing/docs/README.md).

## Run the check on the Mac

For the steps, see [Partner portal check in the Mac run guide](../../../docs/mac-run-guide.md#partner-portal-check).
