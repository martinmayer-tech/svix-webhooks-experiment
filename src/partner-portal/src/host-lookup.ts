import { Resolver } from 'node:dns/promises';
import { isIP } from 'node:net';
import { isPrivateHost } from './private-hosts.js';

/** Gives every address of a host name. An unknown name gives none. Any fault rejects. */
export type ResolveHost = (name: string) => Promise<string[]>;

/** The longest a registration waits for DNS (ADR-0050). */
const LOOKUP_LIMIT_MS = 3000;
const TRY_LIMIT_MS = 1000;

/** The name exists with no record of this type, or it does not exist at all. */
function isNoRecord(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  return code === 'ENODATA' || code === 'ENOTFOUND';
}

async function orNone(query: Promise<string[]>): Promise<string[]> {
  try {
    return await query;
  } catch (error) {
    if (isNoRecord(error)) return [];
    throw error;
  }
}

/**
 * Builds a lookup that asks DNS itself. `dns.lookup` would hold one of the few threads of the process
 * for each slow name, so a partner could stop every other lookup (ADR-0050). Tests pass a server.
 */
export function createHostResolver(servers?: readonly string[]): ResolveHost {
  return async (name) => {
    // One resolver per lookup, because `cancel` ends every query of its resolver.
    const resolver = new Resolver({ timeout: TRY_LIMIT_MS, tries: 2 });
    if (servers !== undefined) resolver.setServers(servers);
    const timer = setTimeout(() => resolver.cancel(), LOOKUP_LIMIT_MS);
    try {
      const found = await Promise.all([orNone(resolver.resolve4(name)), orNone(resolver.resolve6(name))]);
      return found.flat();
    } finally {
      clearTimeout(timer);
      // One failed query ends the lookup, so the other one must not run on.
      resolver.cancel();
    }
  };
}

/** Text that is no address counts as private, so a surprise from DNS never opens the check. */
function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  return family !== 0 && !isPrivateHost(family === 6 ? `[${address}]` : address);
}

/**
 * True when every address of `hostname` (as `URL.hostname` gives it) is public. A name with no address,
 * a DNS fault, or no answer in time gives false. The caller has refused a private literal address.
 */
export async function isPublicHost(hostname: string, resolveHost: ResolveHost): Promise<boolean> {
  const literal = hostname.startsWith('[') ? hostname.slice(1, -1) : hostname;
  if (isIP(literal) !== 0) return !isPrivateHost(hostname);
  try {
    const addresses = await resolveHost(hostname);
    return addresses.length > 0 && addresses.every(isPublicAddress);
  } catch {
    return false;
  }
}
