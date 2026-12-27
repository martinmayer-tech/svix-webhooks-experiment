# partner-bff

The BFF reads one partner's receiver and serves webhook views and a summary for a site. See [purpose.md](purpose.md).

## Run it locally

1. Start `partner-receiver`. See [its README](../../partner-receiver/docs/README.md).

2. In a second shell, export the read token that the receiver uses. Make a sign-in token too. Then start the BFF against the receiver. It listens on `http://127.0.0.1:3400/`.

   ```sh
   export RECEIVER_READ_TOKEN={read-token}
   export BFF_SIGN_IN_TOKEN=$(openssl rand -hex 32)
   RECEIVER_URL=http://127.0.0.1:3300 npm start --workspace @svix-webhooks-experiment/partner-bff
   ```

3. Read the views.

   ```sh
   curl -sS -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/webhooks
   ```

Set `BFF_ALLOWED_ORIGIN` to let one site origin call the BFF from a browser. Any `HOST` beyond loopback needs TLS (ADR-0047). The settings are in [interface-contract.md](interface-contract.md).

## Run the unit tests

The unit tests need no network and no receiver.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/partner-bff
```

## Send spans

Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP/HTTP collector, such as `http://127.0.0.1:4318`. The service then sends its spans as `partner-bff`, and each request log line carries `trace_id` and `span_id`. With the variable unset, the service sends no span. See [the tracing README](../../tracing/docs/README.md).

## Run the check on the Mac

For the steps, see [Partner receiver and BFF check in the Mac run guide](../../../docs/mac-run-guide.md#partner-receiver-and-bff-check).
