import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Keys that get a random value when `.env.example` leaves them empty. */
export const SECRET_KEYS = ["POSTGRES_PASSWORD", "SVIX_JWT_SECRET"] as const;

const MAX_TEMPLATE_BYTES = 64 * 1024;

export type SecretSource = () => string;

const randomHex: SecretSource = () => randomBytes(32).toString("hex");

/** Copies the template and fills each empty secret key. Prints nothing. */
export function renderEnv(template: string, nextSecret: SecretSource = randomHex): string {
  return template
    .split("\n")
    .map((line) => {
      const key = SECRET_KEYS.find((k) => line === `${k}=`);
      return key ? `${key}=${nextSecret()}` : line;
    })
    .join("\n");
}

/** Writes `.env` from `.env.example` in `root`, unless `.env` already exists. */
export function ensureEnv(root: string, nextSecret: SecretSource = randomHex): "created" | "kept" {
  const target = join(root, ".env");
  if (existsSync(target)) return "kept";

  const source = join(root, ".env.example");
  if (!existsSync(source)) throw new Error(`ensure-env: ${source} not found`);
  if (statSync(source).size > MAX_TEMPLATE_BYTES) {
    throw new Error(`ensure-env: ${source} is larger than 64 KiB`);
  }

  writeFileSync(target, renderEnv(readFileSync(source, "utf8"), nextSecret), { mode: 0o600, flag: "wx" });
  return "created";
}

function main(): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
  try {
    const result = ensureEnv(root);
    console.log(result === "created" ? "ensure-env: wrote .env with new secrets" : "ensure-env: kept the existing .env");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
