// REQ-2801: the developer page shows every event of the running version, and each link on it works.
import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { EVENT_TYPES, isOwnedEventType, loadSchema, validateEvent } from '@svix-webhooks-experiment/api-events';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { COMMANDS, SAMPLES_DIR } from '../samples.js';
import { createFakeSvix } from './fake-svix.js';
import { OPERATOR_TOKEN } from './portal-support.js';

const decode = (html: string) =>
  html.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
const publicFile = (name: string) => readFileSync(new URL(`../../public/${name}`, import.meta.url), 'utf8');

describe('test-req-2801-developer-page', () => {
  let app: FastifyInstance;
  let page = '';
  const get = (url: string) => app.inject({ method: 'GET', url });
  const sectionOf = (type: string) => page.split(`<section aria-labelledby="${type}">`)[1]?.split('</section>')[0] ?? '';

  beforeAll(async () => {
    app = buildApp({ svix: createFakeSvix(), operatorToken: OPERATOR_TOKEN, allowHttp: false });
    page = (await get('/developers')).body;
  });
  afterAll(() => app.close());

  it.each(EVENT_TYPES)('AC-1: shows the title, the audience, each field, and the example of %s', (type) => {
    const section = sectionOf(type);
    const schema = loadSchema(type) as { title: string; examples: object[] };
    expect(section).toContain(schema.title);
    expect(section).toContain(isOwnedEventType(type) ? 'Only the partner that owns the record gets it.' : 'Every partner gets it.');

    const shown = [...section.matchAll(/<tr><td><code>([^<]+)<\/code>/g)].map(([, path]) => path);
    const inExample = (value: unknown, path = ''): string[] => {
      if (Array.isArray(value)) return value.flatMap((item) => inExample(item, `${path}[]`));
      if (typeof value !== 'object' || value === null) return [];
      return Object.entries(value).flatMap(([name, child]) => {
        const own = path === '' ? name : `${path}.${name}`;
        return [own, ...inExample(child, own)];
      });
    };
    expect(shown).toEqual(expect.arrayContaining([...new Set(inExample(schema.examples[0]))]));
    expect(new Set(shown).size).toBe(shown.length);

    const example = JSON.parse(decode(/<pre><code>([\s\S]*?)<\/code><\/pre>/.exec(section)?.[1] ?? '')) as unknown;
    expect(validateEvent(example)).toEqual({ valid: true });
  });

  it('AC-1: marks a field that can be absent, and lists the values of a fixed set', () => {
    expect(sectionOf('product.created')).toMatch(/<code>data\.description<\/code><\/td><td>string<\/td><td>Can be absent/);
    expect(sectionOf('product.created')).toMatch(/<code>data\.price\.amount<\/code><\/td><td>integer<\/td><td>Always/);
    expect(sectionOf('order.created')).toMatch(/<code>data\.lines\[\]\.unitPrice\.currency<\/code>/);
    expect(sectionOf('order.status-changed')).toContain('One of <code>pending</code>, <code>paid</code>');
  });

  it('AC-2: each link leads to a heading or a file that exists', async () => {
    const ids = [...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    const links = [...page.matchAll(/ href="([^"]+)"/g)].map(([, href = '']) => href);
    expect(new Set(ids).size).toBe(ids.length);
    expect(links.length).toBeGreaterThan(30);
    for (const link of links) {
      if (link.startsWith('#')) expect(ids).toContain(link.slice(1));
      else if (link.startsWith('/')) expect((await get(link)).statusCode, link).toBe(200);
      else expect(link).toMatch(/^https:\/\//);
    }
    for (const file of Object.keys(COMMANDS)) expect(links).toContain(`/developers/samples/${file}`);
    expect((await get('/')).body).toContain('href="/developers"');
  });

  it('AC-2: serves each schema without its ban on other fields, each sample as it is, and no other file', async () => {
    for (const type of EVENT_TYPES) {
      const reply = await get(`/developers/schemas/${type}.schema.json`);
      expect(reply.headers['content-type']).toBe('application/schema+json; charset=utf-8');
      const strict = JSON.stringify(loadSchema(type));
      expect(strict).toContain('"additionalProperties":false');
      expect(JSON.stringify(reply.json())).toBe(strict.replace(/,"additionalProperties":false|"additionalProperties":false,/g, ''));
    }
    for (const file of readdirSync(SAMPLES_DIR)) {
      const reply = await get(`/developers/samples/${file}`);
      expect(reply.headers['content-type']).toBe('text/plain; charset=utf-8');
      expect(reply.body).toBe(publicFile(`samples/${file}`));
    }
    for (const name of ['..%2Fapp.js', '..%2f..%2fpackage.json', 'constructor', '__proto__', 'receiver.rb', '%2e%2e']) {
      const reply = await get(`/developers/samples/${name}`);
      expect(reply.statusCode, name).toBe(404);
      expect(reply.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    }
  });

  it('AC-3: carries the page policy, and holds no script and no inline style', async () => {
    for (const url of ['/developers', '/developers.css', '/developers/samples/receiver.mjs']) {
      const { headers } = await get(url);
      expect(headers['content-security-policy'], url).toContain("default-src 'self'");
      expect(headers['x-content-type-options'], url).toBe('nosniff');
    }
    expect(page).not.toMatch(/<script|\son[a-z]+=|style=|<!-- /i);
  });

  it('REQ-2802 AC-4: the signature example is right by the rule that the page gives', () => {
    const table = page.split('id="check"')[1]?.split('Right signature')[0] ?? '';
    const right = decode(/Right signature<\/td><td><code>([^<]+)/.exec(page)?.[1] ?? '');
    const [secret = '', , id = '', , time = '', body = ''] = [...(table.split('Signing secret</td>')[1] ?? '').matchAll(/<code>([^<]*)<\/code>/g)].map(([, text = '']) => decode(text));
    const key = Buffer.from(secret.replace('whsec_', ''), 'base64');
    expect(`v1,${createHmac('sha256', key).update(`${id}.${time}.${body}`).digest('base64')}`).toBe(right);
    expect(validateEvent(JSON.parse(body))).toEqual({ valid: true });
  });

  it('REQ-2803: names only buttons, fields, and commands that exist', () => {
    const portal = publicFile('index.html') + publicFile('app.js');
    const steps = page.split('id="start"')[1]?.split('id="check"')[0] ?? '';
    for (const [, name = ''] of steps.matchAll(/<strong>([^<]+)<\/strong>/g)) expect(portal, name).toContain(name);
    for (const [file, command] of Object.entries(COMMANDS)) {
      expect(steps).toContain(`<code>${command(3000).join(' ')}</code>`);
      const sample = publicFile(`samples/${file}`);
      expect(sample).toContain(`// Start it: WEBHOOK_SECRET=whsec_... ${command(3000).join(' ')}`.replace(/^\/\//, file.endsWith('.py') ? '#' : '//'));
    }
  });
});
