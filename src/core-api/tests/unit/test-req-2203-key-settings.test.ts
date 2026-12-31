import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { parsePartnerKeys } from '../../src/keys.js';

const MARKER = 'marker-key-123456';
const KEYS = ['first-key-of-one-', 'second-key-of-one', 'a-key:with-a-colon'];

describe('req-2203-key-settings: a bad key setting stops the start and shows no key', () => {
  it('reads each entry, with blanks around it and a colon inside the key', () => {
    expect(parsePartnerKeys(undefined)).toEqual([]);
    expect(parsePartnerKeys('')).toEqual([]);
    expect(parsePartnerKeys(` app_1:${KEYS[0]} , app_1:${KEYS[1]},app_2:${KEYS[2]},`)).toEqual([
      { partnerId: 'app_1', key: KEYS[0] },
      { partnerId: 'app_1', key: KEYS[1] },
      { partnerId: 'app_2', key: KEYS[2] },
    ]);
  });

  it.each([
    ['no key', 'app_1:'],
    ['a blank key', 'app_1:  '],
    ['no partner', `:${MARKER}`],
    ['no colon', MARKER],
    ['a bad partner id', `partner-1:${MARKER}`],
    ['a key under 16 characters', 'app_1:marker-key-1234'],
    ['a space between entries', `app_1:${MARKER} app_2:${MARKER}2`],
    ['a semicolon between entries', `app_1:${MARKER};app_2:${MARKER}2`],
    ['a letter that a header cannot carry', `app_1:${MARKER}é`],
    ['a good entry before a bad one', `app_1:${MARKER},app_2`],
  ])('AC-1: refuses an entry with %s', (_label, raw) => {
    let message = '';
    try {
      parsePartnerKeys(raw);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('CORE_API_PARTNER_KEYS');
    expect(message).not.toContain('marker-key');
  });

  it('counts blank entries, so the message points at the bad one', () => {
    expect(() => parsePartnerKeys(`app_1:${MARKER},,app_2`)).toThrow(/entry 3 /);
  });

  it.each([
    ['a blank key', ['operator-key'], [{ partnerId: 'app_1', key: '' }]],
    ['a key of two partners', ['operator-key'], [{ partnerId: 'app_1', key: MARKER }, { partnerId: 'app_2', key: MARKER }]],
    ['a key of an operator and a partner', [MARKER], [{ partnerId: 'app_1', key: MARKER }]],
  ])('AC-1: refuses a table with %s', async (_label, apiKeys, partnerKeys) => {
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
