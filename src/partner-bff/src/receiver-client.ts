import { invalidRequest, UpstreamError } from './errors.js';
import { type EventList, parseEventList, parseStoredEvent, type StoredEvent } from './webhook-view.js';

/** A fetch-compatible call. Every receiver call goes through it, and it honours init.signal. */
export type FetchLike = (
  input: string | URL | Request,
  init?: { headers?: Record<string, string>; signal?: AbortSignal; redirect?: 'error' },
) => Promise<Response>;

export interface ReceiverClient {
  /**
   * One receiver list call. With `refusedIsInvalid`, a 400 is a VALIDATION_ERROR, in case the BFF
   * query rules drift from the receiver's (ADR-0031). Without it, as for a fixed query, a 400 is an
   * upstream error (ADR-0037). A 404 or any other reply outside the contract is an upstream error.
   */
  listEvents(operation: string, query: URLSearchParams, refusedIsInvalid: boolean): Promise<EventList>;
  /** One receiver read call. Returns undefined when the receiver replies 404. */
  readEvent(operation: string, id: string): Promise<StoredEvent | undefined>;
}

export const RECEIVER_TIMEOUT_MS = 2000;

async function discardBody(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}

/** Rejects once the signal aborts. */
function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

/**
 * Reads the JSON body within the same cap as the call. The cap holds even when a fetch
 * does not tie the body stream to the signal.
 */
async function readJsonWithin(response: Response, signal: AbortSignal): Promise<unknown> {
  const body = response.json() as Promise<unknown>;
  // The read may settle after the cap. Its late result has no reader.
  body.catch(() => undefined);
  return Promise.race([body, aborted(signal)]);
}

/** A client for the receiver read API. Each call sends the read token, and the whole reply is capped at 2 s. */
export function createReceiverClient(receiverUrl: string, readToken: string, fetchImpl: FetchLike): ReceiverClient {
  function urlFor(path: string, query?: URLSearchParams): string {
    const url = new URL(receiverUrl);
    url.pathname = `${url.pathname.replace(/\/$/, '')}${path}`;
    url.search = query?.toString() ?? '';
    return url.href;
  }

  /**
   * One GET with the read token. Returns undefined on 404. A network fault, a timeout, or a bad reply throws.
   * With `refusedIsInvalid`, a receiver 400 throws VALIDATION_ERROR rather than an upstream error.
   */
  async function getJson(
    operation: string,
    path: string,
    query?: URLSearchParams,
    refusedIsInvalid = false,
  ): Promise<unknown> {
    const signal = AbortSignal.timeout(RECEIVER_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetchImpl(urlFor(path, query), {
        headers: { authorization: `Bearer ${readToken}` },
        signal,
        // The read token goes to one place only, so a redirect counts as a fault (ADR-0047).
        redirect: 'error',
      });
    } catch {
      throw new UpstreamError(operation, 'no reply in time');
    }

    if (response.status !== 200) {
      await discardBody(response);
      if (response.status === 404) return undefined;
      if (response.status === 400 && refusedIsInvalid) throw invalidRequest();
      throw new UpstreamError(operation, `status ${response.status}`);
    }
    try {
      return await readJsonWithin(response, signal);
    } catch {
      throw new UpstreamError(operation, signal.aborted ? 'no reply in time' : 'unreadable reply');
    }
  }

  return {
    async listEvents(operation, query, refusedIsInvalid) {
      const body = await getJson(operation, '/v1/events', query, refusedIsInvalid);
      if (body === undefined) throw new UpstreamError(operation, 'status 404');
      return parseEventList(operation, body);
    },
    async readEvent(operation, id) {
      const body = await getJson(operation, `/v1/events/${id}`);
      return body === undefined ? undefined : parseStoredEvent(operation, body);
    },
  };
}
