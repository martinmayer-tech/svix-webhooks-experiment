// A set-up file for each unit test. No test reaches a real DNS server: each name has one public address.
import { vi } from 'vitest';

vi.mock('node:dns/promises', () => ({
  Resolver: class {
    resolve4 = async (): Promise<string[]> => ['93.184.215.14'];
    resolve6 = async (): Promise<string[]> => [];
    setServers = (): void => undefined;
    cancel = (): void => undefined;
  },
}));
