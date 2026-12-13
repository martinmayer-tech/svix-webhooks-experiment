export interface PortalSettings {
  svixServerUrl: string;
  svixAuthToken: string;
  operatorToken: string;
  allowHttp: boolean;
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
function absoluteHttpUrl(name: string, value: string): string {
  let protocol: string | undefined;
  try {
    protocol = new URL(value).protocol;
  } catch {
    protocol = undefined;
  }
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`${name} must be an absolute http or https URL.`);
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
    svixServerUrl: absoluteHttpUrl('SVIX_SERVER_URL', required(env, 'SVIX_SERVER_URL')),
    svixAuthToken: required(env, 'SVIX_AUTH_TOKEN'),
    operatorToken,
    allowHttp: flag('PORTAL_ALLOW_HTTP', read(env, 'PORTAL_ALLOW_HTTP')),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3200),
    host: read(env, 'HOST') ?? '127.0.0.1',
  };
}
