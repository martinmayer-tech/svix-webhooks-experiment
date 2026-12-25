import { randomBytes } from 'node:crypto';
import { Writable } from 'node:stream';
import type { EndpointRecord, PartnerApp, PortalSvix } from '../../src/svix-port.js';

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

/** An in-memory PortalSvix with extra read helpers for assertions. */
export interface FakeSvix extends PortalSvix {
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
  /** While down, every port call fails the way an unreachable Svix server does. */
  setOutage(isDown: boolean): void;
}

interface StoredEndpoint {
  record: EndpointRecord;
  headers: Record<string, string>;
  secret: string;
  disabled: boolean;
}

interface StoredApplication {
  app: PartnerApp;
  endpoints: Map<string, StoredEndpoint>;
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
  let deleteFails = false;
  let endpointMetadataWriteFails = false;
  let applicationMetadataWriteFails = false;
  let enableFails = false;
  let down = false;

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
    async createApplication(name: string, metadata: Record<string, string>): Promise<PartnerApp> {
      guard();
      applicationSeq += 1;
      const app: PartnerApp = {
        id: `app_${applicationSeq}`,
        name,
        createdAt: new Date(),
        metadata: { ...metadata },
      };
      applications.set(app.id, { app, endpoints: new Map() });
      return appView(app);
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
      return applications.delete(appId);
    },

    async createEndpoint(
      appId: string,
      input: {
        url: string;
        description: string;
        eventTypes: string[];
        metadata: Record<string, string>;
        disabled: boolean;
      },
    ): Promise<EndpointRecord> {
      guard();
      const stored = requireApplication(appId);
      endpointSeq += 1;
      // Svix ignores headers on create, so none are taken from the input here.
      const record: EndpointRecord = {
        id: `ep_${endpointSeq}`,
        url: input.url,
        description: input.description,
        eventTypes: [...input.eventTypes],
        metadata: { ...input.metadata },
        createdAt: new Date(),
      };
      stored.endpoints.set(record.id, {
        record,
        headers: {},
        disabled: input.disabled,
        secret: `whsec_${randomBytes(24).toString('base64url')}`,
      });
      return endpointView(record);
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
      stored.headers = { ...headers };
    },

    async setEndpointDisabled(appId: string, endpointId: string, disabled: boolean): Promise<void> {
      guard();
      const stored = requireEndpoint(appId, endpointId);
      if (!disabled && enableFails) {
        enableFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: enable refused`);
      }
      stored.disabled = disabled;
    },

    async deleteEndpoint(appId: string, endpointId: string): Promise<boolean> {
      guard();
      if (deleteFails) {
        deleteFails = false;
        throw new Error(`${SVIX_FAULT_SENTINEL}: delete refused`);
      }
      return applications.get(appId)?.endpoints.delete(endpointId) ?? false;
    },

    async getEndpointSecret(appId: string, endpointId: string): Promise<string | undefined> {
      guard();
      return findEndpoint(appId, endpointId)?.secret;
    },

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
      return findEndpoint(appId, endpointId)?.disabled;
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
