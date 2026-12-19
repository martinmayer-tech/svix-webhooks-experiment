# tracing: scope

## In scope

- The SDK start, the settings check, the plugin, the export filter, the event span helpers, and the X-Ray header helpers.
- The collector configs, the REQ-805 system test through a real collector, and its test sink.
- The CI collector step and the Mac guide CloudWatch check.
- Unit tests and docs.

## Out of scope

- Metrics and log export to CloudWatch.
- Trace context through Svix (ADR-0027).
- Browser spans and tracing inside the Svix server.
- Any export to AWS from CI or the cloud session (ADR-0028).

## Deferred

Nothing.
