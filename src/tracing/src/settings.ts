/** Tracing is off: the service registers no provider and sends no span. */
export interface TracingOff {
  enabled: false;
}

/** Tracing is on: spans go to `{endpoint}/v1/traces` in batches. */
export interface TracingOn {
  enabled: true;
  /** The OTLP endpoint with no trailing slash. */
  endpoint: string;
  scheduledDelayMillis: number;
  maxExportBatchSize: number;
}

export type TracingSettings = TracingOff | TracingOn;

type Env = Record<string, string | undefined>;

const ENDPOINT = 'OTEL_EXPORTER_OTLP_ENDPOINT';
const DISABLED = 'OTEL_SDK_DISABLED';
const SCHEDULE_DELAY = 'OTEL_BSP_SCHEDULE_DELAY';

const DEFAULT_SCHEDULE_DELAY_MILLIS = 500;
const MAX_EXPORT_BATCH_SIZE = 512;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

/**
 * Checks that the endpoint is an absolute http or https URL with no credentials, query, or
 * fragment. The error never repeats the value, so a credential in it stays out of the logs.
 */
function endpoint(value: string): string {
  const url = parseUrl(value);
  const isValid =
    url !== undefined &&
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    url.username === '' &&
    url.password === '' &&
    // An empty query or fragment parses to '', so the raw text is checked as well.
    !/[?#]/.test(value);
  if (!isValid) {
    throw new Error(
      `${ENDPOINT} must be an absolute http or https URL with no credentials, query, or fragment, such as http://127.0.0.1:4318.`,
    );
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

function isDisabled(raw: string | undefined): boolean {
  if (raw === undefined || raw === 'false') return false;
  if (raw === 'true') return true;
  throw new Error(`${DISABLED} must be true or false.`);
}

function scheduleDelay(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_SCHEDULE_DELAY_MILLIS;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < 1 || value > 60000) {
    throw new Error(`${SCHEDULE_DELAY} must be a whole number of milliseconds from 1 to 60000.`);
  }
  return value;
}

/**
 * Reads the three tracing variables from `env`, and no other. Every value is checked, even
 * when tracing ends up off, so a typo fails the start rather than hiding.
 *
 * @throws Error whose message names the bad variable.
 */
export function loadTracingSettings(env: Env): TracingSettings {
  const rawEndpoint = read(env, ENDPOINT);
  const checkedEndpoint = rawEndpoint === undefined ? undefined : endpoint(rawEndpoint);
  const disabled = isDisabled(read(env, DISABLED));
  const scheduledDelayMillis = scheduleDelay(read(env, SCHEDULE_DELAY));
  if (checkedEndpoint === undefined || disabled) return { enabled: false };
  return { enabled: true, endpoint: checkedEndpoint, scheduledDelayMillis, maxExportBatchSize: MAX_EXPORT_BATCH_SIZE };
}
