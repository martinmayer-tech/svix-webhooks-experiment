# partner-receiver

The receiver checks and keeps each Svix delivery for one partner endpoint. See [purpose.md](purpose.md).

## Run it locally

1. Register an endpoint through `partner-portal` and read its signing secret from `GET /v1/endpoints/{endpointId}/secret`.

2. Export the settings in your shell. Use the auth option and value that the endpoint holds. Make a read token with `openssl`.

   ```sh
   export RECEIVER_SIGNING_SECRET={whsec-secret}
   export RECEIVER_AUTH_TYPE=bearer
   export RECEIVER_AUTH_TOKEN={endpoint-bearer-token}
   export RECEIVER_READ_TOKEN=$(openssl rand -hex 32)
   ```

3. Start the receiver. It listens on `http://127.0.0.1:3300/`.

   ```sh
   npm start --workspace @svix-webhooks-experiment/partner-receiver
   ```

The settings are in [interface-contract.md](interface-contract.md). Set `HOST=0.0.0.0` with `TLS_CERT_FILE` and `TLS_KEY_FILE` when Svix runs elsewhere, as the Mac guide does (ADR-0047).

## Run the unit tests

The unit tests need no network and no Svix server.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/partner-receiver
```

## Run the system tests

The system tests need Svix server v1.105.0 with PostgreSQL 16, on the host network, with `SVIX_WHITELIST_SUBNETS='["127.0.0.1/32"]'`. The setting is test-only. The `Start Svix server` step in `.github/workflows/ci.yml` shows the `docker run` command (ADR-0019).

```sh
export SVIX_SERVER_URL=http://127.0.0.1:8071
export SVIX_JWT_SECRET={jwt-secret}
npm run test:system -w @svix-webhooks-experiment/partner-receiver
```

`SVIX_JWT_SECRET` must match the Svix server. The repo holds no token and no secret.

## Send spans

Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP/HTTP collector, such as `http://127.0.0.1:4318`. The service then sends its spans as `partner-receiver`, and each request log line carries `trace_id` and `span_id`. With the variable unset, the service sends no span. See [the tracing README](../../tracing/docs/README.md).

## Run the check on the Mac

For the steps, see [Partner receiver and BFF check in the Mac run guide](../../../docs/mac-run-guide.md#partner-receiver-and-bff-check).
