import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { isPrivateHost } from './private-hosts.js';

export type AuthIn =
  | { type: 'none' }
  | { type: 'bearer'; token: string }
  | { type: 'apiKey'; headerName?: string; key: string }
  | { type: 'basic'; username: string; password: string };

export interface AuthOut {
  type: 'none' | 'bearer' | 'apiKey' | 'basic';
  headerName?: string;
  username?: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export type Checked<T> = { ok: true; value: T } | { ok: false; details: FieldError[] };

export interface EndpointInput {
  url: string;
  description: string;
  eventTypes: string[];
  auth: AuthIn;
}

/** The fields that a partner changes. An absent one stays as it is. */
export type EndpointChange = Partial<EndpointInput>;

type Body = Record<string, unknown>;
type Path = (name: string) => string;

const DEFAULT_HEADER_NAME = 'X-API-Key';
const SECRET_PATTERN = /^[!-~]{1,512}$/;
const USERNAME_PATTERN = /^[!-9;-~]{1,128}$/;
const HEADER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9-]{0,63}$/;
// Svix v1.105.0 refuses several of these, including every name from 'age' to 'warning' (ADR-0036).
// The rest are cookies and headers that a proxy may drop or act on (REQ-1302, REQ-2102).
const RESERVED_HEADERS = new Set([
  'age',
  'authorization',
  'cache-control',
  'connection',
  'content-encoding',
  'content-language',
  'content-length',
  'content-location',
  'content-type',
  'cookie',
  'expect',
  'expires',
  'forwarded',
  'host',
  'http2-settings',
  'keep-alive',
  'max-forwards',
  'pragma',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'user-agent',
  'via',
  'warning',
  'x-real-ip',
]);
// Svix v1.105.0 refuses 'x-amzn-' names too (ADR-0036).
const RESERVED_PREFIXES = ['svix-', 'x-svix-', 'webhook-', 'x-amz-', 'x-amzn-', 'x-forwarded-'];
const SECRET_MESSAGE = 'must be 1 to 512 visible ASCII characters, with no spaces';
const MAX_EVENT_TYPES = 11;

function isObject(value: unknown): value is Body {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function failed<T>(details: FieldError[]): Checked<T> {
  return { ok: false, details };
}

function outcome<T>(issues: FieldError[], value: T | undefined): Checked<T> {
  if (issues.length > 0 || value === undefined) return failed(issues);
  return { ok: true, value };
}

// Reports every key the schema does not list.
function rejectExtras(body: Body, allowed: readonly string[], path: Path, issues: FieldError[]): void {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      issues.push({ field: path(key), message: 'is not allowed here' });
    }
  }
}

function text(
  body: Body,
  name: string,
  pattern: RegExp,
  message: string,
  path: Path,
  issues: FieldError[],
): string | undefined {
  const value = body[name];
  if (typeof value === 'string' && pattern.test(value)) return value;
  issues.push({ field: path(name), message });
  return undefined;
}

function headerNameOf(body: Body, path: Path, issues: FieldError[]): string | undefined {
  const raw = body['headerName'];
  if (raw === undefined) return DEFAULT_HEADER_NAME;
  if (typeof raw !== 'string' || !HEADER_NAME_PATTERN.test(raw)) {
    issues.push({
      field: path('headerName'),
      message: 'must be 1 to 64 letters, digits, or hyphens, starting with a letter',
    });
    return undefined;
  }
  const lower = raw.toLowerCase();
  if (RESERVED_HEADERS.has(lower) || RESERVED_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    issues.push({
      field: path('headerName'),
      message: 'is reserved and cannot be used',
    });
    return undefined;
  }
  return raw;
}

/**
 * Checks an auth option. Field names start with `field`, so a nested check reports `auth.token`
 * and a top-level check (an empty `field`) reports `token`.
 */
export function checkAuth(body: unknown, field = 'auth'): Checked<AuthIn> {
  const path: Path = (name) => (field === '' ? name : `${field}.${name}`);
  if (!isObject(body)) {
    return failed([{ field: field === '' ? 'body' : field, message: 'must be an object' }]);
  }
  const issues: FieldError[] = [];
  switch (body['type']) {
    case 'none': {
      rejectExtras(body, ['type'], path, issues);
      return outcome(issues, { type: 'none' });
    }
    case 'bearer': {
      rejectExtras(body, ['type', 'token'], path, issues);
      const token = text(body, 'token', SECRET_PATTERN, SECRET_MESSAGE, path, issues);
      return outcome(issues, token === undefined ? undefined : { type: 'bearer', token });
    }
    case 'apiKey': {
      rejectExtras(body, ['type', 'headerName', 'key'], path, issues);
      const headerName = headerNameOf(body, path, issues);
      const key = text(body, 'key', SECRET_PATTERN, SECRET_MESSAGE, path, issues);
      return outcome(
        issues,
        headerName === undefined || key === undefined ? undefined : { type: 'apiKey', headerName, key },
      );
    }
    case 'basic': {
      rejectExtras(body, ['type', 'username', 'password'], path, issues);
      const username = text(
        body,
        'username',
        USERNAME_PATTERN,
        'must be 1 to 128 visible ASCII characters, with no colon',
        path,
        issues,
      );
      const password = text(body, 'password', SECRET_PATTERN, SECRET_MESSAGE, path, issues);
      return outcome(
        issues,
        username === undefined || password === undefined ? undefined : { type: 'basic', username, password },
      );
    }
    default:
      return failed([
        {
          field: path('type'),
          message: 'must be none, bearer, apiKey, or basic',
        },
      ]);
  }
}

// Whitespace, control characters (U+0000 to U+001F, U+007F), and a backslash. The URL parser
// strips or rewrites each of these and a lone surrogate, so the stored text would differ from what the partner sent.
function hasUnsafeUrlText(raw: string): boolean {
  if (/\p{Cs}/u.test(raw)) return true;
  for (const char of raw) {
    const code = char.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f || char === '\\' || /\s/.test(char)) return true;
  }
  return false;
}

const URL_START = /^https?:\/\//i;

/** True when the authority (between `//` and the next `/`, `?`, or `#`) holds an `@`. */
function hasUserPart(raw: string): boolean {
  const rest = raw.slice(raw.indexOf('//') + 2);
  const end = rest.search(/[/?#]/);
  return (end === -1 ? rest : rest.slice(0, end)).includes('@');
}

const URL_MAX_LENGTH = 2048;
const URL_LENGTH_ISSUE: FieldError = { field: 'url', message: 'must be an absolute URL of 2048 characters or fewer' };

/** What an endpoint URL may name. Each switch is for local runs. */
export interface UrlRules {
  allowHttp: boolean;
  allowPrivateHosts: boolean;
}

function checkUrl(raw: unknown, { allowHttp, allowPrivateHosts }: UrlRules, issues: FieldError[]): string | undefined {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > URL_MAX_LENGTH) {
    issues.push({ ...URL_LENGTH_ISSUE });
    return undefined;
  }
  if (hasUnsafeUrlText(raw)) {
    issues.push({ field: 'url', message: 'must not hold whitespace, control characters, or a backslash' });
    return undefined;
  }
  const schemeMessage = allowHttp ? 'must start with https:// or http://' : 'must start with https://';
  if (!URL_START.test(raw)) {
    issues.push({ field: 'url', message: schemeMessage });
    return undefined;
  }
  // Credentials belong in `auth`. A user name or password in the URL would show in every reply.
  if (hasUserPart(raw)) {
    issues.push({ field: 'url', message: 'must not hold a user name or password; use auth' });
    return undefined;
  }
  let parsed: URL | undefined;
  try {
    parsed = new URL(raw);
  } catch {
    parsed = undefined;
  }
  if (parsed !== undefined && (parsed.username !== '' || parsed.password !== '')) {
    issues.push({ field: 'url', message: 'must not hold a user name or password; use auth' });
    return undefined;
  }
  const protocol = parsed?.protocol;
  if (parsed !== undefined && (protocol === 'https:' || (allowHttp && protocol === 'http:'))) {
    // The parser folds hex, whole-number, octal, and short IPv4 forms, so one test meets them all.
    if (!allowPrivateHosts && isPrivateHost(parsed.hostname)) {
      issues.push({ field: 'url', message: 'must not name a loopback, private, or link-local host' });
      return undefined;
    }
    // The parser percent-encodes non-ASCII text, so the stored href can outgrow the raw text.
    if (parsed.href.length <= URL_MAX_LENGTH) return parsed.href;
    issues.push({ ...URL_LENGTH_ISSUE });
    return undefined;
  }
  issues.push({
    field: 'url',
    message: allowHttp ? 'must be an https or http URL' : 'must be an https URL',
  });
  return undefined;
}

// \p{Cc} is a control character and \p{Cs} a lone surrogate. Svix refuses most of them with 422 (REQ-2102).
const BROKEN_TEXT = /[\p{Cc}\p{Cs}]/u;
const BROKEN_TEXT_MESSAGE = 'must not hold control characters or broken text';

/** The issue of a text that Svix would refuse or a log could not show, or undefined. */
export function brokenTextIssue(field: string, value: string): FieldError | undefined {
  return BROKEN_TEXT.test(value) ? { field, message: BROKEN_TEXT_MESSAGE } : undefined;
}

function checkDescription(raw: unknown, issues: FieldError[]): string {
  if (raw === undefined) return '';
  const broken = typeof raw === 'string' ? brokenTextIssue('description', raw) : undefined;
  if (broken !== undefined) {
    issues.push(broken);
    return '';
  }
  // JSON Schema maxLength counts code points, not UTF-16 units.
  if (typeof raw === 'string' && [...raw].length <= 200) return raw;
  issues.push({
    field: 'description',
    message: 'must be text of 200 characters or fewer',
  });
  return '';
}

function checkEventTypes(raw: unknown, issues: FieldError[]): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_EVENT_TYPES) {
    issues.push({
      field: 'eventTypes',
      message: 'must hold 1 to 11 event types, or be left out for all types',
    });
    return [];
  }
  const known: readonly string[] = EVENT_TYPES;
  const seen = new Set<string>();
  const types: string[] = [];
  raw.forEach((entry: unknown, index) => {
    const field = `eventTypes.${index}`;
    if (typeof entry !== 'string' || !known.includes(entry)) {
      issues.push({ field, message: 'is not a known event type' });
    } else if (seen.has(entry)) {
      issues.push({ field, message: 'repeats an event type' });
    } else {
      seen.add(entry);
      types.push(entry);
    }
  });
  return types;
}

/** Checks an endpoint registration body. Every bad field is reported in one reply. */
export function checkEndpointInput(body: unknown, rules: UrlRules): Checked<EndpointInput> {
  if (!isObject(body)) {
    return failed([{ field: 'body', message: 'must be an object' }]);
  }
  const issues: FieldError[] = [];
  rejectExtras(body, ['url', 'description', 'eventTypes', 'auth'], (name) => name, issues);
  const url = checkUrl(body['url'], rules, issues);
  const description = checkDescription(body['description'], issues);
  const eventTypes = checkEventTypes(body['eventTypes'], issues);
  let auth: AuthIn | undefined;
  if (body['auth'] === undefined) {
    issues.push({ field: 'auth', message: 'is required' });
  } else {
    const checkedAuth = checkAuth(body['auth'], 'auth');
    if (checkedAuth.ok) {
      auth = checkedAuth.value;
    } else {
      issues.push(...checkedAuth.details);
    }
  }
  return outcome(issues, url === undefined || auth === undefined ? undefined : { url, description, eventTypes, auth });
}

/** Checks a change of an endpoint. Each field follows the registration rules, and `eventTypes: null` means every type. */
export function checkEndpointChange(body: unknown, rules: UrlRules): Checked<EndpointChange> {
  if (!isObject(body)) return failed([{ field: 'body', message: 'must be an object' }]);
  if (Object.keys(body).length === 0) return failed([{ field: 'body', message: 'must hold at least one field' }]);
  const issues: FieldError[] = [];
  rejectExtras(body, ['url', 'description', 'eventTypes', 'auth'], (name) => name, issues);
  const change: EndpointChange = {};
  if ('url' in body) {
    const url = checkUrl(body['url'], rules, issues);
    if (url !== undefined) change.url = url;
  }
  if ('description' in body) change.description = checkDescription(body['description'], issues);
  if ('eventTypes' in body) change.eventTypes = body['eventTypes'] === null ? [] : checkEventTypes(body['eventTypes'], issues);
  if ('auth' in body) {
    const auth = checkAuth(body['auth'], 'auth');
    if (auth.ok) change.auth = auth.value;
    else issues.push(...auth.details);
  }
  return outcome(issues, change);
}

/** True when the metadata names an auth option whose header Svix does not hold. */
export function lacksAuthHeader(metadata: Record<string, string>, headerNames: readonly string[]): boolean {
  const { type, headerName = DEFAULT_HEADER_NAME } = authView(metadata);
  if (type === 'none') return false;
  const expected = (type === 'apiKey' ? headerName : 'Authorization').toLowerCase();
  return !headerNames.some((name) => name.toLowerCase() === expected);
}

/** The headers Svix sends with each delivery. Empty means no extra headers. */
export function authHeaders(auth: AuthIn): Record<string, string> {
  switch (auth.type) {
    case 'none':
      return {};
    case 'bearer':
      return { Authorization: `Bearer ${auth.token}` };
    case 'apiKey':
      return { [auth.headerName ?? DEFAULT_HEADER_NAME]: auth.key };
    case 'basic':
      return {
        Authorization: `Basic ${Buffer.from(`${auth.username}:${auth.password}`).toString('base64')}`,
      };
  }
}

/** Metadata that describes the auth option without any secret. */
export function authMetadata(auth: AuthIn): Record<string, string> {
  switch (auth.type) {
    case 'none':
      return { authType: 'none' };
    case 'bearer':
      return { authType: 'bearer' };
    case 'apiKey':
      return {
        authType: 'apiKey',
        headerName: auth.headerName ?? DEFAULT_HEADER_NAME,
      };
    case 'basic':
      return { authType: 'basic', username: auth.username };
  }
}

/** The inverse of authMetadata. Missing or unknown metadata reads as no auth. */
export function authView(metadata: Record<string, string> | undefined): AuthOut {
  switch (metadata?.['authType']) {
    case 'bearer':
      return { type: 'bearer' };
    case 'apiKey': {
      const headerName = metadata['headerName'];
      return headerName === undefined ? { type: 'apiKey' } : { type: 'apiKey', headerName };
    }
    case 'basic': {
      const username = metadata['username'];
      return username === undefined ? { type: 'basic' } : { type: 'basic', username };
    }
    default:
      return { type: 'none' };
  }
}
