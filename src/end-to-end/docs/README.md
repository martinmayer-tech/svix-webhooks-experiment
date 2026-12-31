# end-to-end

`end-to-end` proves the whole webhook chain in one Playwright run. It drives a `core-api` write through Svix to a row in the partner site page. It also keeps the Mac run guide coverage table complete. See [purpose.md](purpose.md).

## Run the unit test

The unit test needs no network and no service. It reads `plan/north-star.md` and `docs/mac-run-guide.md`.

```sh
npm ci
npm test --workspace @svix-webhooks-experiment/end-to-end
```

## Run the system specs

The specs start fake AWS on port 4040 and up to 12 child processes on ports 3800 to 3830. They need a real Svix server that allows delivery to loopback.

1. Start Svix as the [partner-receiver README](../../partner-receiver/docs/README.md) says.

2. Set the two variables. `SVIX_JWT_SECRET` is the secret that the Svix server signs its tokens with.

   ```sh
   export SVIX_SERVER_URL=http://127.0.0.1:8071
   export SVIX_JWT_SECRET={jwt-secret}
   ```

3. Run the specs.

   ```sh
   npm run test:system -w src/end-to-end
   ```

The REQ-2504 spec also needs Docker on Linux. It builds the six images and runs each service in a container (ADR-0059).

A missing variable stops the run before any test starts, and the error names the variable. Each spec file starts its own stack and stops it at the end. It also deletes the run's Svix application.

## Read the results

The REQ-903 check logs the flow time p95 over all 80 samples. It also logs the p95 and the largest sample for each BFF. A failed start shows the output of the child that failed. A secret scan finding names the source and never the value.

The ports, the settings, and the pass signals are in [interface-contract.md](interface-contract.md).
