// The host allowlist (ADR-0046). It stops a web page that points its own name at this address.
import { isIP } from 'node:net';

const LOOPBACK_NAMES = ['localhost', '127.0.0.1', '[::1]'];
const HOST_HEADER = /^(\[[0-9a-f:.]+\]|[a-z0-9_.-]+)(?::\d{1,5})?$/i;

/** One spelling per name: lower case, and the short form of an IPv6 address. Undefined for a bad IPv6 address. */
export function sameSpelling(name: string): string | undefined {
  if (!name.startsWith('[')) return name.toLowerCase();
  try {
    return new URL(`http://${name}`).hostname;
  } catch {
    return undefined;
  }
}

/** The names that the BFF serves: loopback, its own HOST unless that means every address, and the names set by hand. */
export function allowedHostNames(host: string, extra: readonly string[]): ReadonlySet<string> {
  const own = sameSpelling(isIP(host) === 6 ? `[${host}]` : host);
  const names = [...LOOPBACK_NAMES, ...extra];
  if (own !== undefined && own !== '0.0.0.0' && own !== '[::]') names.push(own);
  return new Set(names);
}

/** True when the Host header names an allowed host. The port does not count. */
export function servesHost(allowed: ReadonlySet<string>, header: string): boolean {
  const name = HOST_HEADER.exec(header)?.[1];
  const spelling = name === undefined ? undefined : sameSpelling(name);
  return spelling !== undefined && allowed.has(spelling);
}
