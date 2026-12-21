import { type FieldError, invalidRequest } from './errors.js';
import { isEventType, isRecord } from './webhook-view.js';

const LIMIT_MIN = 1;
const LIMIT_MAX = 100;
const CURSOR_MAX_LENGTH = 200;

type Query = Record<string, unknown>;

/** Reads one query value. A repeated name is a contract break. */
function singleValue(query: Query, name: string, issues: FieldError[]): string | undefined {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    issues.push({ field: name, message: 'must appear once' });
    return undefined;
  }
  return value;
}

function isLimit(value: string): boolean {
  const limit = Number(value);
  return /^\d+$/.test(value) && limit >= LIMIT_MIN && limit <= LIMIT_MAX;
}

const CURSOR_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * The receiver cursor rule, copied from `decodeCursor` in `src/partner-receiver/src/store.ts`
 * (ADR-0031). A cursor is base64url text of at most 200 characters that decodes to JSON
 * `{ "s": n }`, with `n` a safe whole number of 1 or more. A change there needs the same change here.
 */
function isCursor(value: string): boolean {
  if (value.length > CURSOR_MAX_LENGTH || !CURSOR_PATTERN.test(value)) return false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
  } catch {
    return false;
  }
  if (!isRecord(parsed)) return false;
  const seq = parsed.s;
  return typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 1;
}

interface QueryRule {
  name: string;
  isValid: (value: string) => boolean;
  /** The form forwarded to the receiver. */
  normalise: (value: string) => string;
  message: string;
}

const QUERY_RULES: QueryRule[] = [
  {
    name: 'limit',
    isValid: isLimit,
    normalise: (value) => String(Number(value)),
    message: `must be a whole number from ${LIMIT_MIN} to ${LIMIT_MAX}`,
  },
  {
    name: 'cursor',
    isValid: isCursor,
    normalise: (value) => value,
    message: `must be a cursor from a list reply, 1 to ${CURSOR_MAX_LENGTH} base64url characters`,
  },
  {
    name: 'eventType',
    isValid: isEventType,
    normalise: (value) => value,
    message: 'must be one of the 11 event types',
  },
];

/**
 * Checks the list query (`limit`, `cursor`, `eventType`) before the receiver call.
 * Returns the query to forward. Any break throws one VALIDATION_ERROR that lists each field.
 */
export function parseListQuery(raw: unknown): URLSearchParams {
  const query = isRecord(raw) ? raw : {};
  const issues: FieldError[] = [];
  const forwarded = new URLSearchParams();

  for (const rule of QUERY_RULES) {
    const value = singleValue(query, rule.name, issues);
    if (value === undefined) continue;
    if (rule.isValid(value)) {
      forwarded.set(rule.name, rule.normalise(value));
    } else {
      issues.push({ field: rule.name, message: rule.message });
    }
  }

  if (issues.length > 0) throw invalidRequest(issues);
  return forwarded;
}
