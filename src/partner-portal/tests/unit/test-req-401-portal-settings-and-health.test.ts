import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadPortalSettings } from '../../src/settings.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const SVIX_TOKEN = 'svix-sentinel-token-value';
const REQUIRED_KEYS = ['SVIX_SERVER_URL', 'SVIX_AUTH_TOKEN', 'PORTAL_OPERATOR_TOKEN'] as const;

function requiredEnv(): Record<string, string | undefined> {
  return {
    SVIX_SERVER_URL: 'http://localhost:8071',
    SVIX_AUTH_TOKEN: SVIX_TOKEN,
    PORTAL_OPERATOR_TOKEN: OPERATOR_TOKEN,
  };
}

// Returns the message thrown by fn. Fails the test when fn does not throw.
function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected the call to throw');
}

interface BadSetting {
  label: string;
  variable: string;
  env: Record<string, string | undefined>;
}

const BAD_SETTINGS: BadSetting[] = [
  {
    label: 'an operator token of 10 characters',
    variable: 'PORTAL_OPERATOR_TOKEN',
    env: { PORTAL_OPERATOR_TOKEN: 'a1b2c3d4e5' },
  },
  {
    label: 'an operator token of 31 characters',
    variable: 'PORTAL_OPERATOR_TOKEN',
    env: { PORTAL_OPERATOR_TOKEN: 'x'.repeat(31) },
  },
  {
    label: 'an empty operator token',
    variable: 'PORTAL_OPERATOR_TOKEN',
    env: { PORTAL_OPERATOR_TOKEN: '' },
  },
  {
    label: 'a missing operator token',
    variable: 'PORTAL_OPERATOR_TOKEN',
    env: { PORTAL_OPERATOR_TOKEN: undefined },
  },
  {
    label: 'a missing Svix token',
    variable: 'SVIX_AUTH_TOKEN',
    env: { SVIX_AUTH_TOKEN: undefined },
  },
  {
    label: 'an empty Svix token',
    variable: 'SVIX_AUTH_TOKEN',
    env: { SVIX_AUTH_TOKEN: '' },
  },
  {
    label: 'a missing Svix server URL',
    variable: 'SVIX_SERVER_URL',
    env: { SVIX_SERVER_URL: undefined },
  },
  {
    label: 'an ftp Svix server URL',
    variable: 'SVIX_SERVER_URL',
    env: { SVIX_SERVER_URL: 'ftp://svix.example' },
  },
  {
    label: 'a Svix server URL with no scheme',
    variable: 'SVIX_SERVER_URL',
    env: { SVIX_SERVER_URL: 'svix.example' },
  },
  {
    label: 'a relative Svix server URL',
    variable: 'SVIX_SERVER_URL',
    env: { SVIX_SERVER_URL: '/relative/path' },
  },
  {
    label: 'a PORTAL_ALLOW_HTTP of yes',
    variable: 'PORTAL_ALLOW_HTTP',
    env: { PORTAL_ALLOW_HTTP: 'yes' },
  },
  {
    label: 'a PORTAL_ALLOW_HTTP of TRUE',
    variable: 'PORTAL_ALLOW_HTTP',
    env: { PORTAL_ALLOW_HTTP: 'TRUE' },
  },
  {
    label: 'a PORTAL_ALLOW_HTTP of 1',
    variable: 'PORTAL_ALLOW_HTTP',
    env: { PORTAL_ALLOW_HTTP: '1' },
  },
  { label: 'a PORT of 0', variable: 'PORT', env: { PORT: '0' } },
  { label: 'a PORT of 65536', variable: 'PORT', env: { PORT: '65536' } },
  { label: 'a PORT of abc', variable: 'PORT', env: { PORT: 'abc' } },
  { label: 'a PORT of 3.5', variable: 'PORT', env: { PORT: '3.5' } },
  { label: 'a PORT of -1', variable: 'PORT', env: { PORT: '-1' } },
];

describe('req-401-portal-settings-and-health: settings load with defaults', () => {
  it('req-401-portal-settings-and-health: AC-1 with the three required variables only, port is 3200, host is 127.0.0.1, and allowHttp is false', () => {
    const settings = loadPortalSettings(requiredEnv());

    expect(settings).toMatchObject({
      svixServerUrl: 'http://localhost:8071',
      svixAuthToken: SVIX_TOKEN,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      port: 3200,
      host: '127.0.0.1',
    });
  });

  it('req-401-portal-settings-and-health: AC-1 with every variable set, the settings hold the given values', () => {
    const settings = loadPortalSettings({
      ...requiredEnv(),
      PORTAL_ALLOW_HTTP: 'true',
      PORT: '4100',
      HOST: '0.0.0.0',
    });

    expect(settings).toMatchObject({
      allowHttp: true,
      port: 4100,
      host: '0.0.0.0',
    });
  });

  it('req-401-portal-settings-and-health: AC-1 PORTAL_ALLOW_HTTP of false gives allowHttp false', () => {
    expect(loadPortalSettings({ ...requiredEnv(), PORTAL_ALLOW_HTTP: 'false' }).allowHttp).toBe(false);
  });

  it('req-401-portal-settings-and-health: AC-1 PORT accepts the bounds 1 and 65535', () => {
    expect(loadPortalSettings({ ...requiredEnv(), PORT: '1' }).port).toBe(1);
    expect(loadPortalSettings({ ...requiredEnv(), PORT: '65535' }).port).toBe(65535);
  });
});

describe('req-401-portal-settings-and-health: a missing or bad value stops the start', () => {
  for (const key of REQUIRED_KEYS) {
    it(`req-401-portal-settings-and-health: AC-2 missing ${key} throws an error that names it and holds no token value`, () => {
      const env = { ...requiredEnv(), [key]: undefined };

      const message = messageOf(() => loadPortalSettings(env));

      expect(message).toContain(key);
      expect(message).not.toContain(SVIX_TOKEN);
      expect(message).not.toContain(OPERATOR_TOKEN);
    });
  }

  for (const setting of BAD_SETTINGS) {
    it(`req-401-portal-settings-and-health: AC-2 ${setting.label} throws an error that names ${setting.variable} and holds no token value`, () => {
      const env = { ...requiredEnv(), ...setting.env };

      const message = messageOf(() => loadPortalSettings(env));

      expect(message).toContain(setting.variable);
      expect(message).not.toContain(SVIX_TOKEN);
      expect(message).not.toContain(OPERATOR_TOKEN);
      const shortToken = setting.env.PORTAL_OPERATOR_TOKEN;
      if (shortToken) {
        expect(message).not.toContain(shortToken);
      }
    });
  }

  it('req-401-portal-settings-and-health: AC-2 a bad Svix server URL does not echo the valid Svix token', () => {
    const message = messageOf(() =>
      loadPortalSettings({
        ...requiredEnv(),
        SVIX_SERVER_URL: 'ftp://svix.example',
      }),
    );

    expect(message).not.toContain(SVIX_TOKEN);
  });
});

describe('req-401-portal-settings-and-health: AC-3 health', () => {
  let svix: FakeSvix;
  let app: FastifyInstance;

  beforeEach(() => {
    svix = createFakeSvix();
    app = buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      logStream: quietLogStream(),
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('req-401-portal-settings-and-health: AC-3 GET /health with no token returns 200 and status ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('req-401-portal-settings-and-health: AC-3 GET /health ignores a wrong Authorization header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { authorization: 'Bearer not-a-real-token' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });
});

describe('req-401-portal-settings-and-health: public page and contract routes', () => {
  let svix: FakeSvix;
  let app: FastifyInstance;

  beforeEach(() => {
    svix = createFakeSvix();
    app = buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      logStream: quietLogStream(),
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('req-401-portal-settings-and-health: GET / serves the page as text/html with the script tag', async () => {
    const res = await app.inject({ method: 'GET', url: '/' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/html/);
    expect(res.body).toContain('<script src="/app.js" defer></script>');
    expect(res.body).toBe(readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8'));
  });

  it('req-401-portal-settings-and-health: GET /app.js serves the script as javascript', async () => {
    const res = await app.inject({ method: 'GET', url: '/app.js' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/javascript/);
    expect(res.body).toBe(readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8'));
  });

  it('req-401-portal-settings-and-health: GET /openapi.yaml serves the contract as application/yaml', async () => {
    const res = await app.inject({ method: 'GET', url: '/openapi.yaml' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/yaml/);
    expect(res.body).toBe(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
  });

  for (const url of ['/', '/app.js']) {
    it(`req-401-portal-settings-and-health: ${url} carries the CSP and nosniff headers`, async () => {
      const res = await app.inject({ method: 'GET', url });

      expect(res.headers['content-security-policy']).toBe("default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  }

  it('req-401-portal-settings-and-health: an unknown route gets 404 with the NOT_FOUND envelope', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/does-not-exist' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});
