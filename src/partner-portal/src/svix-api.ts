import { ApiException, MessageAttemptTriggerType, Svix, type ApplicationOut, type EndpointOut } from 'svix';
import type { EndpointRecord, PartnerApp, PortalSvix } from './svix-port.js';

// Svix's default request timeout is 15 s. A hung Svix would hold a portal request for that long.
const REQUEST_TIMEOUT_MS = 5000;
// The SDK retries twice by default, each try with its own timeout, so a hung Svix took 15 s.
// One try bounds a call at 5 s. A failed call returns 502 and the partner may retry (ADR-0038).
const NUM_RETRIES = 0;

interface Page<T> {
  data: T[];
  done: boolean;
  iterator: string | null;
}

/** Svix answers 400 `limit_reached` to a rotation over its limit. */
function isLimitReached(error: unknown): boolean {
  if (!(error instanceof ApiException) || error.code !== 400) return false;
  const body: unknown = error.body;
  return typeof body === 'object' && body !== null && 'code' in body && body.code === 'limit_reached';
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiException && error.code === 404;
}

/** Resolves to undefined on a Svix 404. Any other fault is rethrown. */
async function orUndefined<T>(call: () => Promise<T>): Promise<T | undefined> {
  try {
    return await call();
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

// Far above any real list. A Svix that never ends its pages fails the call instead of holding the request.
const MAX_PAGES = 1000;

// Svix pages with an iterator. Read every page, so no item is missed.
// A repeated iterator or more than MAX_PAGES pages rejects, and the app maps that to 502 UPSTREAM_ERROR.
async function readAll<T>(fetchPage: (iterator: string | null) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let iterator: string | null = null;
  for (let pages = 1; ; pages += 1) {
    const page = await fetchPage(iterator);
    items.push(...page.data);
    if (page.done || page.iterator === null) return items;
    if (seen.has(page.iterator)) throw new Error('Svix repeated a page iterator');
    if (pages >= MAX_PAGES) throw new Error(`Svix gave more than ${MAX_PAGES} pages`);
    seen.add(page.iterator);
    iterator = page.iterator;
  }
}

function toPartnerApp(app: ApplicationOut): PartnerApp {
  return {
    id: app.id,
    name: app.name,
    createdAt: app.createdAt,
    metadata: { ...app.metadata },
  };
}

// Svix reports null for "every event type". The port uses an empty list for that.
function toEndpointRecord(endpoint: EndpointOut): EndpointRecord {
  return {
    id: endpoint.id,
    url: endpoint.url,
    description: endpoint.description,
    eventTypes: [...(endpoint.eventTypes ?? [])],
    metadata: { ...endpoint.metadata },
    disabled: endpoint.disabled ?? false,
    createdAt: endpoint.createdAt,
  };
}

/** Builds the portal's Svix port. The token goes only to the Svix client. */
export function createPortalSvix(serverUrl: string, token: string): PortalSvix {
  const svix = new Svix(token, {
    serverUrl,
    requestTimeout: REQUEST_TIMEOUT_MS,
    numRetries: NUM_RETRIES,
    // A redirect could send the body to a host that no setting names, in clear text (ADR-0047).
    fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
  });
  return {
    async createApplication(name, metadata, uid) {
      return toPartnerApp(await svix.application.create({ name, metadata, uid }));
    },
    async getApplication(appId) {
      const app = await orUndefined(() => svix.application.get(appId));
      return app === undefined ? undefined : toPartnerApp(app);
    },
    async listApplications() {
      const apps = await readAll((iterator) => svix.application.list({ iterator }));
      return apps.map(toPartnerApp);
    },
    async setApplicationMetadata(appId, metadata) {
      await svix.application.patch(appId, { metadata });
    },
    async deleteApplication(appIdOrUid) {
      try {
        await svix.application.delete(appIdOrUid);
        return true;
      } catch (error) {
        if (isNotFound(error)) return false;
        throw error;
      }
    },
    async createEndpoint(appId, input, uid) {
      const endpoint = await svix.endpoint.create(appId, {
        url: input.url,
        description: input.description,
        eventTypes: input.eventTypes.length > 0 ? input.eventTypes : null,
        metadata: input.metadata,
        disabled: input.disabled,
        uid,
      });
      return toEndpointRecord(endpoint);
    },
    async listEndpoints(appId) {
      const endpoints = await readAll((iterator) => svix.endpoint.list(appId, { iterator }));
      return endpoints.map(toEndpointRecord);
    },
    async getEndpoint(appId, endpointId) {
      const endpoint = await orUndefined(() => svix.endpoint.get(appId, endpointId));
      return endpoint === undefined ? undefined : toEndpointRecord(endpoint);
    },
    async setEndpointMetadata(appId, endpointId, metadata) {
      await svix.endpoint.patch(appId, endpointId, { metadata });
    },
    async setEndpointHeaders(appId, endpointId, headers) {
      // Svix 1.105 ignores headers on create, so they are written here with a separate PUT.
      await svix.endpoint.setHeaders(appId, endpointId, { headers });
    },
    async setEndpointDisabled(appId, endpointId, disabled) {
      await svix.endpoint.patch(appId, endpointId, { disabled });
    },
    async deleteEndpoint(appId, endpointIdOrUid) {
      try {
        await svix.endpoint.delete(appId, endpointIdOrUid);
        return true;
      } catch (error) {
        if (isNotFound(error)) return false;
        throw error;
      }
    },
    async getEndpointSecret(appId, endpointId) {
      const secret = await orUndefined(() => svix.endpoint.getSecret(appId, endpointId));
      return secret?.key;
    },
    async updateEndpoint(appId, endpointId, { eventTypes, ...change }) {
      const types = eventTypes === undefined ? {} : { eventTypes: eventTypes.length > 0 ? eventTypes : null };
      const endpoint = await orUndefined(() => svix.endpoint.patch(appId, endpointId, { ...change, ...types }));
      return endpoint === undefined ? undefined : toEndpointRecord(endpoint);
    },
    async rotateEndpointSecret(appId, endpointId) {
      try {
        const secret = await orUndefined(() => svix.endpoint.rotateSecret(appId, endpointId));
        return secret === undefined ? undefined : { limited: false, key: secret.key };
      } catch (error) {
        if (isLimitReached(error)) return { limited: true };
        throw error;
      }
    },
    async getEndpointHeaderNames(appId, endpointId) {
      const stored = await orUndefined(() => svix.endpoint.getHeaders(appId, endpointId));
      return stored === undefined ? undefined : [...Object.keys(stored.headers), ...stored.sensitive];
    },
    async listAttempts(appId, endpointId, { limit, cursor, status }) {
      const page = await orUndefined(() =>
        svix.messageAttempt.listByEndpoint(appId, endpointId, {
          limit,
          withContent: true,
          ...(cursor === undefined ? {} : { iterator: cursor }),
          ...(status === undefined ? {} : { status }),
        }),
      );
      if (page === undefined) return undefined;
      const attempts = page.data.map((attempt) => ({
        id: attempt.id,
        messageId: attempt.msgId,
        status: attempt.status,
        statusCode: attempt.responseStatusCode,
        response: attempt.response,
        durationMs: attempt.responseDurationMs,
        manual: attempt.triggerType === MessageAttemptTriggerType.Manual,
        createdAt: attempt.timestamp,
      }));
      return { attempts, ...(page.done || page.iterator === null ? {} : { next: page.iterator }) };
    },
    async getMessage(appId, messageId) {
      const message = await orUndefined(() => svix.message.get(appId, messageId, { withContent: false }));
      if (message === undefined) return undefined;
      return { eventType: message.eventType, ...(message.eventId ? { eventId: message.eventId } : {}) };
    },
    async resendMessage(appId, messageId, endpointId) {
      return (await orUndefined(() => svix.messageAttempt.resend(appId, messageId, endpointId))) !== undefined;
    },
    async recoverFailed(appId, endpointId, since) {
      return (await orUndefined(() => svix.endpoint.recover(appId, endpointId, { since }))) !== undefined;
    },
    async sendExample(appId, endpointId, eventType) {
      return (await orUndefined(() => svix.endpoint.sendExample(appId, endpointId, { eventType })))?.id;
    },
  };
}
