import { isIP } from 'node:net';

export interface ServerSettings {
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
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

/**
 * Reads `PORT` and `HOST` by the rules the other services use (ADR-0040). An unset or empty `HOST`
 * binds loopback (ADR-0023). The error names the variable and never echoes its value.
 */
export function loadServerSettings(env: Env): ServerSettings {
  return {
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3000),
    host: hostSetting(read(env, 'HOST')),
  };
}
