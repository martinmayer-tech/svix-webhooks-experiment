# webhook-dispatcher

The dispatcher reads `core-api` events from an SQS queue and creates one Svix message per event in every application. See [purpose.md](purpose.md).

## Run the unit tests

The unit tests need no network and no Svix server.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/webhook-dispatcher
```

## Run the system tests

The system tests need Svix server v1.105.0 with PostgreSQL 16. The test run starts `core-api`, the dispatcher, and a fake that speaks SQS and EventBridge.

1. Choose a database password and a JWT secret. Export them in your shell.

   ```sh
   export SVIX_DB_PASSWORD={db-password}
   export SVIX_JWT_SECRET={jwt-secret}
   ```

2. Start Svix and PostgreSQL with the Compose file.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml up -d
   ```

3. Point the tests at the server.

   ```sh
   export SVIX_SERVER_URL=http://127.0.0.1:8071
   ```

4. Run the tests from the repo root.

   ```sh
   npm run test:system -w @svix-webhooks-experiment/webhook-dispatcher
   ```

5. Stop the containers and delete the volume.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   ```

The tests sign a Svix token from `SVIX_JWT_SECRET`. The repo holds no token and no secret.

## Send spans

Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP/HTTP collector, such as `http://127.0.0.1:4318`. The service then sends its spans as `webhook-dispatcher`, and each request log line carries `trace_id` and `span_id`. With the variable unset, the service sends no span. See [the tracing README](../../tracing/docs/README.md).

## Run the check against AWS

The Mac run guide holds the steps for a real queue and rule. See [Svix dispatch check](../../../docs/mac-run-guide.md#svix-dispatch-check).
