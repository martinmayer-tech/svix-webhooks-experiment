/** Runs one piece of work at a time for each key. A failed one lets the next one start. */
export type KeyedLock = <T>(key: string, work: () => Promise<T>) => Promise<T>;

/**
 * Builds a lock that this process holds. A change of an endpoint reads Svix and then writes to it, so
 * two at once could join the URL of one with the secret of the other (ADR-0057).
 */
export function createKeyedLock(): KeyedLock {
  const last = new Map<string, Promise<unknown>>();
  return async (key, work) => {
    const before = last.get(key) ?? Promise.resolve();
    const running = before.then(work, work);
    last.set(key, running);
    try {
      return await running;
    } finally {
      if (last.get(key) === running) last.delete(key);
    }
  };
}
