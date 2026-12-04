import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ensureEnv, renderEnv, SECRET_KEYS } from "../scripts/ensure-env.ts";

const TEMPLATE = [
  "# Local stack settings",
  "POSTGRES_USER=postgres",
  "POSTGRES_PASSWORD=",
  "SVIX_JWT_SECRET=",
  "",
].join("\n");

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ensure-env-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function counter() {
  let n = 0;
  return () => String(++n).padStart(64, "a");
}

describe("req-003-local-stack: renderEnv", () => {
  it("fills every empty secret key and keeps every other line", () => {
    const rendered = renderEnv(TEMPLATE, counter());

    expect(rendered.split("\n")).toEqual([
      "# Local stack settings",
      "POSTGRES_USER=postgres",
      `POSTGRES_PASSWORD=${"a".repeat(63)}1`,
      `SVIX_JWT_SECRET=${"a".repeat(63)}2`,
      "",
    ]);
  });

  it("keeps a secret key that already holds a value", () => {
    expect(renderEnv("SVIX_JWT_SECRET=preset\n", counter())).toBe("SVIX_JWT_SECRET=preset\n");
  });

  it("names the Svix JWT secret and the PostgreSQL password as secret keys", () => {
    expect(SECRET_KEYS).toEqual(["POSTGRES_PASSWORD", "SVIX_JWT_SECRET"]);
  });
});

describe("req-003-local-stack: ensureEnv", () => {
  it("writes .env from .env.example on first run with 64 hex characters per secret", () => {
    writeFileSync(join(root, ".env.example"), TEMPLATE);

    expect(ensureEnv(root)).toBe("created");

    const env = readFileSync(join(root, ".env"), "utf8");
    expect(env).toContain("POSTGRES_USER=postgres\n");
    expect(env).toMatch(/^SVIX_JWT_SECRET=[0-9a-f]{64}$/m);
    expect(env).toMatch(/^POSTGRES_PASSWORD=[0-9a-f]{64}$/m);
  });

  it("leaves an existing .env unchanged", () => {
    writeFileSync(join(root, ".env.example"), TEMPLATE);
    writeFileSync(join(root, ".env"), "SVIX_JWT_SECRET=kept\n");

    expect(ensureEnv(root)).toBe("kept");
    expect(readFileSync(join(root, ".env"), "utf8")).toBe("SVIX_JWT_SECRET=kept\n");
  });

  it("fails with a message when .env.example is missing", () => {
    expect(() => ensureEnv(root)).toThrow(/\.env\.example not found/);
  });

  it("refuses a template larger than 64 KiB", () => {
    writeFileSync(join(root, ".env.example"), "#".repeat(64 * 1024 + 1));

    expect(() => ensureEnv(root)).toThrow(/larger than 64 KiB/);
  });
});
