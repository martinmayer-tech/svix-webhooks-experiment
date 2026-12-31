import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv2020, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { EVENT_TYPES, isOwnedEventType, type EventType } from './types.js';

/** The absolute path to the folder that holds one schema per event type. */
export const SCHEMAS_DIR = fileURLToPath(new URL('../schemas', import.meta.url));

export type ValidationResult = { valid: true } | { valid: false; errors: string[] };

/** Read the JSON Schema for one event type from `SCHEMAS_DIR`. */
export function loadSchema(type: EventType): object {
  return JSON.parse(readFileSync(join(SCHEMAS_DIR, `${type}.schema.json`), 'utf8')) as object;
}

// The ajv-formats `uuid` also takes a `urn:uuid:` prefix. The stores compare plain ids (ADR-0043).
const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

const ajv = new Ajv2020({ strict: true, allErrors: true });
addFormats.default(ajv);
ajv.addFormat('uuid', UUID_PATTERN);

// Each schema compiles on first use and stays in this cache.
const validators = new Map<EventType, ValidateFunction>();

function validatorFor(type: EventType): ValidateFunction {
  let validate = validators.get(type);
  if (!validate) {
    validate = ajv.compile(loadSchema(type));
    validators.set(type, validate);
  }
  return validate;
}

function isEventType(value: unknown): value is EventType {
  return (EVENT_TYPES as readonly unknown[]).includes(value);
}

// The message names the field path. For an extra field it also names the property.
function describe(error: ErrorObject): string {
  const path = error.instancePath || '/';
  if (error.keyword === 'additionalProperties') {
    const property = (error.params as { additionalProperty: string }).additionalProperty;
    return `${path} must not have the additional property '${property}'`;
  }
  return `${path} ${error.message ?? 'is invalid'}`;
}

interface OwnedDetail {
  partnerId: string;
  data: { partnerId?: string; order?: { partnerId: string } };
}

/** The dispatcher routes by the envelope, so a record of another partner must never sit inside it (ADR-0053). */
function namesOneOwner({ partnerId, data }: OwnedDetail): boolean {
  const owner = data.order?.partnerId ?? data.partnerId;
  return owner === undefined || owner === partnerId;
}

/** Check one event `Detail` against the schema for its `type`. */
export function validateEvent(detail: unknown): ValidationResult {
  if (typeof detail !== 'object' || detail === null || Array.isArray(detail)) {
    return { valid: false, errors: ['/ must be an object'] };
  }
  const type = (detail as { type?: unknown }).type;
  if (!isEventType(type)) {
    return { valid: false, errors: [`/type must be one of: ${EVENT_TYPES.join(', ')}`] };
  }
  const validate = validatorFor(type);
  if (!validate(detail)) {
    return { valid: false, errors: (validate.errors ?? []).map(describe) };
  }
  if (isOwnedEventType(type) && !namesOneOwner(detail as unknown as OwnedDetail)) {
    return { valid: false, errors: ['/partnerId must equal the partnerId of the record'] };
  }
  return { valid: true };
}
