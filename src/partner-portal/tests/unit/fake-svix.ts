import { randomBytes } from 'node:crypto';
import { Writable } from 'node:stream';
import type { AttemptRecord, EndpointRecord, PartnerApp, PortalSvix } from '../../src/svix-port.js';

/** A log stream that drops every line, so tests that do not check logs print nothing. */
export function quietLogStream(): Writable {
  return new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
}

/** Text in every simulated Svix fault. Tests check it never reaches a reply or a log. */
export const SVIX_FAULT_SENTINEL = 'SVIX_FAULT_SENTINEL';

/** What the next create does. The portal gets no record back in any case. */
export interface CreateFault {
  /** `lost` drops the connection, `timeout` ends as the SDK time limit does, and a number is a Svix status. */
  ends: 'lost' | 'timeout' | number;
  /** `held` waits for `applyHeldCreates`, as a create that Svix applies after the portal gave up. */
  applies: 'now' | 'never' | 'held';
}

/** An in-memory PortalSvix with extra read helpers for assertions. */
export interface FakeSvix extends PortalSvix {
  createApplication(name: string, metadata: Record<string, string>, uid?: string): Promise<PartnerApp>;
  createEndpoint(appId: string, input: EndpointInput, uid?: string): Promise<EndpointRecord>;
  /** Makes the next endpoint or application create fail once in the given way. */
  failNextCreate(fault: CreateFault): void;
  /** Applies every held create. */
  applyHeldCreates(): void;
  /** Makes each delete fail with this Svix status, until it is undefined again. */
  failDeletes(status: number | undefined): void;
  /** Holds the reply of each create, whose record is already stored, until the returned function runs. */
  holdCreateReplies(): () => void;
  /** Holds each delete open until the returned function runs. */
  holdDeletes(): () => void;
  /** Number of delete calls so far, failed ones included. */
  deleteCount(): number;
  /** Every `uid` a create call sent, in order. */
  createUids(): (string | undefined)[];
  /** Headers last written to an endpoint, or undefined when the endpoint is not under the application. */
  headersOf(appId: string, endpointId: string): Record<string, string> | undefined;
  /** Metadata of an application, or undefined when the application does not exist. */
  applicationMetadataOf(appId: string): Record<string, string> | undefined;
  /** Metadata of an endpoint, or undefined when the endpoint is not under the application. */
  endpointMetadataOf(appId: string, endpointId: string): Record<string, string> | undefined;
  /** Ids of the endpoints under an application. */
  endpointIds(appId: string): string[];
  /** Number of endpoints under an application. */
  endpointCount(appId: string): number;
  /** Whether an endpoint is disabled, or undefined when the endpoint is not under the application. */
  isDisabled(appId: string, endpointId: string): boolean | undefined;
  /** Makes the next header write fail once. */
  failNextHeaderWrite(): void;
  /** Makes the next endpoint metadata write fail once. */
  failNextEndpointMetadataWrite(): void;
  /** Makes the next application metadata write fail once. */
  failNextApplicationMetadataWrite(): void;
  /** Makes the next endpoint delete fail once. */
  failNextDelete(): void;
  /** Makes the next enable (disabled set to false) fail once. */
  failNextEnable(): void;
  /** Stores a message with one attempt at the endpoint, and gives the message id. */
  addAttempt(appId: string, endpointId: string, attempt?: Partial<AttemptRecord> & { eventType?: string; eventId?: string }): string;
  /** Each send that a caller asked for, in order. */
  sends(): string[];
  /** Makes the next call of this operation fail once with this Svix status. */
  failNextDelivery(status: number, operation?: PlannedOperation): void;
  /** Holds each header write open until the returned function runs. */
  holdHeaderWrites(): () => void;
  /** Each header write and each endpoint update, in order. */
  changes(): string[];
  /** The most getMessage calls that were open at once. */
  peakMessageReads(): number;
  /** While down, every port call fails the way an unreachable Svix server does. */
  setOutage(isDown: boolean): void;
}

type PlannedOperation = 'listAttempts' | 'recoverFailed' | 'updateEndpoint' | 'rotateEndpointSecret';

/** Svix refuses the eleventh rotation in 24 hours. */
const MAX_ROTATIONS = 10;

type EndpointInput = Parameters<PortalSvix['createEndpoint']>[1];

interface StoredEndpoint {
  uid: string | undefined;
  record: EndpointRecord;
  headers: Record<string, string>;
  secret: string;
  rotations: number;
  attempts: AttemptRecord[];
}

interface StoredApplication {
  uid: string | undefined;
  app: PartnerApp;
  endpoints: Map<string, StoredEndpoint>;
  messages: Map<string, { eventType: string; eventId?: string }>;
}

function appView(app: PartnerApp): PartnerApp {
  return {
    id: app.id,
    name: app.name,
    createdAt: new Date(app.createdAt),
    metadata: { ...app.metadata },
  };
}

function endpointView(record: EndpointRecord): EndpointRecord {
  return {
    id: record.id,
    url: record.url,
    description: record.description,
    eventTypes: [...record.eventTypes],
    metadata: { ...record.metadata },
    disabled: record.disabled,
    createdAt: new Date(record.createdAt),
  };
}

/**
 * Builds an in-memory Svix. Endpoints sit under their application,
 * so a lookup under the wrong application finds nothing, as in Svix.
 */
export function createFakeSvix(): FakeSvix {
  const applications = new Map<string, StoredApplication>();
  let applicationSeq = 0;
  let endpointSeq = 0;
  let headerWriteFails = false;
  let headerGate: Promise<void> | undefined;
  let deleteFails = false;
  let endpointMetadataWriteFails = false;
  let applicationMetadataWriteFails = false;
  let enableFails = false;
  let down = false;
  let createFault: CreateFault | undefined;
  let heldCreates: (() => void)[] = [];
  let createGate: Promise<void> | undefined;
  let deleteStatus: number | undefined;
  let deleteGate: Promise<void> | undefined;
  let deletes = 0;
  const uids: (string | undefined)[] = [];
  const sent: string[] = [];
  const changed: string[] = [];
  let deliveryFault: { status: number; operation: string } | undefined;
  let ids = 0;
  let openReads = 0;
  let peakReads = 0;
  /** An id of the Svix form: a prefix and 27 letters or digits. */
  const svixId = (prefix: string) => `${prefix}_${String((ids += 1)).padStart(27, '0')}`;
  const failPlanned = (operation: string) => {
    if (deliveryFault?.operation !== operation) return;
    const { status } = deliveryFault;
    deliveryFault = undefined;
    throw svixError(status);
  };

  function svixError(status: number): Error {
    return Object.assign(new Error(`${SVIX_FAULT_SENTINEL}: status ${status}`), { code: status });
  }

  /** Runs a create, or the fault planned for it. A taken `uid` gets 409, as in Svix. */
  async function create<T>(uid: string | undefined, taken: (string | undefined)[], store: () => T): Promise<T> {
    uids.push(uid);
    const fault = createFault;
    createFault = undefined;
    if (uid !== undefined && taken.includes(uid)) throw svixError(409);
    if (fault === undefined) {
      const record = store();
      await createGate;
      return record;
    }
    if (fault.applies === 'now') store();
    if (fault.applies === 'held') heldCreates.push(store);
    await createGate;
    if (typeof fault.ends === 'number') throw svixError(fault.ends);
    // The SDK reports its time limit as a DOMException, whose legacy code is 23.
    if (fault.ends === 'timeout') throw new DOMException(`${SVIX_FAULT_SENTINEL}: timed out`, 'TimeoutError');
    throw new TypeError(`${SVIX_FAULT_SENTINEL}: fetch failed`);
  }

  /** Counts a delete, then applies the hold and the planned status. */
  async function beforeDelete(): Promise<void> {
    deletes += 1;
    await deleteGate;
    if (deleteStatus !== undefined) throw svixError(deleteStatus);
  }

  /** Svix takes the `uid` in place of the id. */
  function keyOf(map: Map<string, { uid: string | undefined }>, idOrUid: string): string {
    return [...map].find(([, stored]) => stored.uid === idOrUid)?.[0] ?? idOrUid;
  }

  function guard(): void {
    if (down) {
      throw new Error(`${SVIX_FAULT_SENTINEL}: connection refused`);
    }
  }

  function requireApplication(appId: string): StoredApplication {
    const stored = applications.get(appId);
    if (!stored) {
      throw new Error(`${SVIX_FAULT_SENTINEL}: no application ${appId}`);
    }
    return stored;
  }

  function findEndpoint(appId: string, endpointId: string): StoredEndpoint | undefined {
    return applications.get(appId)?.endpoints.get(endpointId);
  }

  function requireEndpoint(appId: string, endpointId: string): StoredEndpoint {
    const stored = findEndpoint(appId, endpointId);
    if (!stored) {
      throw new Error(`${SVIX_FAULT_SENTINEL}: no endpoint ${endpointId}`);
    }
    return stored;
  }

  return {
    async createApplication(name: string, metadata: Record<string, string>, uid?: string): Promise<PartnerApp> {
      guard();
      const taken = [...applications.values()].map((stored) => stored.uid);
      return create(uid, taken, () => {
        applicationSeq += 1;
        const app: PartnerApp = {
          id: `app_${applicationSeq}`,
          name,
          createdAt: new Date(),
          metadata: { ...metadata },
        };
        applications.set(app.id, { uid, app, endpoints: new Map(), messages: new Map() });
        return appView(app);
      });
    },

    async getApplication(appId: string): Promise<PartnerApp | undefined> {
      guard();
      const stored = applications.get(appId);
      return stored ? appView(stored.app) : undefined;
    },

    async listApplications(): Promise<PartnerApp[]> {
      guard();
      return [...applications.values()].map((stored) => appView(stored.app));
    },

    async setApplicationMetadata(appId: string, metadata: Record<string, string>): Promise<void> {
      guard();
      const stored = requireApplication(appId);
      if (applicationMetadataWriteFails) {
        applicationMetadataWriteFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: application metadata write refused`);
      }
      stored.app.metadata = { ...metadata };
    },

    async deleteApplication(appId: string): Promise<boolean> {
      guard();
      await beforeDelete();
      return applications.delete(keyOf(applications, appId));
    },

    async createEndpoint(appId: string, input: EndpointInput, uid?: string): Promise<EndpointRecord> {
      guard();
      const stored = requireApplication(appId);
      const taken = [...stored.endpoints.values()].map((endpoint) => endpoint.uid);
      return create(uid, taken, () => {
        endpointSeq += 1;
        // Svix ignores headers on create, so none are taken from the input here.
        const record: EndpointRecord = {
          id: `ep_${endpointSeq}`,
          url: input.url,
          description: input.description,
          eventTypes: [...input.eventTypes],
          metadata: { ...input.metadata },
          disabled: input.disabled,
          createdAt: new Date(),
        };
        stored.endpoints.set(record.id, {
          uid,
          record,
          headers: {},
          secret: `whsec_${randomBytes(24).toString('base64url')}`,
          rotations: 0,
          attempts: [],
        });
        return endpointView(record);
      });
    },

    async listEndpoints(appId: string): Promise<EndpointRecord[]> {
      guard();
      return [...requireApplication(appId).endpoints.values()].map((stored) => endpointView(stored.record));
    },

    async getEndpoint(appId: string, endpointId: string): Promise<EndpointRecord | undefined> {
      guard();
      const stored = findEndpoint(appId, endpointId);
      return stored ? endpointView(stored.record) : undefined;
    },

    async setEndpointMetadata(appId: string, endpointId: string, metadata: Record<string, string>): Promise<void> {
      guard();
      const stored = requireEndpoint(appId, endpointId);
      if (endpointMetadataWriteFails) {
        endpointMetadataWriteFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: endpoint metadata write refused`);
      }
      stored.record.metadata = { ...metadata };
    },

    async setEndpointHeaders(appId: string, endpointId: string, headers: Record<string, string>): Promise<void> {
      guard();
      const stored = requireEndpoint(appId, endpointId);
      if (headerWriteFails) {
        headerWriteFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: header write refused`);
      }
      await headerGate;
      stored.headers = { ...headers };
      changed.push(`headers ${JSON.stringify(headers)}`);
    },

    async setEndpointDisabled(appId: string, endpointId: string, disabled: boolean): Promise<void> {
      guard();
      const stored = requireEndpoint(appId, endpointId);
      if (!disabled && enableFails) {
        enableFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: enable refused`);
      }
      stored.record.disabled = disabled;
    },

    async deleteEndpoint(appId: string, endpointId: string): Promise<boolean> {
      guard();
      if (deleteFails) {
        deleteFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: delete refused`);
      }
      await beforeDelete();
      const endpoints = applications.get(appId)?.endpoints;
      return endpoints?.delete(keyOf(endpoints, endpointId)) ?? false;
    },

    async getEndpointSecret(appId: string, endpointId: string): Promise<string | undefined> {
      guard();
      return findEndpoint(appId, endpointId)?.secret;
    },

    async updateEndpoint(appId, endpointId, change) {
      guard();
      failPlanned('updateEndpoint');
      const stored = findEndpoint(appId, endpointId);
      if (stored === undefined) return undefined;
      changed.push(`update ${JSON.stringify(change)}`);
      Object.assign(stored.record, structuredClone(change));
      return endpointView(stored.record);
    },

    async rotateEndpointSecret(appId, endpointId) {
      guard();
      failPlanned('rotateEndpointSecret');
      const stored = findEndpoint(appId, endpointId);
      if (stored === undefined) return undefined;
      if (stored.rotations >= MAX_ROTATIONS) return { limited: true };
      stored.rotations += 1;
      stored.secret = `whsec_${randomBytes(24).toString('base64url')}`;
      return { limited: false, key: stored.secret };
    },

    async getEndpointHeaderNames(appId, endpointId) {
      guard();
      const stored = findEndpoint(appId, endpointId);
      return stored === undefined ? undefined : Object.keys(stored.headers);
    },

    async listAttempts(appId, endpointId, { limit, cursor, status }) {
      guard();
      failPlanned('listAttempts');
      const all = findEndpoint(appId, endpointId)?.attempts.filter((one) => status === undefined || one.status === status);
      if (all === undefined) return undefined;
      const start = cursor === undefined ? 0 : all.findIndex((one) => one.id === cursor) + 1;
      const attempts = all.slice(start, start + limit);
      const last = attempts.at(-1);
      return { attempts, ...(last !== undefined && start + limit < all.length ? { next: last.id } : {}) };
    },

    async getMessage(appId, messageId) {
      guard();
      openReads += 1;
      peakReads = Math.max(peakReads, openReads);
      await new Promise((resolve) => setImmediate(resolve));
      openReads -= 1;
      return applications.get(appId)?.messages.get(messageId);
    },

    async resendMessage(appId, messageId, endpointId) {
      guard();
      if (!applications.get(appId)?.messages.has(messageId) || !findEndpoint(appId, endpointId)) return false;
      sent.push(`resend ${appId} ${messageId} ${endpointId}`);
      return true;
    },

    async recoverFailed(appId, endpointId, since) {
      guard();
      failPlanned('recoverFailed');
      if (!findEndpoint(appId, endpointId)) return false;
      sent.push(`recover ${appId} ${endpointId} ${since.toISOString()}`);
      return true;
    },

    async sendExample(appId, endpointId, eventType) {
      guard();
      if (!findEndpoint(appId, endpointId)) return undefined;
      sent.push(`example ${appId} ${endpointId} ${eventType}`);
      return svixId('msg');
    },

    addAttempt(appId, endpointId, { eventType = 'product.created', eventId, ...attempt } = {}) {
      const messageId = attempt.messageId ?? svixId('msg');
      requireApplication(appId).messages.set(messageId, { eventType, ...(eventId === undefined ? {} : { eventId }) });
      const record = { id: svixId('atmpt'), status: 0, statusCode: 204, response: '', durationMs: 5, manual: false, createdAt: new Date() };
      requireEndpoint(appId, endpointId).attempts.unshift({ ...record, ...attempt, messageId });
      return messageId;
    },

    sends: () => [...sent],

    changes: () => [...changed],

    failNextDelivery(status, operation = 'listAttempts') {
      deliveryFault = { status, operation };
    },

    peakMessageReads: () => peakReads,

    headersOf(appId: string, endpointId: string): Record<string, string> | undefined {
      const stored = findEndpoint(appId, endpointId);
      return stored ? { ...stored.headers } : undefined;
    },

    applicationMetadataOf(appId: string): Record<string, string> | undefined {
      const stored = applications.get(appId);
      return stored ? { ...stored.app.metadata } : undefined;
    },

    endpointMetadataOf(appId: string, endpointId: string): Record<string, string> | undefined {
      const stored = findEndpoint(appId, endpointId);
      return stored ? { ...stored.record.metadata } : undefined;
    },

    endpointIds(appId: string): string[] {
      return [...(applications.get(appId)?.endpoints.keys() ?? [])];
    },

    endpointCount(appId: string): number {
      return applications.get(appId)?.endpoints.size ?? 0;
    },

    isDisabled(appId: string, endpointId: string): boolean | undefined {
      return findEndpoint(appId, endpointId)?.record.disabled;
    },

    failNextCreate(fault: CreateFault): void {
      createFault = fault;
    },

    applyHeldCreates(): void {
      for (const store of heldCreates) store();
      heldCreates = [];
    },

    failDeletes(status: number | undefined): void {
      deleteStatus = status;
    },

    holdCreateReplies(): () => void {
      let release: () => void = () => undefined;
      createGate = new Promise((resolve) => (release = resolve));
      return () => {
        createGate = undefined;
        release();
      };
    },

    holdHeaderWrites(): () => void {
      let release: () => void = () => undefined;
      headerGate = new Promise((resolve) => (release = resolve));
      return () => {
        headerGate = undefined;
        release();
      };
    },

    holdDeletes(): () => void {
      let release: () => void = () => undefined;
      deleteGate = new Promise((resolve) => (release = resolve));
      return () => {
        deleteGate = undefined;
        release();
      };
    },

    deleteCount(): number {
      return deletes;
    },

    createUids(): (string | undefined)[] {
      return [...uids];
    },

    failNextDelete(): void {
      deleteFails = true;
    },

    failNextEndpointMetadataWrite(): void {
      endpointMetadataWriteFails = true;
    },

    failNextApplicationMetadataWrite(): void {
      applicationMetadataWriteFails = true;
    },

    failNextEnable(): void {
      enableFails = true;
    },

    failNextHeaderWrite(): void {
      headerWriteFails = true;
    },

    setOutage(isDown: boolean): void {
      down = isDown;
    },
  };
}
