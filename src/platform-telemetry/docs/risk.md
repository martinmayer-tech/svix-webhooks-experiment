# platform-telemetry: Risk

Last updated: 0000002-platform-skeleton

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|------------|
| R-005 | Shutdown waits on an absent collector | medium | low | Export timeout of 2 seconds, and `shutdown` never rejects |
| A-001 | Node types come from a transitive package | medium | medium | See `quirks.md` |
