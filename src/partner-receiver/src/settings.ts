import { isIP } from 'node:net';
import { Webhook } from 'svix';

export type AuthType = 'none' | 'bearer' | 'apiKey' | 'basic';

export interface ReceiverSettings {
  signingSecret: string;
  authType: AuthType;
  authToken?: string;
  apiKeyHeader: string;
  apiKey?: string;
  basicUsername?: string;
  basicPassword?: string;
  readToken: string;
  maxEvents: number;
  port: number;
  host: string;
}

type Env = Record<string, string | undefined>;

const AUTH_TYPES: readonly AuthType[] = ['none', 'bearer', 'apiKey', 'basic'];
const SIGNING_SECRET_PREFIX = 'whsec_';
// Svix issues 24-byte keys. A shorter key is open to a guess (S-007).
const SIGNING_KEY_MIN_BYTES = 24;
const READ_TOKEN_MIN_LENGTH = 32;
const HEADER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9-]{0,63}$/;
// A DNS name: dot-separated labels of letters, digits, underscores, and inner hyphens, at most 253 characters.
const HOST_NAME = /^(?=.{1,253}$)[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?(?:\.[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?)*$/;
/** A Bearer token: the auth check reads it up to the first space. */
const TOKEN_PATTERN = /^[!-~]+$/;
/** An API key: a header value keeps its inner spaces and tabs, and loses the outer ones. */
const API_KEY_PATTERN = /^[!-~](?:[\t -~]*[!-~])?$/;

/** An unset or empty variable counts as missing. */
function read(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

// Errors name the variable only. They never echo a value, so a secret cannot leak through one.
function required(env: Env, name: string): string {
  const value = read(env, name);
  if (value === undefined) {
    throw new Error(`${name} is not set. The receiver needs it to start.`);
  }
  return value;
}

function wholeNumber(name: string, raw: string | undefined, min: number, max: number, fallback: number): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

/** Takes an IP address or a host name, as core-api does (ADR-0040). */
function hostSetting(raw: string | undefined): string {
  if (raw === undefined) return '127.0.0.1';
  if (isIP(raw) === 0 && !HOST_NAME.test(raw)) throw new Error('HOST must be an IP address or a host name.');
  return raw;
}

/** Refuses a Bearer token that no request can match (ADR-0043). */
function checkedToken(name: string, value: string): string {
  if (!TOKEN_PATTERN.test(value)) {
    throw new Error(`${name} must hold visible ASCII characters only, with no space.`);
  }
  return value;
}

/**
 * Reads the receiver settings. A missing or bad value throws an error that names the variable.
 * The start stops on that error, so no default hides a typo in a required setting.
 */
export function loadSettings(env: Env): ReceiverSettings {
  const signingSecret = required(env, 'RECEIVER_SIGNING_SECRET');
  if (!signingSecret.startsWith(SIGNING_SECRET_PREFIX)) {
    throw new Error(`RECEIVER_SIGNING_SECRET must start with ${SIGNING_SECRET_PREFIX}.`);
  }
  // The SDK decodes the body as the verify step does. Its message echoes a letter, so it is dropped (ADR-0037).
  // A key shorter than SIGNING_KEY_MIN_BYTES gets the same message.
  let keyBytes = 0;
  try {
    new Webhook(signingSecret);
    keyBytes = Buffer.from(signingSecret.slice(SIGNING_SECRET_PREFIX.length), 'base64').length;
  } catch {
    // keyBytes stays 0, so the check below throws.
  }
  if (keyBytes < SIGNING_KEY_MIN_BYTES) {
    throw new Error(`RECEIVER_SIGNING_SECRET must be ${SIGNING_SECRET_PREFIX} followed by a base64 key.`);
  }

  const rawAuthType = required(env, 'RECEIVER_AUTH_TYPE');
  const authType = AUTH_TYPES.find((candidate) => candidate === rawAuthType);
  if (authType === undefined) {
    throw new Error(`RECEIVER_AUTH_TYPE must be one of: ${AUTH_TYPES.join(', ')}.`);
  }

  const readToken = required(env, 'RECEIVER_READ_TOKEN');
  if (readToken.length < READ_TOKEN_MIN_LENGTH) {
    throw new Error(`RECEIVER_READ_TOKEN must hold at least ${READ_TOKEN_MIN_LENGTH} characters.`);
  }
  checkedToken('RECEIVER_READ_TOKEN', readToken);

  const apiKeyHeader = read(env, 'RECEIVER_API_KEY_HEADER') ?? 'X-API-Key';
  if (!HEADER_NAME_PATTERN.test(apiKeyHeader)) {
    throw new Error('RECEIVER_API_KEY_HEADER must be a header name of letters, digits, and hyphens.');
  }

  const settings: ReceiverSettings = {
    signingSecret,
    authType,
    apiKeyHeader,
    readToken,
    maxEvents: wholeNumber('RECEIVER_MAX_EVENTS', read(env, 'RECEIVER_MAX_EVENTS'), 1, 100000, 1000),
    port: wholeNumber('PORT', read(env, 'PORT'), 1, 65535, 3300),
    host: hostSetting(read(env, 'HOST')),
  };

  if (authType === 'bearer') {
    settings.authToken = checkedToken('RECEIVER_AUTH_TOKEN', required(env, 'RECEIVER_AUTH_TOKEN'));
  } else if (authType === 'apiKey') {
    settings.apiKey = required(env, 'RECEIVER_API_KEY');
    if (!API_KEY_PATTERN.test(settings.apiKey)) {
      throw new Error('RECEIVER_API_KEY must hold visible ASCII characters only, with no space at either end.');
    }
  } else if (authType === 'basic') {
    settings.basicUsername = required(env, 'RECEIVER_BASIC_USERNAME');
    settings.basicPassword = required(env, 'RECEIVER_BASIC_PASSWORD');
    // The pair travels as base64 of UTF-8, so only a colon in the user name can never match.
    if (settings.basicUsername.includes(':')) throw new Error('RECEIVER_BASIC_USERNAME must hold no colon.');
  }

  return settings;
}
