import { describe, expect, it } from "vitest";
import { createLogger, resolveLogLevel } from "../src/index.ts";

function memoryStream() {
  const lines: string[] = [];
  return { lines, write: (chunk: string) => void lines.push(chunk) };
}

describe("req-004-telemetry-bootstrap: createLogger", () => {
  it("writes one JSON line with service, version, message, and level 30", () => {
    const stream = memoryStream();
    const logger = createLogger({ service: "demo", version: "1.2.3", destination: stream });

    logger.info("hello");

    expect(stream.lines).toHaveLength(1);
    const record = JSON.parse(stream.lines[0] ?? "") as Record<string, unknown>;
    expect(record).toMatchObject({ service: "demo", version: "1.2.3", msg: "hello", level: 30 });
  });

  it("drops records below the configured level", () => {
    const stream = memoryStream();
    const logger = createLogger({ service: "demo", version: "1.2.3", level: "warn", destination: stream });

    logger.info("hidden");

    expect(stream.lines).toHaveLength(0);
  });
});

describe("req-004-telemetry-bootstrap: resolveLogLevel", () => {
  it("prefers the option, then LOG_LEVEL, then info", () => {
    expect(resolveLogLevel("debug", { LOG_LEVEL: "error" })).toBe("debug");
    expect(resolveLogLevel(undefined, { LOG_LEVEL: "error" })).toBe("error");
    expect(resolveLogLevel(undefined, {})).toBe("info");
  });
});
