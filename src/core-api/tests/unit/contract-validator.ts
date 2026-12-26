import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

type Json = Record<string, unknown>;

const CONTRACT_PATH = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));
const CONTRACT_ID = 'urn:core-api:contract';

export interface ContractCheck {
  valid: boolean;
  errors: string[];
}

function readContract(): Json {
  return parse(readFileSync(CONTRACT_PATH, 'utf8')) as Json;
}

function resolvePointer(doc: Json, ref: string): Json {
  let node: unknown = doc;
  for (const part of ref.replace(/^#\//, '').split('/')) {
    node = (node as Json)[part];
  }
  return node as Json;
}

function buildAjv(doc: Json): InstanceType<typeof Ajv2020.default> {
  // The contract is OpenAPI 3.1, so its schemas are JSON Schema 2020-12.
  const ajv = new Ajv2020.default({ strict: false, allErrors: true });
  addFormats.default(ajv);
  // As in `src/validator.ts`: no `urn:uuid:` prefix, so a reply that holds one fails (REQ-1501).
  ajv.addFormat('uuid', /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  ajv.addSchema({ $id: CONTRACT_ID, components: doc['components'] });
  return ajv;
}

/** Return the JSON schema for a response, or undefined when it has no body. */
function responseSchema(
  doc: Json,
  method: string,
  path: string,
  status: number,
): Json | undefined {
  const paths = doc['paths'] as Record<string, Json>;
  const operation = paths[path]?.[method.toLowerCase()] as Json | undefined;
  if (!operation) {
    throw new Error(`No operation ${method} ${path} in the contract`);
  }
  let response = (operation['responses'] as Json)[String(status)] as Json | undefined;
  if (!response) {
    throw new Error(`Contract has no ${status} response for ${method} ${path}`);
  }
  if (typeof response['$ref'] === 'string') {
    response = resolvePointer(doc, response['$ref']);
  }
  const content = response['content'] as Record<string, Json> | undefined;
  const media = content ? Object.values(content)[0] : undefined;
  const schema = media?.['schema'] as Json | undefined;
  if (schema && typeof schema['$ref'] === 'string' && schema['$ref'].startsWith('#')) {
    return { $ref: `${CONTRACT_ID}${schema['$ref']}` };
  }
  return schema;
}

/**
 * Check a response body against the contract schema for its status code.
 * `path` is the OpenAPI path template, such as `/api/v1/products/{id}`.
 * A status with no body in the contract (such as 204) is valid only for an empty body.
 */
export function checkAgainstContract(
  method: string,
  path: string,
  status: number,
  body: unknown,
): ContractCheck {
  const doc = readContract();
  const schema = responseSchema(doc, method, path, status);
  if (!schema) {
    const empty = body === undefined || body === '' || body === null;
    return { valid: empty, errors: empty ? [] : [`${status} must have no body`] };
  }
  const ajv = buildAjv(doc);
  const validate = ajv.compile(schema);
  const valid = validate(body) as boolean;
  const errors = (validate.errors ?? []).map(
    (e) => `${e.instancePath || '/'} ${e.message ?? 'is invalid'}`,
  );
  return { valid, errors };
}
