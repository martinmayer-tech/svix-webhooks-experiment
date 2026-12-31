import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';

/** Who sent a request. An operator reaches every record, and a partner reaches its own (ADR-0054). */
export type Caller = { kind: 'operator' } | { kind: 'partner'; partnerId: string };

export interface PartnerKey {
  partnerId: string;
  key: string;
}

const OPERATOR: Caller = { kind: 'operator' };

/** The form of a partner id. It matches `PartnerId` in `openapi.yaml`. */
const PARTNER_ID = /^app_[A-Za-z0-9]{1,64}$/;

export function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/**
 * Visible ASCII with no comma or semicolon, and at least 16 characters. A header can carry each such key, and
 * two entries with the wrong separator between them never read as one key.
 */
const PARTNER_KEY = /^[!-+\--:<-~]{16,}$/;

/** Reads `CORE_API_PARTNER_KEYS`: `{partnerId}:{key}` entries with commas between them. No error shows a value. */
export function parsePartnerKeys(raw: string | undefined): PartnerKey[] {
  return (raw ?? '').split(',').flatMap((part, index) => {
    const entry = part.trim();
    if (entry === '') return [];
    const colon = entry.indexOf(':');
    const partnerId = entry.slice(0, Math.max(colon, 0));
    const key = entry.slice(colon + 1);
    if (!PARTNER_ID.test(partnerId) || !PARTNER_KEY.test(key)) {
      throw new Error(
        `CORE_API_PARTNER_KEYS entry ${index + 1} must have the form {partnerId}:{key}, with a key of 16 or more letters, digits, and symbols.`,
      );
    }
    return [{ partnerId, key }];
  });
}

/** Finds the caller that a key belongs to. */
export type FindCaller = (candidate: string) => Caller | undefined;

/** Builds the key table. A key that two callers share throws, because one of them would get the other's reach. */
export function createKeyTable(operatorKeys: readonly string[], partnerKeys: readonly PartnerKey[]): FindCaller {
  const table: { digest: Buffer; caller: Caller }[] = operatorKeys.map((key) => ({ digest: digest(key), caller: OPERATOR }));
  for (const { partnerId, key } of partnerKeys) {
    if (key === '') throw new Error('CORE_API_PARTNER_KEYS holds an empty key.');
    const own = digest(key);
    const holder = table.find((entry) => entry.digest.equals(own))?.caller;
    if (holder && !(holder.kind === 'partner' && holder.partnerId === partnerId)) {
      throw new Error('CORE_API_PARTNER_KEYS holds a key that another partner or CORE_API_KEYS uses too.');
    }
    table.push({ digest: own, caller: { kind: 'partner', partnerId } });
  }
  return (candidate) => {
    const wanted = digest(candidate);
    // Check every key, with no early exit, so timing does not reveal which key matched.
    return table.reduce<Caller | undefined>(
      (found, entry) => (timingSafeEqual(wanted, entry.digest) ? entry.caller : found),
      undefined,
    );
  };
}

const callers = new WeakMap<FastifyRequest, Caller>();

/** The auth hook sets the caller once the key passes. */
export function setCaller(request: FastifyRequest, caller: Caller): void {
  callers.set(request, caller);
}

/** The caller of a checked request. A route that the auth hook skipped throws here, so it cannot leak a record. */
export function callerOf(request: FastifyRequest): Caller {
  const caller = callers.get(request);
  if (!caller) {
    throw new Error('The key check set no caller for this route.');
  }
  return caller;
}

/** The one partner that the caller may see, or undefined for an operator. */
export function partnerScope(request: FastifyRequest): string | undefined {
  const caller = callerOf(request);
  return caller.kind === 'partner' ? caller.partnerId : undefined;
}

/** Gives the record when the caller may see it. A foreign record reads as a missing one (ADR-0054). */
export function visible<T extends { partnerId: string }>(request: FastifyRequest, record: T | undefined): T | undefined {
  const scope = partnerScope(request);
  return scope === undefined || record?.partnerId === scope ? record : undefined;
}
