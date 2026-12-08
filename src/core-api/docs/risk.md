# core-api: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The routes drift from `openapi.yaml` | low | high | The parity test and the response validation in tests |
| A timing leak in the key check | low | medium | SHA-256 digests compared with `crypto.timingSafeEqual` |
| A restart loses all data | high | low | Accepted. The north star allows in-memory data |
| An order total passes `Number.MAX_SAFE_INTEGER` | low | medium | Caps on line count and quantity, and a total check that returns 422 |
| Customer emails reach the logs | low | medium | The logger records no request bodies. A unit test checks the log of a customer create |
| A reference check and its write interleave | low | low | No `await` sits between a check and its write |
