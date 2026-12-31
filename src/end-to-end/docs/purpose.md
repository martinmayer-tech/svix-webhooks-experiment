# end-to-end: purpose

`end-to-end` is a test-only workspace. It ships no service and owns no data (ADR-0029). Its two Playwright specs start the whole chain as child processes and judge it through public APIs and pages. Its Vitest test keeps the Mac run guide coverage table complete.

## Responsible for

- Starting fake AWS on 4040 and up to 12 child processes on 3800 to 3830, each with a filtered environment and the dummy AWS pair.
- Registering four endpoints, one per auth type, through the portal page.
- Driving 12 `core-api` writes for all 11 event types, and reading them through four BFFs and the site page.
- Proving that a rejected write, a deleted endpoint, and a stopped receiver each leave the other paths unchanged.
- Measuring the flow time p95 over 20 writes.
- Running the whole chain from the six images, with a new `core-api` container that delivers a waiting event (REQ-2504).
- Scanning every page, BFF reply, and process log for each run secret.
- Checking that the Mac run guide coverage table lists every north-star item and every Mac check.
- Deleting the run's Svix application and stopping every process it started.

## Not responsible for

- Trace checks. The `tracing` REQ-805 spec owns them.
- Single-hop system specs. Each service workspace owns its own.
- Fake AWS itself. `webhook-dispatcher` owns it in its test folder.
- Real AWS checks. The Mac run guide owns them.
- Fixing a service bug that a spec finds. That goes to the backlog or a test round (ADR-0016).
