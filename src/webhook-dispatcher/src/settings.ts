export interface DispatcherSettings {
  queueUrl: string;
  region: string;
  sqsEndpoint?: string;
  waitSeconds: number;
  svixServerUrl: string;
  svixAuthToken: string;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

const MAX_WAIT_SECONDS = 20;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function required(env: Env, name: string): string {
  const value = read(env, name);
  if (value === undefined) {
    throw new Error(`${name} is not set. The dispatcher needs it to start.`);
  }
  return value;
}

// Errors name the variable only. They never echo a value, so a token cannot leak through one.
function httpUrl(name: string, value: string): string {
  let protocol: string | undefined;
  try {
    protocol = new URL(value).protocol;
  } catch {
    protocol = undefined;
  }
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`${name} must be an http or https URL.`);
  }
  return value;
}

/** Parses an optional whole-number setting. An unset value takes the default. Out-of-range input throws. */
function wholeNumber(name: string, raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

/**
 * Reads the dispatcher settings. A missing or bad value throws an error that names the variable.
 * The start stops on that error, so no default hides a typo in a required setting.
 */
export function loadDispatcherSettings(env: NodeJS.ProcessEnv): DispatcherSettings {
  const sqsEndpoint = read(env, 'SQS_ENDPOINT');
  return {
    queueUrl: required(env, 'SQS_QUEUE_URL'),
    region: required(env, 'AWS_REGION'),
    ...(sqsEndpoint === undefined ? {} : { sqsEndpoint: httpUrl('SQS_ENDPOINT', sqsEndpoint) }),
    waitSeconds: wholeNumber('SQS_WAIT_SECONDS', read(env, 'SQS_WAIT_SECONDS'), 0, MAX_WAIT_SECONDS, MAX_WAIT_SECONDS),
    svixServerUrl: httpUrl('SVIX_SERVER_URL', required(env, 'SVIX_SERVER_URL')),
    svixAuthToken: required(env, 'SVIX_AUTH_TOKEN'),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3100),
    host: read(env, 'HOST') ?? '127.0.0.1',
  };
}
