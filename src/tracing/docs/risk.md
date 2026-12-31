# tracing: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| A span leaks a token, secret, query string, or payload value (R-001) | low | high | The export filter keeps allowlisted attributes only. The receiver sets event attributes after its checks. The REQ-805 spec scans every sink span |
| The agent uses the session's AWS variables (R-002) | low | high | No config, script, or CI step reads an AWS key. The system test passes only a short list of runner variables to its children. Only the Mac guide exports to AWS (ADR-0028) |
| The OpenTelemetry packages drift apart (R-006) | medium | low | Exact pins in this package only. The 3.x packages share one release line, and the 0.303.0 packages share another |
| ESM module patching fails under `tsx` (R-007) | medium | medium | No module patching. The plugin uses Fastify hooks, and the undici instrumentation uses diagnostics channels (ADR-0026) |
| A collector outage floods the logs (R-010) | medium | low | One warning a minute during a run of failed exports. Each export gives up after 1 s |
| A proxy on the same host that hides itself makes each caller look local (0000067 R-005) | low | low | The balancer always sends `X-Forwarded-For` |
