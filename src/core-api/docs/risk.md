# core-api: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The routes drift from `openapi.yaml` | low | high | The parity test and the response validation in tests |
| A timing leak in the key check | low | medium | SHA-256 digests compared with `crypto.timingSafeEqual` |
| A restart loses all data | high | low | Accepted. The north star allows in-memory data |
