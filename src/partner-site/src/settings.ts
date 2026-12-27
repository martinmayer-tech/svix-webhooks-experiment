import { isIP } from 'node:net';
import { isLoopback } from './tls.js';

export interface SiteSettings {
  /** The origin of SITE_BFF_URL. The page calls only this origin. */
  bffOrigin: string;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function required(env: Env, name: string): string {
  const value = read(env, name);
  if (value === undefined) {
    throw new Error(`${name} is not set. The site needs it to start.`);
  }
  return value;
}

function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

/**
 * Checks that the value is an http or https URL that holds an origin and nothing more,
 * with an optional trailing slash. Returns the origin.
 */
function bffOrigin(name: string, value: string): string {
  const url = parseUrl(value);
  const isOriginOnly =
    url !== undefined &&
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    url.username === '' &&
    url.password === '' &&
    url.pathname === '/' &&
    // An empty query or fragment parses to '', so the raw text is checked as well.
    !/[?#]/.test(value);
  if (!isOriginOnly) {
    throw new Error(
      `${name} must be an absolute http or https URL with no path, query, fragment, or credentials, such as http://127.0.0.1:3400.`,
    );
  }
  // The page sends the sign-in token there, so clear text stays on this host (ADR-0047).
  if (url.protocol === 'http:' && !isLoopback(url.hostname)) {
    throw new Error(`${name} must use https unless its host is a loopback address.`);
  }
  return url.origin;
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

/** Takes an IP address or a host name (ADR-0043). Any other form throws, and the error never echoes the value. */
function hostSetting(raw: string | undefined): string {
  if (raw === undefined) return '127.0.0.1';
  if (isIP(raw) === 0 && !HOST_NAME.test(raw)) throw new Error('HOST must be an IP address or a host name.');
  return raw;
}

/**
 * Reads the site settings. A missing or bad value throws an error that names the variable.
 * The start stops on that error, so no default hides a typo in a required setting.
 */
export function loadSettings(env: Env): SiteSettings {
  return {
    bffOrigin: bffOrigin('SITE_BFF_URL', required(env, 'SITE_BFF_URL')),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3500),
    host: hostSetting(read(env, 'HOST')),
  };
}
