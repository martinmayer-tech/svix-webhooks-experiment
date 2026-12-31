import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { callerAddress, createLimiter, limitSetting, trustedProxySetting } from '../../src/rate-limit.js';

const COPIES = ['core-api', 'partner-portal', 'partner-bff', 'partner-receiver'];

describe('test-req-1601-limiter', () => {
  it('AC-1: gives the wait past the limit, and a fresh window after 60 s', () => {
    let now = 1000;
    const limiter = createLimiter(3, () => now);
    expect([limiter.take('a'), limiter.take('a'), limiter.take('a')]).toEqual([0, 0, 0]);
    now += 10_500;
    expect(limiter.take('a')).toBe(50);
    expect(limiter.take('b')).toBe(0);
    now = 1000 + 59_999;
    expect(limiter.take('a')).toBe(1);
    now = 1000 + 60_000;
    expect(limiter.take('a')).toBe(0);
  });

  it('AC-1: blocked counts nothing and starts at the limit', () => {
    let now = 0;
    const limiter = createLimiter(2, () => now);
    for (let i = 0; i < 10; i += 1) expect(limiter.blocked('a')).toBe(0);
    limiter.take('a');
    expect(limiter.blocked('a')).toBe(0);
    limiter.take('a');
    expect(limiter.blocked('a')).toBe(60);
    now = 60_000;
    expect(limiter.blocked('a')).toBe(0);
  });

  it('AC-2: holds at most 10,000 callers and drops ended windows before live ones', () => {
    let now = 0;
    const limiter = createLimiter(1, () => now);
    for (let i = 0; i < 20_000; i += 1) limiter.take(`x${i}`);
    expect(limiter.size()).toBe(10_000);
    // The oldest callers left, and the newest stay.
    expect(limiter.blocked('x0')).toBe(0);
    expect(limiter.blocked('x19999')).toBe(60);
    now = 60_000;
    limiter.take('fresh');
    expect(limiter.size()).toBe(1);
  });

  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['::FFFF:203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:0db8:0001:0002::9', '2001:db8:1:2'],
    ['2001:db8::1', '2001:db8:0:0'],
    ['::1', '0:0:0:0'],
    ['fe80::1%eth0', 'fe80:0:0:0'],
    ['1:2:3:4:5:6:1.2.3.4', '1:2:3:4'],
    // Some proxies add the port of the caller. A new connection must not make a new caller (0000066).
    ['203.0.113.1:4711', '203.0.113.1'],
    ['[2001:db8::1]:4711', '2001:db8:0:0'],
    ['[::ffff:203.0.113.1]:4711', '203.0.113.1'],
    // Text that is no address counts as one caller.
    ['unknown', 'unknown'],
    ['caller-1', 'unknown'],
    ['203.0.113.1:x', 'unknown'],
  ])('counts %s as %s', (ip, caller) => {
    expect(callerAddress(ip)).toBe(caller);
  });

  it('AC-3: takes a whole number from 1 to 1,000,000 and falls back when unset', () => {
    expect(limitSetting('RATE_LIMIT_PER_MINUTE', undefined, 600)).toBe(600);
    expect(limitSetting('RATE_LIMIT_PER_MINUTE', '', 600)).toBe(600);
    expect(limitSetting('RATE_LIMIT_PER_MINUTE', '1', 600)).toBe(1);
    expect(limitSetting('RATE_LIMIT_PER_MINUTE', '1000000', 600)).toBe(1_000_000);
    for (const bad of ['0', '1.5', 'abc', '1000001', '-1', '1e3', ' 5']) {
      expect(() => limitSetting('RATE_LIMIT_PER_MINUTE', bad, 600)).toThrow(
        /^RATE_LIMIT_PER_MINUTE must be a whole number from 1 to 1000000\.$/,
      );
    }
  });

  it('REQ-2503 AC-3: takes addresses and ranges, and gives nothing when unset', () => {
    const read = (raw: string | undefined) => trustedProxySetting('TRUSTED_PROXY_ADDRESSES', raw);
    expect([read(undefined), read('')]).toEqual([undefined, undefined]);
    expect(read('10.0.1.0/24, 10.0.2.9,2001:db8::/32,::1')).toEqual(['10.0.1.0/24', '10.0.2.9', '2001:db8::/32', '::1']);
    expect(read('10.0.0.0/8')).toEqual(['10.0.0.0/8']);
    expect(read('fd00::/8, ::ffff:10.0.0.0/104')).toEqual(['fd00::/8', '::ffff:10.0.0.0/104']);
    for (const bad of ['balancer.test', '10.0.0.0/7', '0.0.0.0/0', '::/0', '10.0.0.0/33', '10.0.0.0/', '10.0.0.0/8/8', '10.0.0.0/08', '10.0.0.1,', ',', ' ', 'true', 'loopback', 'fe80::1%eth0', '2001:db8::/129', '::ffff:0:0/96', '::ffff:0.0.0.0/96', '::ffff:128.0.0.0/97', '0:0:0:0:0:FFFF::/96', '::/64', 'f::/8']) {
      expect(() => read(bad)).toThrow(/^TRUSTED_PROXY_ADDRESSES must be IP addresses or CIDR ranges split by commas, and no range wider than \/8\.$/);
    }
  });

  it('keeps the four copies the same', () => {
    const texts = COPIES.map((id) => readFileSync(new URL(`../../../${id}/src/rate-limit.ts`, import.meta.url), 'utf8'));
    expect(new Set(texts).size).toBe(1);
  });
});
