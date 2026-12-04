import { pino, type DestinationStream, type Logger } from "pino";

export type Env = Readonly<Record<string, string | undefined>>;

export interface LoggerOptions {
  /** Service name, written to every record as `service`. */
  readonly service: string;
  /** Service version, written to every record as `version`. */
  readonly version: string;
  /** Minimum level. Falls back to `LOG_LEVEL`, then `info`. */
  readonly level?: string;
  /** Output stream. Defaults to stdout. */
  readonly destination?: DestinationStream;
}

export function resolveLogLevel(level: string | undefined, env: Env = process.env): string {
  return level ?? env["LOG_LEVEL"] ?? "info";
}

/** Creates a pino logger that writes one JSON record per line. */
export function createLogger(options: LoggerOptions, env: Env = process.env): Logger {
  const config = {
    level: resolveLogLevel(options.level, env),
    base: { service: options.service, version: options.version },
  };
  return options.destination ? pino(config, options.destination) : pino(config);
}
