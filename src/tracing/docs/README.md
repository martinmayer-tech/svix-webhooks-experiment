# tracing

`tracing` starts the OpenTelemetry trace SDK for one service and makes one Fastify server span per request. It also holds the ADOT collector configs. See [purpose.md](purpose.md).

## Use it in a service

1. Add `@svix-webhooks-experiment/tracing` 0.8.0 to the service `package.json`.

2. Call `startTracing` before the app starts. Keep the handle, and call `shutdown()` on `SIGTERM` and `SIGINT`.

   ```ts
   const tracing = startTracing('core-api', process.env);
   ```

3. Register `tracingPlugin` before the routes, so that the `incoming request` line carries the trace ids.

   ```ts
   await app.register(tracingPlugin);
   ```

With no `OTEL_EXPORTER_OTLP_ENDPOINT`, the service runs as before and sends no span. The settings and exports are in [interface-contract.md](interface-contract.md).

## Run the unit tests

The unit tests need no network and no collector. Each test starts its own in-memory exporter or local OTLP sink.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/tracing
```

## Run the system test

The system test starts a test sink on port 4319, fake AWS on port 4030, and the six services on ports 3700 to 3705. It needs a real Svix server that allows delivery to loopback.

1. Start Svix as the [partner-receiver README](../../partner-receiver/docs/README.md) says.

2. Set the three variables. `SVIX_JWT_SECRET` is the secret that the Svix server signs its tokens with.

   ```sh
   export TRACE_COLLECTOR_URL=http://127.0.0.1:4318
   export SVIX_SERVER_URL=http://127.0.0.1:8071
   export SVIX_JWT_SECRET={jwt-secret}
   ```

3. Run the spec.

   ```sh
   npm run test:system -w src/tracing
   ```

If no collector answers at `TRACE_COLLECTOR_URL`, the spec starts its own ADOT container, `ravintio-req805-collector`, with `collector/test.yaml`. It removes that container at the end. CI starts its own container, `adot-collector`, before the suite.

## Run the check on the Mac

For the CloudWatch export, see [CloudWatch tracing check in the Mac run guide](../../../docs/mac-run-guide.md#cloudwatch-tracing-check).
