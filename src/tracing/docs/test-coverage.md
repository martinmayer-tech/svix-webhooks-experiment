# tracing: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-801 tracing package | 26 | none |
| REQ-803 tracing exports | 3 | none |
| REQ-804 log correlation | 5 | none |
| REQ-805 system trace flow | none | `tests/system/req-805-system-trace-flow.spec.ts` |
| REQ-806 Mac CloudWatch check | 19 | none |
| REQ-2701 trace trust | 12 | The REQ-805 spec keeps the trace of the BFF and its receiver |

The total is 65 unit tests in 5 files. The unit files are these:

- `tests/unit/test-req-801-tracing-package.test.ts` checks the settings, the server span, the allowlist, the client span, the collector-down path, and the X-Ray helpers.
- `tests/unit/test-req-803-tracing-exports.test.ts` checks that no service file imports an `@opentelemetry` package, and checks `recordDeliveryAttributes`.
- `tests/unit/test-req-804-log-correlation.test.ts` checks the `trace_id` and `span_id` log fields.
- `tests/unit/test-req-2701-trace-trust.test.ts` checks which caller keeps its trace, and that no flag hides a request.
- `tests/unit/test-req-806-mac-cloudwatch-check.test.ts` reads the CloudWatch section of `docs/mac-run-guide.md` and `collector/cloudwatch.yaml`.

The system spec holds 3 tests. It drives a product create, a Svix delivery, and a BFF read through a real ADOT collector. The component has no integration tests.

## Measured targets

Three runs of the system spec gave these values.

| Target | Limit | Measured p95 |
|--------|-------|--------------|
| `GET /api/v1/products/{id}` read, over 200 calls (NFR-001) | 100 ms | 2.8 to 3.6 ms |
| Export delay from reply end to sink arrival, over 20 creates (NFR-002) | 5 s | 276 to 345 ms |

## Commands

- Unit tests: see [Run the unit tests](README.md#run-the-unit-tests).
- System test: see [Run the system test](README.md#run-the-system-test).

## Criteria that other components cover

- REQ-802 runs in the `core-api` and `webhook-dispatcher` unit tests.
- REQ-803 runs in the unit tests of the portal, the receiver, the BFF, and the site.
- The CloudWatch export runs only in the Mac check. CI can't cover it.
