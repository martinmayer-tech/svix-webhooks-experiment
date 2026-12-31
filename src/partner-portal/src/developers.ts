import { readdirSync, readFileSync } from 'node:fs';
import { EVENT_TYPES, isOwnedEventType, loadSchema, type EventType } from '@svix-webhooks-experiment/api-events';
import { Webhook } from 'svix';

/** The part of a JSON Schema that the event schemas use. */
interface Schema {
  $ref?: string;
  $defs?: Record<string, Schema>;
  title?: string;
  description?: string;
  type?: string;
  format?: string;
  const?: string;
  enum?: string[];
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  examples?: object[];
}

interface Field {
  path: string;
  type: string;
  always: boolean;
  note: string;
}

/** One file of the partner kit. */
export interface KitFile {
  contentType: string;
  body: string;
}

export interface PartnerKit {
  page: string;
  css: string;
  schemas: ReadonlyMap<string, KitFile>;
  samples: ReadonlyMap<string, KitFile>;
}

const PUBLIC = new URL('../public/', import.meta.url);

/** The signature example of the page. The secret is made up and signs nothing else. */
const EXAMPLE = {
  secret: `whsec_${Buffer.from('made-up-secret-for-the-page').toString('base64')}`,
  id: 'msg_example',
  timestamp: 1_767_258_000,
};

const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const code = (text: string): string => `<code>${escapeHtml(text)}</code>`;

function table(head: string[], rows: string[][]): string {
  const headCells = head.map((cell) => `<th scope="col">${cell}</th>`).join('');
  const body = rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('\n');
  return `<div class="table"><table>\n<thead><tr>${headCells}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table></div>`;
}

function resolve(root: Schema, schema: Schema): Schema {
  if (schema.$ref === undefined) return schema;
  const found = root.$defs?.[schema.$ref.replace('#/$defs/', '')];
  if (found === undefined) throw new Error(`The schema has no ${schema.$ref}.`);
  return resolve(root, found);
}

function noteOf(schema: Schema): string {
  if (schema.const !== undefined) return `Always ${code(schema.const)}`;
  if (schema.enum !== undefined) return `One of ${schema.enum.map(code).join(', ')}`;
  return escapeHtml(schema.description ?? '');
}

/** Lists each field of an object, with the fields of its nested objects and lists after it. */
function fieldsOf(root: Schema, schema: Schema, prefix = '', parentIsAlways = true): Field[] {
  return Object.entries(schema.properties ?? {}).flatMap(([name, value]) => {
    const field = resolve(root, value);
    const path = `${prefix}${name}`;
    const always = parentIsAlways && (schema.required ?? []).includes(name);
    const item = field.items === undefined ? undefined : resolve(root, field.items);
    const type = field.format ?? field.type ?? 'string';
    return [
      { path, type: item === undefined ? type : 'list', always, note: noteOf(field) },
      ...fieldsOf(root, field, `${path}.`, always),
      ...(item === undefined ? [] : fieldsOf(root, item, `${path}[].`, always)),
    ];
  });
}

/** Copies a schema without its ban on other fields. A partner that checks with it then accepts a later version (ADR-0066). */
function openSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(openSchema);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).filter(([name, child]) => !(name === 'additionalProperties' && child === false));
  return Object.fromEntries(entries.map(([name, child]) => [name, openSchema(child)]));
}

function eventSection(type: EventType): string {
  const schema = loadSchema(type) as Schema;
  const [example] = schema.examples ?? [];
  if (example === undefined) throw new Error(`The schema of ${type} has no example.`);
  const rows = fieldsOf(schema, schema).map(({ path, type: kind, always, note }) => [code(path), kind, always ? 'Always' : 'Can be absent', note]);
  return `<section aria-labelledby="${type}">
<h3 id="${type}">${type}</h3>
<p>${escapeHtml(schema.title ?? '')}. ${isOwnedEventType(type) ? 'Only the partner that owns the record gets it.' : 'Every partner gets it.'} <a href="/developers/schemas/${type}.schema.json">JSON Schema</a></p>
${table(['Field', 'Type', 'Present', 'Notes'], rows)}
<details>
<summary>Example of ${type}</summary>
<pre><code>${escapeHtml(JSON.stringify(example, null, 2))}</code></pre>
</details>
</section>`;
}

function signatureExample(): string {
  const [body] = (loadSchema('product.deleted') as Schema).examples ?? [];
  const text = JSON.stringify(body);
  const { secret, id, timestamp } = EXAMPLE;
  return table(['Part', 'Value'], [
    ['Signing secret', code(secret)],
    [code('svix-id'), code(id)],
    [code('svix-timestamp'), code(String(timestamp))],
    ['Body', code(text)],
    ['Right signature', code(new Webhook(secret).sign(id, new Date(timestamp * 1000), text))],
  ]);
}

/** Puts text in place of a marker. A missing marker stops the start, so no page ever lacks a part. */
function fill(page: string, marker: string, text: string): string {
  if (!page.includes(marker)) throw new Error(`The developer page has no ${marker}.`);
  return page.replace(marker, () => text);
}

/** Builds the page and its files once, from the event schemas (ADR-0066). */
export function buildPartnerKit(): PartnerKit {
  const read = (name: string): string => readFileSync(new URL(name, PUBLIC), 'utf8');
  const contents = `<ul>${EVENT_TYPES.map((type) => `<li><a href="#${type}">${type}</a></li>`).join('')}</ul>`;
  const events = [contents, ...EVENT_TYPES.map(eventSection)].join('\n');
  return {
    page: fill(fill(read('developers.html'), '<!-- signature example -->', signatureExample()), '<!-- events -->', events),
    css: read('developers.css'),
    schemas: new Map(
      EVENT_TYPES.map((type) => [
        `${type}.schema.json`,
        { contentType: 'application/schema+json; charset=utf-8', body: `${JSON.stringify(openSchema(loadSchema(type)), null, 2)}\n` },
      ]),
    ),
    // Plain text keeps a browser from running a sample.
    samples: new Map(
      readdirSync(new URL('samples/', PUBLIC)).map((name) => [name, { contentType: 'text/plain; charset=utf-8', body: read(`samples/${name}`) }]),
    ),
  };
}
