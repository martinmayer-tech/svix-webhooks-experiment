import { trace } from "@opentelemetry/api";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_TRACES_ENDPOINT, resolveTracingOptions, startTracing } from "../src/index.ts";

describe("req-004-telemetry-bootstrap: resolveTracingOptions", () => {
  it("defaults the endpoint to the local OTLP HTTP traces path", () => {
    const resolved = resolveTracingOptions({ serviceName: "demo" }, {});

    expect(resolved).toEqual({ serviceName: "demo", endpoint: DEFAULT_TRACES_ENDPOINT, disabled: false });
    expect(DEFAULT_TRACES_ENDPOINT).toBe("http://localhost:4318/v1/traces");
  });

  it("takes the endpoint from OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", () => {
    const env = { OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://jaeger:4318/v1/traces" };

    expect(resolveTracingOptions({ serviceName: "demo" }, env).endpoint).toBe("http://jaeger:4318/v1/traces");
  });

  it("prefers an explicit endpoint option over the variable", () => {
    const env = { OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://jaeger:4318/v1/traces" };
    const resolved = resolveTracingOptions({ serviceName: "demo", endpoint: "http://other:4318/v1/traces" }, env);

    expect(resolved.endpoint).toBe("http://other:4318/v1/traces");
  });

  it("reads OTEL_SDK_DISABLED=true as disabled", () => {
    expect(resolveTracingOptions({ serviceName: "demo" }, { OTEL_SDK_DISABLED: "true" }).disabled).toBe(true);
  });
});

describe("req-004-telemetry-bootstrap: startTracing", () => {
  afterEach(() => {
    trace.disable();
  });

  it("records spans and shuts down with no collector listening", async () => {
    const errors: unknown[] = [];
    const handle = startTracing(
      {
        serviceName: "demo",
        endpoint: "http://127.0.0.1:9/v1/traces",
        instrumentations: false,
        onShutdownError: (error) => void errors.push(error),
      },
      {},
    );
    const span = trace.getTracer("test").startSpan("unit");
    const recording = span.isRecording();
    span.end();

    await expect(handle.shutdown()).resolves.toBeUndefined();
    expect(recording).toBe(true);
    expect(errors).toHaveLength(1);
  });

  it("returns a no-op handle when tracing is disabled", async () => {
    const handle = startTracing({ serviceName: "demo" }, { OTEL_SDK_DISABLED: "true" });
    const span = trace.getTracer("test").startSpan("unit");

    expect(span.isRecording()).toBe(false);
    span.end();
    await expect(handle.shutdown()).resolves.toBeUndefined();
  });
});
