import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

function scalar(text: string, key: string): string | undefined {
  const match = new RegExp(`^${key}:\\s*"?([^"#\\n]*?)"?\\s*(#.*)?$`, "m").exec(text);
  return match?.[1];
}

function components(text: string): { id: string; path: string }[] {
  const entries: { id: string; path: string }[] = [];
  const re = /^\s*-\s*id:\s*"([^"]+)"\s*\n\s*path:\s*"([^"]+)"/gm;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    entries.push({ id: m[1] ?? "", path: m[2] ?? "" });
  }
  return entries;
}

const manifest = readFileSync(join(repoRoot, "product.yml"), "utf8");

describe("req-002-product-manifest: product.yml", () => {
  it("declares the product id svix-webhooks-experiment", () => {
    expect(scalar(manifest, "id")).toBe("svix-webhooks-experiment");
  });

  it("lists each component with a component.yml whose id matches", () => {
    const listed = components(manifest);

    expect(listed.map((c) => c.id).sort()).toEqual(["local-stack", "platform-telemetry"]);
    for (const entry of listed) {
      const path = join(repoRoot, entry.path);
      expect(existsSync(path), entry.path).toBe(true);
      expect(scalar(readFileSync(path, "utf8"), "id")).toBe(entry.id);
    }
  });
});
