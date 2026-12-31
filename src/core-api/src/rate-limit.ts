// The rate limiter (ADR-0045). Each service keeps its own copy, since no service imports another.
import { isIP, isIPv6 } from 'node:net';

/** A caller's window starts at its first request. */
const WINDOW_MS = 60_000;
/** Bounds the memory that a flood of new callers can take. */
const MAX_CALLERS = 10_000;

const MAX_LIMIT = 1_000_000;
/** The widest range that a trusted proxy setting takes. */
const MIN_PREFIX = 8;
/** The bits before the IPv4 part of an IPv4-mapped IPv6 address. */
const MAPPED_BITS = 96;
export const DEFAULT_REQUEST_LIMIT = 600;
export const DEFAULT_FAILURE_LIMIT = 20;

export const RATE_LIMITED = { code: 'RATE_LIMITED', message: 'Too many requests.' } as const;

export interface Limiter {
  /** Counts one request. Gives 0 up to the limit, and the whole seconds to wait past it. */
  take(caller: string): number;
  /** Gives the whole seconds to wait once the caller has reached the limit. Counts nothing. */
  blocked(caller: string): number;
  /** The number of callers it tracks. */
  size(): number;
}

/** Counts callers in memory. A restart clears every count. */
export function createLimiter(limit: number, now: () => number = () => performance.now()): Limiter {
  // Every window has the same length, and a new window goes to the end, so the first entry ends first.
  const windows = new Map<string, { endsAt: number; count: number }>();

  const live = (caller: string) => {
    const window = windows.get(caller);
    return window !== undefined && window.endsAt > now() ? window : undefined;
  };
  const wait = (endsAt: number) => Math.ceil((endsAt - now()) / 1000);

  const dropEnded = () => {
    for (const [caller, window] of windows) {
      if (window.endsAt > now()) return;
      windows.delete(caller);
    }
  };

  return {
    take(caller) {
      const window = live(caller);
      if (window !== undefined) {
        window.count += 1;
        return window.count > limit ? wait(window.endsAt) : 0;
      }
      dropEnded();
      if (windows.size >= MAX_CALLERS) {
        const [oldest] = windows.keys();
        if (oldest !== undefined) windows.delete(oldest);
      }
      windows.set(caller, { endsAt: now() + WINDOW_MS, count: 1 });
      return 0;
    },
    blocked(caller) {
      const window = live(caller);
      return window !== undefined && window.count >= limit ? wait(window.endsAt) : 0;
    },
    size: () => windows.size,
  };
}

/**
 * The address a limit counts. An IPv4-mapped address counts as its IPv4 address. An IPv6 address
 * counts by its /64 network, because one host can hold a whole /64. A proxy may add the caller port, and
 * a port must not make a new caller. All text that is no address counts as one caller (ADR-0060).
 */
export function callerAddress(seen: string): string {
  const ip = /^\[([^\]]+)\](?::\d+)?$/.exec(seen)?.[1] ?? seen.replace(/^([\d.]+):\d+$/, '$1');
  if (!isIPv6(ip)) return isIP(ip) === 0 ? 'unknown' : ip;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped !== undefined) return mapped;
  // An IPv4 tail fills the last two groups. Its value never matters here, since only four groups count.
  const [head = '', tail] = ip.replace(/%.*$/, '').replace(/\d+\.\d+\.\d+\.\d+$/, '0:0').split('::');
  const groups = (part: string) => (part === '' ? [] : part.split(':'));
  const left = groups(head);
  const right = groups(tail ?? '');
  const full = [...left, ...Array<string>(8 - left.length - right.length).fill('0'), ...right];
  return full.slice(0, 4).map((group) => Number.parseInt(group, 16).toString(16)).join(':');
}

/** Reads a limit. An unset or empty value takes the fallback. The error never echoes the value. */
export function limitSetting(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < 1 || value > MAX_LIMIT) {
    throw new Error(`${name} must be a whole number from 1 to ${MAX_LIMIT}.`);
  }
  return value;
}

/**
 * An address with no zone, or a CIDR range of at most /8. An IPv6 range near `::` can hold every IPv4
 * address, so a range outside the global, private, and link-local blocks needs a prefix of 104 or more.
 */
function isProxyRange(text: string): boolean {
  const [address = '', prefix, ...rest] = text.split('/');
  const family = isIP(address);
  if (family === 0 || address.includes('%') || rest.length > 0) return false;
  if (prefix === undefined) return true;
  const narrowest = family === 4 ? 32 : 128;
  const widest = family === 4 || /^[23f][\da-f]{3}:/i.test(address) ? MIN_PREFIX : MAPPED_BITS + MIN_PREFIX;
  return /^[1-9]\d*$/.test(prefix) && Number(prefix) >= widest && Number(prefix) <= narrowest;
}

/**
 * Reads the proxies whose `X-Forwarded-For` the service believes, for the Fastify `trustProxy` option
 * (ADR-0060). An unset or empty value trusts none. The error never echoes the value.
 */
export function trustedProxySetting(name: string, raw: string | undefined): string[] | undefined {
  if (raw === undefined || raw === '') return undefined;
  const ranges = raw.split(',').map((part) => part.trim());
  if (!ranges.every(isProxyRange)) {
    throw new Error(`${name} must be IP addresses or CIDR ranges split by commas, and no range wider than /${MIN_PREFIX}.`);
  }
  return ranges;
}
