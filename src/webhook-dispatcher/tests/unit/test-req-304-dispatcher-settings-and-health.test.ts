import { describe, expect, it } from 'vitest';
import { loadDispatcherSettings } from '../../src/settings.js';
import { buildApp } from '../../src/app.js';

const TOKEN = 'sentinel-token-value';
const REQUIRED_KEYS = ['SQS_QUEUE_URL', 'AWS_REGION', 'SVIX_SERVER_URL', 'SVIX_AUTH_TOKEN'] as const;

function requiredEnv(): Record<string, string> {
  return {
    SQS_QUEUE_URL: 'https://sqs.eu-west-2.amazonaws.com/000000000000/dispatch',
    AWS_REGION: 'eu-west-2',
    SVIX_SERVER_URL: 'http://localhost:8071',
    SVIX_AUTH_TOKEN: TOKEN,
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

describe('req-304-dispatcher-settings-and-health: settings load with defaults', () => {
  it('req-304-dispatcher-settings-and-health: AC-1 with the four required variables only, SQS_WAIT_SECONDS is 20, PORT is 3100, HOST is 127.0.0.1, and SQS_ENDPOINT is unset', () => {
    const settings = loadDispatcherSettings(requiredEnv());

    expect(settings).toMatchObject({
      queueUrl: 'https://sqs.eu-west-2.amazonaws.com/000000000000/dispatch',
      region: 'eu-west-2',
      svixServerUrl: 'http://localhost:8071',
      svixAuthToken: TOKEN,
      waitSeconds: 20,
      port: 3100,
      host: '127.0.0.1',
    });
    expect(settings.sqsEndpoint).toBeUndefined();
  });

  it('req-304-dispatcher-settings-and-health: SQS_WAIT_SECONDS accepts the bounds 0 and 20', () => {
    expect(loadDispatcherSettings({ ...requiredEnv(), SQS_WAIT_SECONDS: '0' }).waitSeconds).toBe(0);
    expect(loadDispatcherSettings({ ...requiredEnv(), SQS_WAIT_SECONDS: '20' }).waitSeconds).toBe(20);
  });
});

describe('req-304-dispatcher-settings-and-health: a missing or bad value stops the start', () => {
  for (const key of REQUIRED_KEYS) {
    it(`req-304-dispatcher-settings-and-health: AC-2 missing ${key} throws an error that names it and holds no token value`, () => {
      const env: Record<string, string> = { ...requiredEnv() };
      delete env[key];

      const message = messageOf(() => loadDispatcherSettings(env));

      expect(message).toContain(key);
      expect(message).not.toContain(TOKEN);
    });
  }

  it('req-304-dispatcher-settings-and-health: AC-2 an empty string counts as missing', () => {
    const message = messageOf(() =>
      loadDispatcherSettings({ ...requiredEnv(), AWS_REGION: '' }),
    );

    expect(message).toContain('AWS_REGION');
    expect(message).not.toContain(TOKEN);
  });

  it('req-304-dispatcher-settings-and-health: AC-2 SQS_WAIT_SECONDS set to 21 throws an error that names it and holds no token value', () => {
    const message = messageOf(() =>
      loadDispatcherSettings({ ...requiredEnv(), SQS_WAIT_SECONDS: '21' }),
    );

    expect(message).toContain('SQS_WAIT_SECONDS');
    expect(message).not.toContain(TOKEN);
  });

  it('req-304-dispatcher-settings-and-health: AC-2 SVIX_SERVER_URL set to ftp://x throws an error that names it and holds no token value', () => {
    const message = messageOf(() =>
      loadDispatcherSettings({ ...requiredEnv(), SVIX_SERVER_URL: 'ftp://x' }),
    );

    expect(message).toContain('SVIX_SERVER_URL');
    expect(message).not.toContain(TOKEN);
  });
});

describe('req-304-dispatcher-settings-and-health: the health route', () => {
  it('req-304-dispatcher-settings-and-health: AC-3 GET /health returns 200 with { "status": "ok" }', async () => {
    const app = buildApp({ logger: false });
    try {
      const response = await app.inject({ method: 'GET', url: '/health' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok' });
    } finally {
      await app.close();
    }
  });
});
