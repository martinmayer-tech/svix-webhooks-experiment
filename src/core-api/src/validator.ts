import { Ajv, type Options } from 'ajv';
import addFormats from 'ajv-formats';
import type { FastifySchemaCompiler } from 'fastify';

const SHARED_OPTIONS: Options = {
  useDefaults: true,
  removeAdditional: false,
  allErrors: true,
};

// Exactly 36 characters in either case. The `ajv-formats` rule also takes a `urn:uuid:` prefix, which
// never equals a stored id (ADR-0043).
const PLAIN_UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function createAjv(options: Options): Ajv {
  const ajv = new Ajv({ ...SHARED_OPTIONS, ...options });
  addFormats.default(ajv);
  ajv.addFormat('uuid', PLAIN_UUID);
  return ajv;
}

// Query strings and path parameters arrive as text, so they need coercion to the contract types.
const coercing = createAjv({ coerceTypes: 'array' });
// A JSON body already carries its types, so a wrong type is an error, never a value to repair.
const strict = createAjv({ coerceTypes: false });

/** Compile each route schema: coerce `querystring` and `params`, never coerce `body`. */
export const contractValidator: FastifySchemaCompiler<unknown> = ({ schema, httpPart }) =>
  (httpPart === 'body' ? strict : coercing).compile(schema as object);
