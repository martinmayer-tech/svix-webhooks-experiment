import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

type Json = Record<string, unknown>;

export interface Operation {
  method: string;
  path: string;
}

/** The parts of a Fastify route schema that the contract defines. */
export interface RouteSchema {
  params?: Json;
  querystring?: Json;
  body?: Json;
}

export const CONTRACT_PATH = fileURLToPath(new URL('../openapi.yaml', import.meta.url));

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
const MAX_REF_DEPTH = 16;
// OpenAPI-only keywords that Ajv rejects in strict mode.
const OPENAPI_ONLY_KEYWORDS = new Set([
  'example',
  'xml',
  'discriminator',
  'externalDocs',
  'deprecated',
  'readOnly',
  'writeOnly',
]);

function isJson(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function loadContract(path: string = CONTRACT_PATH): Json {
  const doc: unknown = parse(readFileSync(path, 'utf8'));
  if (!isJson(doc)) {
    throw new Error(`The contract at ${path} is not an object`);
  }
  return doc;
}

function pathItems(doc: Json): [string, Json][] {
  const paths = doc['paths'];
  if (!isJson(paths)) {
    return [];
  }
  return Object.entries(paths).filter((entry): entry is [string, Json] => isJson(entry[1]));
}

export function contractOperations(doc: Json): Operation[] {
  return pathItems(doc).flatMap(([path, item]) =>
    HTTP_METHODS.filter((method) => isJson(item[method])).map((method) => ({
      method: method.toUpperCase(),
      path,
    })),
  );
}

function resolveRef(doc: Json, ref: string): unknown {
  if (!ref.startsWith('#/')) {
    throw new Error(`Only local $ref values are supported, got ${ref}`);
  }
  let node: unknown = doc;
  for (const part of ref.slice(2).split('/')) {
    if (!isJson(node)) {
      throw new Error(`Cannot resolve ${ref}`);
    }
    node = node[part.replace(/~1/g, '/').replace(/~0/g, '~')];
  }
  if (node === undefined) {
    throw new Error(`Cannot resolve ${ref}`);
  }
  return node;
}

/** Inline every `$ref` and drop OpenAPI-only keywords, so Ajv accepts the schema. */
function toJsonSchema(doc: Json, node: unknown, depth = 0): unknown {
  if (depth > MAX_REF_DEPTH) {
    throw new Error('The contract nests $ref values too deeply, or holds a cycle');
  }
  if (Array.isArray(node)) {
    return node.map((item) => toJsonSchema(doc, item, depth));
  }
  if (!isJson(node)) {
    return node;
  }
  if (typeof node['$ref'] === 'string') {
    return toJsonSchema(doc, resolveRef(doc, node['$ref']), depth + 1);
  }
  const result: Json = {};
  for (const [key, value] of Object.entries(node)) {
    if (!OPENAPI_ONLY_KEYWORDS.has(key)) {
      result[key] = toJsonSchema(doc, value, depth);
    }
  }
  return result;
}

function resolved(doc: Json, node: unknown): Json {
  const value = isJson(node) && typeof node['$ref'] === 'string' ? resolveRef(doc, node['$ref']) : node;
  return isJson(value) ? value : {};
}

function parametersSchema(doc: Json, parameters: Json[], location: string): Json | undefined {
  const inLocation = parameters.filter((p) => p['in'] === location);
  if (inLocation.length === 0) {
    return undefined;
  }
  const properties: Json = {};
  const required: string[] = [];
  for (const parameter of inLocation) {
    const name = String(parameter['name']);
    properties[name] = toJsonSchema(doc, parameter['schema'] ?? {});
    if (parameter['required'] === true) {
      required.push(name);
    }
  }
  return { type: 'object', properties, required, additionalProperties: false };
}

/** Build the Fastify route schema (params, querystring, body) for one operation. */
export function routeSchema(doc: Json, method: string, path: string): RouteSchema {
  const item = pathItems(doc).find(([name]) => name === path)?.[1];
  const operation = item?.[method.toLowerCase()];
  if (!item || !isJson(operation)) {
    throw new Error(`No operation ${method} ${path} in the contract`);
  }
  const listOf = (value: unknown): Json[] =>
    Array.isArray(value) ? value.map((entry) => resolved(doc, entry)) : [];
  const parameters = [...listOf(item['parameters']), ...listOf(operation['parameters'])];

  const schema: RouteSchema = {};
  const params = parametersSchema(doc, parameters, 'path');
  if (params) {
    schema.params = params;
  }
  const querystring = parametersSchema(doc, parameters, 'query');
  if (querystring) {
    // A query string is open: unknown parameters are ignored, not rejected.
    schema.querystring = { ...querystring, additionalProperties: true };
  }
  const content = resolved(doc, operation['requestBody'])['content'];
  const bodySchema = isJson(content) ? resolved(doc, content['application/json'])['schema'] : undefined;
  if (bodySchema !== undefined) {
    schema.body = toJsonSchema(doc, bodySchema) as Json;
  }
  return schema;
}
