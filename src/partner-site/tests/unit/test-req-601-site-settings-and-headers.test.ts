// Module interface these tests import (the implementer provides it):
//
// ../../src/settings.js
//   loadSettings(env: Record<string, string | undefined>): SiteSettings
//     SiteSettings = {
//       bffOrigin: string;   // the origin of SITE_BFF_URL, required
//       port: number;        // PORT, default 3500
//       host: string;        // HOST, default '127.0.0.1'
//     }
//     Throws an Error whose message names the bad variable.
//
// ../../src/app.js
//   buildApp(options: { settings: SiteSettings; logger?: false | { level: string; stream: Writable } }): FastifyInstance
//
// ../../src/server.ts is the entry point. It starts the site and exits with code 1 on a bad setting.

import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

type Env = Record<string, string | undefined>;

const SITE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const SERVER_ENTRY = 'src/server.ts';
const BFF_URL = 'http://127.0.0.1:3400';
const PAGE_POLICY =
  "default-src 'self'; connect-src 'self' http://127.0.0.1:3400; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

const page = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
const contract = readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8');

const BAD_SETTINGS: { label: string; env: Env; variable: string }[] = [
  { label: 'a missing SITE_BFF_URL', env: {}, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL ftp://x', env: { SITE_BFF_URL: 'ftp://x' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with credentials', env: { SITE_BFF_URL: 'http://u:p@x' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with a path', env: { SITE_BFF_URL: 'http://x/api' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with a query', env: { SITE_BFF_URL: 'http://x?a=1' }, variable: 'SITE_BFF_URL' },
  { label: 'PORT abc', env: { SITE_BFF_URL: BFF_URL, PORT: 'abc' }, variable: 'PORT' },
];

const MORE_BAD_SETTINGS: { label: string; env: Env; variable: string }[] = [
  { label: 'an empty SITE_BFF_URL', env: { SITE_BFF_URL: '' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL that is not a URL', env: { SITE_BFF_URL: 'not a url' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with a fragment', env: { SITE_BFF_URL: 'http://x#top' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with an empty query', env: { SITE_BFF_URL: 'http://x/?' }, variable: 'SITE_BFF_URL' },
  { label: 'SITE_BFF_URL with a user only', env: { SITE_BFF_URL: 'https://u@x' }, variable: 'SITE_BFF_URL' },
  { label: 'PORT 0', env: { SITE_BFF_URL: BFF_URL, PORT: '0' }, variable: 'PORT' },
  { label: 'PORT 65536', env: { SITE_BFF_URL: BFF_URL, PORT: '65536' }, variable: 'PORT' },
];

// Returns the message thrown by fn. Fails the test when fn does not throw.
function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected the call to throw');
}

// The environment for a child process: only the given values, plus PATH.
function childEnv(env: Env): Record<string, string> {
  const clean: Record<string, string> = { PATH: process.env.PATH ?? '' };
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined) clean[key] = value;
  }
  return clean;
}

const apps: FastifyInstance[] = [];

function siteFor(env: Env, logger: false | { level: string; stream: Writable } = false): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env), logger });
  apps.push(app);
  return app;
}

/** A log stream that keeps each JSON line. */
function logCapture(): { stream: Writable; lines: () => Record<string, unknown>[]; text: () => string } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      chunks.push(String(chunk));
      done();
    },
  });
  const text = () => chunks.join('');
  const lines = () =>
    text()
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  return { stream, lines, text };
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-601-site-settings-and-headers: AC-1 valid settings and health', () => {
  it('req-601-site-settings-and-headers: AC-1 SITE_BFF_URL alone loads the BFF origin, port 3500, and host 127.0.0.1', () => {
    expect(loadSettings({ SITE_BFF_URL: BFF_URL })).toEqual({ bffOrigin: BFF_URL, port: 3500, host: '127.0.0.1' });
  });

  it('req-601-site-settings-and-headers: AC-1 a trailing slash and an https URL are accepted and give the origin', () => {
    expect(loadSettings({ SITE_BFF_URL: 'http://127.0.0.1:3400/' }).bffOrigin).toBe(BFF_URL);
    expect(loadSettings({ SITE_BFF_URL: 'https://bff.example.test' }).bffOrigin).toBe('https://bff.example.test');
  });

  it('req-601-site-settings-and-headers: AC-1 PORT and HOST override the defaults', () => {
    expect(loadSettings({ SITE_BFF_URL: BFF_URL, PORT: '4500', HOST: '0.0.0.0' })).toMatchObject({
      port: 4500,
      host: '0.0.0.0',
    });
  });

  it('req-601-site-settings-and-headers: AC-1 GET /health returns 200 with status ok', async () => {
    const reply = await siteFor({ SITE_BFF_URL: BFF_URL }).inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);
    expect(reply.json()).toEqual({ status: 'ok' });
  });

  it('req-601-site-settings-and-headers: AC-1 the start with SITE_BFF_URL alone listens on 127.0.0.1:3500 and serves health', async () => {
    const child = spawn(TSX_BIN, [SERVER_ENTRY], {
      cwd: SITE_ROOT,
      env: childEnv({ SITE_BFF_URL: BFF_URL }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += String(chunk)));
    child.stderr.on('data', (chunk) => (output += String(chunk)));
    try {
      let health: { status: number; body: unknown } | undefined;
      const deadline = Date.now() + 20_000;
      while (health === undefined && Date.now() < deadline) {
        try {
          const reply = await fetch('http://127.0.0.1:3500/health');
          health = { status: reply.status, body: await reply.json() };
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      expect(health).toEqual({ status: 200, body: { status: 'ok' } });
      expect(output).toContain('http://127.0.0.1:3500');
    } finally {
      child.kill('SIGTERM');
      await new Promise((resolve) => child.once('exit', resolve));
    }
  }, 30_000);
});

describe('req-601-site-settings-and-headers: AC-2 bad settings name the variable', () => {
  for (const testCase of [...BAD_SETTINGS, ...MORE_BAD_SETTINGS]) {
    it(`req-601-site-settings-and-headers: AC-2 loadSettings with ${testCase.label} throws an error that names ${testCase.variable}`, () => {
      expect(messageOf(() => loadSettings(testCase.env))).toContain(testCase.variable);
    });
  }

  for (const testCase of BAD_SETTINGS) {
    it(`req-601-site-settings-and-headers: AC-2 the start with ${testCase.label} exits with code 1 and prints an error that names ${testCase.variable}`, () => {
      const result = spawnSync(TSX_BIN, [SERVER_ENTRY], {
        cwd: SITE_ROOT,
        env: childEnv(testCase.env),
        encoding: 'utf8',
        timeout: 30_000,
      });
      expect(result.status).toBe(1);
      expect(`${result.stdout ?? ''}${result.stderr ?? ''}`).toContain(testCase.variable);
    }, 35_000);
  }
});

describe('req-601-site-settings-and-headers: AC-3 page policy and config', () => {
  it('req-601-site-settings-and-headers: AC-3 GET / returns the page as text/html with the page policy', async () => {
    const reply = await siteFor({ SITE_BFF_URL: BFF_URL }).inject({ method: 'GET', url: '/' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-type']).toMatch(/^text\/html/);
    expect(reply.headers['content-security-policy']).toBe(PAGE_POLICY);
    expect(reply.body).toBe(page);
  });

  it('req-601-site-settings-and-headers: AC-3 GET /app.js returns the script as text/javascript with the page policy', async () => {
    const reply = await siteFor({ SITE_BFF_URL: BFF_URL }).inject({ method: 'GET', url: '/app.js' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-type']).toMatch(/^text\/javascript/);
    expect(reply.headers['content-security-policy']).toBe(PAGE_POLICY);
    expect(reply.body).toBe(script);
  });

  it('req-601-site-settings-and-headers: AC-3 the page policy names the BFF origin, not the path given with it', async () => {
    const reply = await siteFor({ SITE_BFF_URL: 'https://bff.example.test/' }).inject({ method: 'GET', url: '/' });
    expect(reply.headers['content-security-policy']).toContain("connect-src 'self' https://bff.example.test;");
  });

  it('req-601-site-settings-and-headers: AC-3 GET /config.json returns the BFF origin and the 11 event types in order', async () => {
    const reply = await siteFor({ SITE_BFF_URL: 'http://127.0.0.1:3400/' }).inject({ method: 'GET', url: '/config.json' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-type']).toMatch(/^application\/json/);
    expect(reply.json()).toEqual({ bffUrl: BFF_URL, eventTypes: [...EVENT_TYPES] });
    expect(reply.json().eventTypes).toHaveLength(11);
  });

  it('req-601-site-settings-and-headers: AC-3 GET /openapi.yaml returns the site contract', async () => {
    const reply = await siteFor({ SITE_BFF_URL: BFF_URL }).inject({ method: 'GET', url: '/openapi.yaml' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-type']).toMatch(/^application\/yaml/);
    expect(reply.body).toBe(contract);
  });

  it('req-601-site-settings-and-headers: AC-3 an unknown route gets 404 with the core-api envelope and code NOT_FOUND', async () => {
    const site = siteFor({ SITE_BFF_URL: BFF_URL });
    for (const request of [
      { method: 'GET' as const, url: '/no-such-route' },
      { method: 'POST' as const, url: '/' },
    ]) {
      const reply = await site.inject(request);
      expect(reply.statusCode).toBe(404);
      const body = reply.json();
      expect(Object.keys(body)).toEqual(['error']);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(typeof body.error.message).toBe('string');
    }
  });

  it('req-601-site-settings-and-headers: AC-3 every reply carries nosniff, the unknown route included', async () => {
    const site = siteFor({ SITE_BFF_URL: BFF_URL });
    for (const url of ['/health', '/openapi.yaml', '/', '/app.js', '/config.json', '/no-such-route']) {
      const reply = await site.inject({ method: 'GET', url });
      expect(reply.headers['x-content-type-options'], url).toBe('nosniff');
    }
  });

  it('req-601-site-settings-and-headers: AC-3 only the page and the script carry the page policy', async () => {
    const site = siteFor({ SITE_BFF_URL: BFF_URL });
    for (const url of ['/health', '/openapi.yaml', '/config.json', '/no-such-route']) {
      const reply = await site.inject({ method: 'GET', url });
      expect(reply.headers['content-security-policy'], url).toBeUndefined();
    }
  });

  it('req-601-site-settings-and-headers: AC-3 the request log holds the method, route, and status code only', async () => {
    const capture = logCapture();
    const site = siteFor({ SITE_BFF_URL: BFF_URL }, { level: 'info', stream: capture.stream });
    await site.inject({
      method: 'GET',
      url: '/config.json?probe=query-value-7731',
      headers: { authorization: 'Bearer header-value-7731', cookie: 'session=cookie-value-7731' },
      remoteAddress: '203.0.113.77',
    });

    expect(capture.text()).not.toMatch(/7731|203\.0\.113\.77/);
    const entries = capture.lines().filter((line) => line['statusCode'] !== undefined);
    expect(entries).toHaveLength(1);
    const { method, route, statusCode } = entries[0] ?? {};
    expect({ method, route, statusCode }).toEqual({ method: 'GET', route: '/config.json', statusCode: 200 });
    for (const line of capture.lines()) {
      expect(line).not.toHaveProperty('req');
      expect(line).not.toHaveProperty('res');
    }
  });

  it('req-601-site-settings-and-headers: AC-3 no reply holds a token, a cookie, or a credential', async () => {
    const site = siteFor({ SITE_BFF_URL: BFF_URL });
    for (const url of ['/health', '/', '/app.js', '/config.json']) {
      const reply = await site.inject({ method: 'GET', url });
      expect(reply.headers['set-cookie'], url).toBeUndefined();
      // The page and its script name the sign-in token, but no reply holds a value for one (ADR-0046).
      expect(reply.body, url).not.toMatch(/(bearer|token|secret|password)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i);
    }
    for (const url of ['/health', '/config.json']) {
      const reply = await site.inject({ method: 'GET', url });
      expect(reply.body, url).not.toMatch(/authorization|bearer|token|secret|password/i);
    }
  });
});

describe('req-601-site-settings-and-headers: the static page and its script', () => {
  it('req-601-site-settings-and-headers: the page loads one external script and holds no inline script, style, or external resource', () => {
    expect(page).toContain('<script src="/app.js" defer></script>');
    expect(page.match(/<script/g)).toHaveLength(1);
    expect(page).not.toMatch(/<style|style=|\son[a-z]+=/i);
    expect(page).not.toMatch(/(src|href)="(https?:)?\/\//i);
  });

  it('req-601-site-settings-and-headers: the page holds the summary, filter, status line, list, older page, refresh, and detail parts', () => {
    for (const id of [
      'summary-total',
      'summary-last-received',
      'summary-counts',
      'type-filter',
      'refresh',
      'status',
      'webhook-rows',
      'older-page',
      'detail',
      'detail-id',
      'detail-data',
    ]) {
      expect(page).toContain(`id="${id}"`);
    }
    expect(page).toContain('All event types');
    expect(page).toMatch(/<pre[^>]*id="detail-data"/);
  });

  it('req-601-site-settings-and-headers: the script never writes HTML and never runs strings as code', () => {
    for (const banned of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(']) {
      expect(script, banned).not.toContain(banned);
    }
    expect(script).not.toMatch(/new Function|setTimeout\(\s*['"`]/);
    expect(script).toContain('textContent');
  });

  it('req-601-site-settings-and-headers: the script keeps no data, and only a BFF read sends the token', () => {
    expect(script).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB/);
    expect(script.match(/authorization/gi)).toHaveLength(1);
    expect(script).toMatch(/readJson\(`\$\{bffUrl\}\$\{path\}`, \{ authorization:/);
    expect(script).toContain("credentials: 'omit'");
    expect(script).toContain('/config.json');
    expect(script).toContain('encodeURIComponent');
  });
});
