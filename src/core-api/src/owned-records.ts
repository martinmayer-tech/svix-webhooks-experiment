/** A record that belongs to one partner (ADR-0053). */
interface Owned {
  id: string;
  partnerId: string;
}

/** Records by id and by partner. A read for one partner takes no longer when another partner holds many records. */
export interface OwnedRecords<T extends Owned> {
  get(id: string): T | undefined;
  set(record: T): void;
  delete(id: string): boolean;
  /** The records of one partner, or every record with no partner given. */
  of(partnerId?: string): T[];
  count(partnerId: string): number;
}

export function createOwnedRecords<T extends Owned>(): OwnedRecords<T> {
  const byId = new Map<string, T>();
  const byPartner = new Map<string, Map<string, T>>();
  return {
    get: (id) => byId.get(id),
    set(record) {
      byId.set(record.id, record);
      const own = byPartner.get(record.partnerId) ?? new Map<string, T>();
      byPartner.set(record.partnerId, own.set(record.id, record));
    },
    delete(id) {
      const record = byId.get(id);
      if (!record) return false;
      const own = byPartner.get(record.partnerId);
      own?.delete(id);
      if (own?.size === 0) byPartner.delete(record.partnerId);
      return byId.delete(id);
    },
    of: (partnerId) => [...(partnerId === undefined ? byId : (byPartner.get(partnerId) ?? new Map<string, T>())).values()],
    count: (partnerId) => byPartner.get(partnerId)?.size ?? 0,
  };
}
