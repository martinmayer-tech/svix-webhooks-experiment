import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { parsePartnerKeys } from '../../src/keys.js';

const MARKER = 'marker-key-1234';

describe('req-2203-key-settings: a bad key setting stops the start and shows no key', () => {
  it('reads each entry, with blanks around it and a colon inside the key', () => {
    expect(parsePartnerKeys(undefined)).toEqual([]);
    expect(parsePartnerKeys('')).toEqual([]);
    expect(parsePartnerKeys(' app_1:one , app_1:two,app_2:a:b,')).toEqual([
      { partnerId: 'app_1', key: 'one' },
      { partnerId: 'app_1', key: 'two' },
      { partnerId: 'app_2', key: 'a:b' },
    ]);
  });

  it.each([
    ['no key', 'app_1:'],
    ['a blank key', 'app_1:  '],
    ['no partner', `:${MARKER}`],
    ['no colon', MARKER],
    ['a bad partner id', `partner-1:${MARKER}`],
    ['a good entry before a bad one', `app_1:${MARKER},app_2`],
  ])('AC-1: refuses an entry with %s', (_label, raw) => {
    let message = '';
    try {
      parsePartnerKeys(raw);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('CORE_API_PARTNER_KEYS');
    expect(message).not.toContain(MARKER);
  });

  it.each([
    ['two partners', ['operator-key'], [{ partnerId: 'app_1', key: MARKER }, { partnerId: 'app_2', key: MARKER }]],
    ['an operator and a partner', [MARKER], [{ partnerId: 'app_1', key: MARKER }]],
  ])('AC-1: refuses a key that %s share', async (_label, apiKeys, partnerKeys) => {
    const failure = await buildApp({ apiKeys, partnerKeys }).then(
      () => 'started',
      (error: Error) => error.message,
    );
    expect(failure).toContain('CORE_API_PARTNER_KEYS');
    expect(failure).not.toContain(MARKER);
  });

  it.each([
    ['a broken entry', `app_1:${MARKER},app_2`],
    ['a shared key', `app_1:${MARKER},app_2:${MARKER}`],
  ])('AC-1: the process exits with 1 on %s', (_label, raw) => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      env: { PATH: process.env['PATH'], CORE_API_KEYS: 'operator-key', CORE_API_PARTNER_KEYS: raw, PORT: '3999' },
      encoding: 'utf8',
      timeout: 20_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CORE_API_PARTNER_KEYS');
    expect(result.stdout + result.stderr).not.toContain(MARKER);
  }, 30_000);
});
