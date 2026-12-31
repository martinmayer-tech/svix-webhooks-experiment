# tracing: purpose

`tracing` is a library that each of the six services imports. It starts the OpenTelemetry trace SDK under the service name and makes one server span per Fastify request. Spans go over OTLP/HTTP to an ADOT collector (ADR-0026). The collector sends them to a test sink in CI and to AWS X-Ray on the Mac, which CloudWatch shows (ADR-0028). Only this package depends on OpenTelemetry.

## Responsible for

- Reading `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SDK_DISABLED`, and `OTEL_BSP_SCHEDULE_DELAY`, and stopping the start on a bad value.
- Starting no SDK when the endpoint is unset or tracing is off.
- Starting the tracer provider with `service.name`, the X-Ray id generator, the batch processor, and the OTLP/HTTP exporter.
- Registering the W3C and X-Ray propagators and the undici instrumentation.
- Making one server span per Fastify request, and binding `trace_id` and `span_id` to the request logger.
- Making the publish and process spans of an event, and recording the Svix message id and the delivery attributes.
- Keeping only allowlisted span attributes before export.
- Reading and writing the X-Ray trace header.
- Logging one warning a minute during a run of failed exports, and flushing on shutdown within 2 s.
- Holding the collector configs `collector/test.yaml` and `collector/cloudwatch.yaml`, and the REQ-805 system test.

## Not responsible for

- Building events or the `PutEvents` entry. `core-api` owns that.
- Reading SQS messages and calling Svix. `webhook-dispatcher` owns that.
- Checking deliveries. `partner-receiver` owns that.
- Storing or showing traces. The ADOT collector and CloudWatch own that.
- Metrics, log export, and browser spans.
