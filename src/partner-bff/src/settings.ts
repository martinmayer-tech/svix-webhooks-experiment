import { isIP } from 'node:net';
import { allowedHostNames, sameSpelling } from './host-names.js';
import { isLoopback } from './tls.js';

export interface BffSettings {
  receiverUrl: string;
  receiverReadToken: string;
  /** The token that a caller of each /v1 route sends (ADR-0046). */
  signInToken: string;
  /** The host names that the BFF serves (ADR-0046). */
  allowedHosts: ReadonlySet<string>;
  allowedOrigin: string | undefined;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

const TOKEN_MIN_LENGTH = 32;
// Visible ASCII. A header cannot carry any other character safely (ADR-0043).
const VISIBLE_ASCII = /^[!-~]+$/;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function required(env: Env, name: string): string {
  const value = read(env, name);
  if (value === undefined) {
    throw new Error(`${name} is not set. The BFF needs it to start.`);
  }
  return value;
}

// Errors name the variable only. They never echo a value, so a token cannot leak through one.
// A user part is refused too (ADR-0037): every receiver call would fail with it.
function absoluteHttpUrl(name: string, value: string): string {
  let parsed: URL | undefined;
  try {
    parsed = new URL(value);
  } catch {
    parsed = undefined;
  }
  const httpScheme = parsed?.protocol === 'http:' || parsed?.protocol === 'https:';
  if (parsed === undefined || !httpScheme || parsed.username !== '' || parsed.password !== '') {
    throw new Error(`${name} must be an absolute http or https URL with no user part.`);
  }
  // The value carries a secret on each call, so clear text stays on this host (ADR-0047).
  if (parsed.protocol === 'http:' && !isLoopback(parsed.hostname)) {
    throw new Error(`${name} must use https unless its host is a loopback address.`);
  }
  return value;
}

/** Checks that the value is exactly one origin, as a CORS header holds it. */
function originOnly(name: string, value: string): string {
  let origin: string | undefined;
  try {
    origin = new URL(value).origin;
  } catch {
    origin = undefined;
  }
  if (origin === undefined || origin === 'null' || origin !== value) {
    throw new Error(`${name} must be one origin, such as http://localhost:5173, with no path.`);
  }
  return value;
}

/** Parses a whole-number setting. An unset value takes the fallback. Out-of-range input throws. */
function wholeNumber(name: string, raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

// A DNS name: dot-separated labels of letters, digits, underscores, and inner hyphens, at most 253 characters.
const HOST_NAME = /^(?=.{1,253}$)[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?(?:\.[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?)*$/;

/** Takes an IP address or a host name. Any other form throws, and the error never echoes the value. */
function hostSetting(raw: string | undefined): string {
  if (raw === undefined) return '127.0.0.1';
  if (isIP(raw) === 0 && !HOST_NAME.test(raw)) throw new Error('HOST must be an IP address or a host name.');
  return raw;
}

/** Takes a token of 32 or more visible ASCII characters. Outer space goes, so a token file with a final line break works. */
function tokenSetting(env: Env, name: string): string {
  const token = required(env, name).trim();
  if (token.length < TOKEN_MIN_LENGTH) {
    throw new Error(`${name} must hold at least ${TOKEN_MIN_LENGTH} characters.`);
  }
  if (!VISIBLE_ASCII.test(token)) {
    throw new Error(`${name} must hold visible ASCII characters only, with no space.`);
  }
  return token;
}

/** Splits a list of host names on commas. An IPv6 address needs brackets, as in a Host header. */
function hostNames(name: string, raw: string | undefined): string[] {
  if (raw === undefined) return [];
  return raw.split(',').map((part) => {
    const host = part.trim();
    const valid = host.startsWith('[') ? host.endsWith(']') && isIP(host.slice(1, -1)) === 6 : HOST_NAME.test(host);
    const spelling = valid ? sameSpelling(host) : undefined;
    if (spelling === undefined) {
      throw new Error(`${name} must be host names split by commas, with no scheme or port.`);
    }
    return spelling;
  });
}

/**
 * Reads the BFF settings. A missing or bad value throws an error that names the variable.
 * The start stops on that error, so no default hides a typo in a required setting.
 */
export function loadSettings(env: Env): BffSettings {
  const receiverReadToken = tokenSetting(env, 'RECEIVER_READ_TOKEN');
  const receiverUrl = absoluteHttpUrl('RECEIVER_URL', required(env, 'RECEIVER_URL'));
  const signInToken = tokenSetting(env, 'BFF_SIGN_IN_TOKEN');
  // A browser holds the sign-in token, so it must not open the receiver as well.
  if (signInToken === receiverReadToken) {
    throw new Error('BFF_SIGN_IN_TOKEN must differ from RECEIVER_READ_TOKEN.');
  }
  const host = hostSetting(read(env, 'HOST'));
  const allowedOrigin = read(env, 'BFF_ALLOWED_ORIGIN');
  return {
    receiverUrl,
    receiverReadToken,
    signInToken,
    allowedHosts: allowedHostNames(host, hostNames('BFF_ALLOWED_HOSTS', read(env, 'BFF_ALLOWED_HOSTS'))),
    allowedOrigin: allowedOrigin === undefined ? undefined : originOnly('BFF_ALLOWED_ORIGIN', allowedOrigin),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3400),
    host,
  };
}
