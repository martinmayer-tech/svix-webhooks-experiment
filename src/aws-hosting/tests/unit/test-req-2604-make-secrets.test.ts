// REQ-2604: one command makes the secret values, and each service takes them.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { makeSecrets } from '../../src/make-secrets.js';
import { guideStacks, tasksOf } from '../stack.js';

const secretKeys = (stack: Parameters<typeof tasksOf>[0]) =>
  [...new Set(tasksOf(stack).flatMap((task) => task.containers.flatMap(({ secrets }) => Object.values(secrets))))]
    .flatMap((place) => /(?:system|acme)-\w{6}:(\w+)::$/.exec(place)?.[1] ?? [])
    .sort();

describe('test-req-2604-make-secrets', () => {
  it('AC-1: makes each key that the templates read', () => {
    expect(Object.keys(makeSecrets('system')).sort()).toEqual(secretKeys(guideStacks('0.25.0').system));
    const partner = ['bearer', 'apiKey', 'basic'].flatMap((AuthType) => secretKeys(guideStacks('0.25.0', {}, { AuthType }).partner));
    // The portal makes the signing secret, and the operator adds it.
    expect([...Object.keys(makeSecrets('partner')), 'RECEIVER_SIGNING_SECRET'].sort()).toEqual([...new Set(partner)].sort());
  });

  it('AC-1: makes new values of 256 bits each time, and no two alike', () => {
    const values = [makeSecrets('system'), makeSecrets('system'), makeSecrets('partner')].flatMap((secrets) => Object.values(secrets));
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) expect(value).toMatch(/^[\w.-]{43,}$/);
  });

  it('AC-1: signs the Svix token with the Svix secret, for ten years', () => {
    const { SVIX_JWT_SECRET = '', SVIX_AUTH_TOKEN = '' } = makeSecrets('system');
    const [header = '', claims = '', signature] = SVIX_AUTH_TOKEN.split('.');
    expect(signature).toBe(createHmac('sha256', SVIX_JWT_SECRET).update(`${header}.${claims}`).digest('base64url'));
    const read = JSON.parse(Buffer.from(claims, 'base64url').toString()) as Record<string, number>;
    expect(read).toMatchObject({ iss: 'svix-server', sub: 'org_23rb8YdGqMT0qIzpgGwdXfHirMu' });
    expect((read['exp'] ?? 0) - Date.now() / 1000).toBeGreaterThan(3649 * 86_400);
  });

  it('AC-1: refuses any other name', () => {
    expect(() => makeSecrets('acme')).toThrow('Name one kind of secret: system or partner.');
  });
});
