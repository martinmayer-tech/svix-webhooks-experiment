import type { RepairApi } from '../../src/repair.js';

/** A Svix whose applications have no endpoint, so a 409 needs no more work. */
export const NO_ENDPOINTS: RepairApi = {
  listEndpoints: async () => [],
  listTries: async () => new Map(),
  messageTime: async () => new Date(0),
  resend: async () => undefined,
};
