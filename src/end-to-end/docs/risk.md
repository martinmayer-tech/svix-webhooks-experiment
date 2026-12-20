# end-to-end: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| Twelve child processes make the suite slow or flaky in CI (R-001) | medium | medium | Each process gets a health wait. Each check polls with a time limit and never sleeps a fixed time |
| A secret leaks into a page, a BFF reply, or a service log (R-004) | low | high | The secret scan covers 21 values over every page, BFF reply, and process log. A finding names the source, never the value |
| A child process inherits a session `AWS_` value (R-005) | low | high | Children and Chromium inherit an allowlist of five runner keys, and each child adds the dummy pair. The NFR-004 test checks the live child environment |
| The flow time p95 fails on a slow CI host (R-007) | low | medium | The target is 5 s against a measured p95 under 100 ms. The spec logs the p95 per BFF, so a slow host shows in the CI log |
