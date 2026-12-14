// Module interface these tests import (the implementer provides it):
//
// ../../src/settings.js
//   loadSettings(env: Record<string, string | undefined>): ReceiverSettings
//     ReceiverSettings = {
//       signingSecret: string;            // RECEIVER_SIGNING_SECRET, starts with whsec_
//       authType: 'none' | 'bearer' | 'apiKey' | 'basic';
//       authToken?: string;               // RECEIVER_AUTH_TOKEN, bearer only
//       apiKeyHeader: string;             // RECEIVER_API_KEY_HEADER, default 'X-API-Key'
//       apiKey?: string;                  // RECEIVER_API_KEY, apiKey only
//       basicUsername?: string;           // RECEIVER_BASIC_USERNAME, basic only
//       basicPassword?: string;           // RECEIVER_BASIC_PASSWORD, basic only
//       readToken: string;                // RECEIVER_READ_TOKEN, 32 or more characters
//       maxEvents: number;                // RECEIVER_MAX_EVENTS, 1 to 100000, default 1000
//       port: number;                     // PORT, default 3300
//       host: string;                     // HOST, default '127.0.0.1'
//     }
//     Throws an Error whose message names the bad variable and holds no secret value.
//
// ../../src/app.js
//   buildApp(options: { settings: ReceiverSettings; logger?: Writable; now?: () => Date }): FastifyInstance
//     logger: a stream that receives the JSON log lines. Absent means no log output.
//     now: the receiver clock for receivedAt. The 5-minute timestamp check uses the SDK clock.
//
// ../../src/server.ts is the entry point. It starts the receiver and exits with code 1 on a bad setting.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

type Env = Record<string, string | undefined>;

const RECEIVER_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const SERVER_ENTRY = 'src/server.ts';

// Each value here is a secret. A settings error must never hold one.
const SECRET_KEYS = [
  'RECEIVER_SIGNING_SECRET',
  'RECEIVER_AUTH_TOKEN',
  'RECEIVER_READ_TOKEN',
  'RECEIVER_API_KEY',
  'RECEIVER_BASIC_PASSWORD',
] as const;

function newSecret(): string {
  return `whsec_${randomBytes(24).toString('base64')}`;
}

// 24 random bytes in base64url give exactly 32 characters.
function newToken(): string {
  return randomBytes(24).toString('base64url');
}

function baseEnv(overrides: Env = {}): Env {
  return {
    RECEIVER_SIGNING_SECRET: newSecret(),
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: newToken(),
    ...overrides,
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

// The environment for a child process: only the given values, plus PATH.
function childEnv(env: Env): Record<string, string> {
  const clean: Record<string, string> = { PATH: process.env.PATH ?? '' };
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

const apps: FastifyInstance[] = [];

function receiverFor(env: Env): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env) });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-501-receiver-settings-and-health: AC-1 valid settings', () => {
  it('req-501-receiver-settings-and-health: AC-1 bearer with a token and a 32-character read token loads port 3300, host 127.0.0.1, and maxEvents 1000', () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    expect(env.RECEIVER_READ_TOKEN).toHaveLength(32);

    const settings = loadSettings(env);

    expect(settings).toMatchObject({
      signingSecret: env.RECEIVER_SIGNING_SECRET,
      authType: 'bearer',
      authToken: token,
      readToken: env.RECEIVER_READ_TOKEN,
      maxEvents: 1000,
      port: 3300,
      host: '127.0.0.1',
    });
  });

  it('req-501-receiver-settings-and-health: AC-1 none needs no auth value and loads with the same defaults', () => {
    const settings = loadSettings(baseEnv({ RECEIVER_AUTH_TYPE: 'none' }));

    expect(settings).toMatchObject({ authType: 'none', maxEvents: 1000, port: 3300, host: '127.0.0.1' });
  });

  it('req-501-receiver-settings-and-health: AC-1 apiKey with a key loads the header name X-API-Key by default', () => {
    const settings = loadSettings(baseEnv({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: 'key-value-1' }));

    expect(settings).toMatchObject({ authType: 'apiKey', apiKey: 'key-value-1', apiKeyHeader: 'X-API-Key' });
  });

  it('req-501-receiver-settings-and-health: AC-1 basic with a username and a password loads both values', () => {
    const password = newToken();
    const settings = loadSettings(
      baseEnv({ RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_USERNAME: 'partner', RECEIVER_BASIC_PASSWORD: password }),
    );

    expect(settings).toMatchObject({ authType: 'basic', basicUsername: 'partner', basicPassword: password });
  });

  it('req-501-receiver-settings-and-health: AC-1 the optional variables replace their defaults when set', () => {
    const settings = loadSettings(
      baseEnv({
        RECEIVER_AUTH_TYPE: 'apiKey',
        RECEIVER_API_KEY: 'key-value-1',
        RECEIVER_API_KEY_HEADER: 'X-Partner-Key',
        RECEIVER_MAX_EVENTS: '250',
        PORT: '3999',
        HOST: '0.0.0.0',
      }),
    );

    expect(settings).toMatchObject({ apiKeyHeader: 'X-Partner-Key', maxEvents: 250, port: 3999, host: '0.0.0.0' });
  });
});

interface BadCase {
  label: string;
  variable: string;
  overrides: Env;
}

const BAD_CASES: BadCase[] = [
  {
    label: 'a missing signing secret',
    variable: 'RECEIVER_SIGNING_SECRET',
    overrides: { RECEIVER_SIGNING_SECRET: undefined },
  },
  {
    label: 'a signing secret with no whsec_ prefix',
    variable: 'RECEIVER_SIGNING_SECRET',
    overrides: { RECEIVER_SIGNING_SECRET: `secret_${randomBytes(24).toString('base64')}` },
  },
  {
    label: 'an empty signing secret',
    variable: 'RECEIVER_SIGNING_SECRET',
    overrides: { RECEIVER_SIGNING_SECRET: '' },
  },
  {
    label: 'a missing auth type',
    variable: 'RECEIVER_AUTH_TYPE',
    overrides: { RECEIVER_AUTH_TYPE: undefined },
  },
  {
    label: 'an auth type of digest',
    variable: 'RECEIVER_AUTH_TYPE',
    overrides: { RECEIVER_AUTH_TYPE: 'digest' },
  },
  {
    label: 'an auth type of BEARER in capitals',
    variable: 'RECEIVER_AUTH_TYPE',
    overrides: { RECEIVER_AUTH_TYPE: 'BEARER' },
  },
  {
    label: 'bearer with no token',
    variable: 'RECEIVER_AUTH_TOKEN',
    overrides: { RECEIVER_AUTH_TYPE: 'bearer' },
  },
  {
    label: 'bearer with an empty token',
    variable: 'RECEIVER_AUTH_TOKEN',
    overrides: { RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: '' },
  },
  {
    label: 'apiKey with no key',
    variable: 'RECEIVER_API_KEY',
    overrides: { RECEIVER_AUTH_TYPE: 'apiKey' },
  },
  {
    label: 'basic with no username',
    variable: 'RECEIVER_BASIC_USERNAME',
    overrides: { RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_PASSWORD: newToken() },
  },
  {
    label: 'basic with no password',
    variable: 'RECEIVER_BASIC_PASSWORD',
    overrides: { RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_USERNAME: 'partner' },
  },
  {
    label: 'a missing read token',
    variable: 'RECEIVER_READ_TOKEN',
    overrides: { RECEIVER_READ_TOKEN: undefined },
  },
  {
    label: 'a read token of 20 characters',
    variable: 'RECEIVER_READ_TOKEN',
    overrides: { RECEIVER_READ_TOKEN: newToken().slice(0, 20) },
  },
  {
    label: 'a read token of 31 characters',
    variable: 'RECEIVER_READ_TOKEN',
    overrides: { RECEIVER_READ_TOKEN: newToken().slice(0, 31) },
  },
  {
    label: 'a maxEvents of 0',
    variable: 'RECEIVER_MAX_EVENTS',
    overrides: { RECEIVER_MAX_EVENTS: '0' },
  },
  {
    label: 'a maxEvents of 100001',
    variable: 'RECEIVER_MAX_EVENTS',
    overrides: { RECEIVER_MAX_EVENTS: '100001' },
  },
  {
    label: 'a maxEvents of 1.5',
    variable: 'RECEIVER_MAX_EVENTS',
    overrides: { RECEIVER_MAX_EVENTS: '1.5' },
  },
  {
    label: 'a maxEvents of abc',
    variable: 'RECEIVER_MAX_EVENTS',
    overrides: { RECEIVER_MAX_EVENTS: 'abc' },
  },
  {
    label: 'a PORT of 0',
    variable: 'PORT',
    overrides: { PORT: '0' },
  },
  {
    label: 'a PORT of 70000',
    variable: 'PORT',
    overrides: { PORT: '70000' },
  },
];

// The bad cases that stop the process at start. Each one is also checked through the entry point.
const START_LABELS = [
  'a missing signing secret',
  'bearer with no token',
  'a read token of 20 characters',
  'a maxEvents of 0',
];
const START_CASES = BAD_CASES.filter((testCase) => START_LABELS.includes(testCase.label));

describe('req-501-receiver-settings-and-health: AC-2 a bad setting names the variable', () => {
  for (const testCase of BAD_CASES) {
    it(`req-501-receiver-settings-and-health: AC-2 ${testCase.label} throws an error that names ${testCase.variable} and holds no secret value`, () => {
      const env = baseEnv(testCase.overrides);

      const message = messageOf(() => loadSettings(env));

      expect(message).toContain(testCase.variable);
      for (const key of SECRET_KEYS) {
        const value = env[key];
        if (value) {
          expect(message).not.toContain(value);
        }
      }
    });
  }
});

describe('req-501-receiver-settings-and-health: AC-2 the start prints the error and exits with code 1', () => {
  for (const testCase of START_CASES) {
    it(`req-501-receiver-settings-and-health: AC-2 the start with ${testCase.label} exits with code 1 and prints an error that names ${testCase.variable}`, () => {
      const env = baseEnv(testCase.overrides);

      const result = spawnSync(TSX_BIN, [SERVER_ENTRY], {
        cwd: RECEIVER_ROOT,
        env: childEnv(env),
        encoding: 'utf8',
        timeout: 30_000,
      });

      const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
      expect(result.status).toBe(1);
      expect(output).toContain(testCase.variable);
      for (const key of SECRET_KEYS) {
        const value = env[key];
        if (value) {
          expect(output).not.toContain(value);
        }
      }
    }, 60_000);
  }
});

describe('req-501-receiver-settings-and-health: AC-3 health and contract', () => {
  it('req-501-receiver-settings-and-health: AC-3 GET /health with no auth returns 200 and status ok on a bearer receiver', async () => {
    const app = receiverFor(baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() }));

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('req-501-receiver-settings-and-health: AC-3 GET /health ignores a wrong Authorization header', async () => {
    const app = receiverFor(baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() }));

    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { authorization: 'Bearer not-a-real-token' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('req-501-receiver-settings-and-health: AC-3 GET /health on a none receiver returns 200 and status ok', async () => {
    const app = receiverFor(baseEnv({ RECEIVER_AUTH_TYPE: 'none' }));

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('req-501-receiver-settings-and-health: AC-3 GET /openapi.yaml serves the receiver contract as YAML with no auth', async () => {
    const app = receiverFor(baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() }));

    const res = await app.inject({ method: 'GET', url: '/openapi.yaml' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/yaml/);
    expect(res.body).toBe(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
  });
});
