import { isIP } from 'node:net';
import { refuseClearText } from './tls.js';

export interface PortalSettings {
  svixServerUrl: string;
  svixAuthToken: string;
  operatorToken: string;
  allowHttp: boolean;
  /** Opens private endpoint hosts and skips the DNS check. For local runs only (ADR-0050). */
  allowPrivateHosts: boolean;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

const OPERATOR_TOKEN_MIN_LENGTH = 32;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function required(env: Env, name: string): string {
  const value = read(env, name);
  if (value === undefined) {
    throw new Error(`${name} is not set. The portal needs it to start.`);
  }
  return value;
}

// Errors name the variable only. They never echo a value, so a token cannot leak through one.
/**
 * Checks a base URL that the Svix client adds its paths to. A user part makes each call fail, and a
 * query or a fragment swallows the path, so each stops the start (ADR-0043). An empty `?` or `#`
 * counts too. A path or a final slash stays valid. Outer space goes, since `URL` drops it as well.
 */
function baseHttpUrl(name: string, raw: string): string {
  const value = raw.trim();
  let parsed: URL | undefined;
  try {
    parsed = new URL(value);
  } catch {
    parsed = undefined;
  }
  const httpScheme = parsed?.protocol === 'http:' || parsed?.protocol === 'https:';
  const plain = parsed?.username === '' && parsed.password === '' && !/[?#]/.test(value);
  if (parsed === undefined || !httpScheme || !plain) {
    throw new Error(`${name} must be an absolute http or https URL with no user part, query, or fragment.`);
  }
  // The value carries a secret on each call, so clear text stays on this host (ADR-0047).
  refuseClearText(name, parsed);
  return value;
}

const VISIBLE_ASCII = /^[!-~]+$/;

/** A header carries the token, and no client can send any other character in one (ADR-0043). */
function headerToken(name: string, value: string): string {
  if (!VISIBLE_ASCII.test(value)) throw new Error(`${name} must hold visible ASCII characters only, with no space.`);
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

/** Parses a whole-number setting. An unset value takes the fallback. Out-of-range input throws. */
function wholeNumber(name: string, raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

function flag(name: string, raw: string | undefined): boolean {
  if (raw === undefined || raw === 'false') return false;
  if (raw === 'true') return true;
  throw new Error(`${name} must be true or false.`);
}

/**
 * Reads the portal settings. A missing or bad value throws an error that names the variable.
 * The start stops on that error, so no default hides a typo in a required setting.
 */
export function loadPortalSettings(env: NodeJS.ProcessEnv): PortalSettings {
  const operatorToken = required(env, 'PORTAL_OPERATOR_TOKEN');
  if (operatorToken.length < OPERATOR_TOKEN_MIN_LENGTH) {
    throw new Error(`PORTAL_OPERATOR_TOKEN must hold at least ${OPERATOR_TOKEN_MIN_LENGTH} characters.`);
  }
  return {
    svixServerUrl: baseHttpUrl('SVIX_SERVER_URL', required(env, 'SVIX_SERVER_URL')),
    // `fetch` drops outer space from a header value, so a token file with a final line break works.
    svixAuthToken: headerToken('SVIX_AUTH_TOKEN', required(env, 'SVIX_AUTH_TOKEN').trim()),
    operatorToken: headerToken('PORTAL_OPERATOR_TOKEN', operatorToken),
    allowHttp: flag('PORTAL_ALLOW_HTTP', read(env, 'PORTAL_ALLOW_HTTP')),
    allowPrivateHosts: flag('PORTAL_ALLOW_PRIVATE_HOSTS', read(env, 'PORTAL_ALLOW_PRIVATE_HOSTS')),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3200),
    host: hostSetting(read(env, 'HOST')),
  };
}
