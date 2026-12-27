import { isIP } from 'node:net';
import { DEFAULT_MAX_IN_FLIGHT } from './sender.js';
import { refuseClearText } from './tls.js';

export interface DispatcherSettings {
  queueUrl: string;
  region: string;
  sqsEndpoint?: string;
  waitSeconds: number;
  svixServerUrl: string;
  svixAuthToken: string;
  /** The most Svix calls open at once (ADR-0049). */
  maxInFlight: number;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

const MAX_WAIT_SECONDS = 20;
// A typo above this could flood Svix.
const MAX_IN_FLIGHT_LIMIT = 256;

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
  refuseClearText(name, new URL(value));
  return value;
}

/** The AWS SDK sends its calls to the origin of the queue URL. It reports a text that is no URL itself. */
function queueUrl(value: string): string {
  if (URL.canParse(value)) refuseClearText('SQS_QUEUE_URL', new URL(value));
  return value;
}

/**
 * Takes the Svix base URL. The SDK appends each path to this text, so a query or a fragment breaks
 * every call, and `fetch` refuses a user part (ADR-0043). A path or a final slash stays valid.
 * Outer space goes, since `URL` drops it as well.
 */
function svixUrl(name: string, raw: string): string {
  const value = raw.trim();
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  const usable =
    url !== undefined &&
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    url.username === '' &&
    url.password === '' &&
    !/[?#]/.test(value);
  if (url === undefined || !usable) {
    throw new Error(`${name} must be an absolute http or https URL with no user part, query, or fragment.`);
  }
  // The value carries a secret on each call, so clear text stays on this host (ADR-0047).
  refuseClearText(name, url);
  return value;
}

/** Takes a token that an HTTP header can carry: visible ASCII, `!` to `~` (ADR-0043). */
function headerToken(name: string, value: string): string {
  if (!/^[!-~]+$/.test(value)) {
    throw new Error(`${name} must hold visible ASCII characters only, with no space.`);
  }
  return value;
}

// A DNS name: dot-separated labels of letters, digits, underscores, and inner hyphens, at most 253 characters.
const HOST_NAME = /^(?=.{1,253}$)[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?(?:\.[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?)*$/;

/** Takes an IP address or a host name, as core-api does (ADR-0040). Any other form throws. */
function hostSetting(raw: string | undefined): string {
  if (raw === undefined) return '127.0.0.1';
  if (isIP(raw) === 0 && !HOST_NAME.test(raw)) throw new Error('HOST must be an IP address or a host name.');
  return raw;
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
    queueUrl: queueUrl(required(env, 'SQS_QUEUE_URL')),
    region: required(env, 'AWS_REGION'),
    ...(sqsEndpoint === undefined ? {} : { sqsEndpoint: httpUrl('SQS_ENDPOINT', sqsEndpoint) }),
    waitSeconds: wholeNumber('SQS_WAIT_SECONDS', read(env, 'SQS_WAIT_SECONDS'), 0, MAX_WAIT_SECONDS, MAX_WAIT_SECONDS),
    svixServerUrl: svixUrl('SVIX_SERVER_URL', required(env, 'SVIX_SERVER_URL')),
    // `fetch` drops outer space from a header value, so a token file with a final line break works.
    svixAuthToken: headerToken('SVIX_AUTH_TOKEN', required(env, 'SVIX_AUTH_TOKEN').trim()),
    maxInFlight: wholeNumber('SVIX_MAX_IN_FLIGHT', read(env, 'SVIX_MAX_IN_FLIGHT'), 1, MAX_IN_FLIGHT_LIMIT, DEFAULT_MAX_IN_FLIGHT),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3100),
    host: hostSetting(read(env, 'HOST')),
  };
}
