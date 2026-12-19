import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';

/** One entry of a `PutEvents` call. */
export interface PutEventsEntry {
  Source: string;
  DetailType: string;
  Detail: string;
  EventBusName: string;
  /** The X-Ray header of the event's publish span. Absent when tracing is off (ADR-0027). */
  TraceHeader?: string;
}

/** The answer to a `PutEvents` call. `Entries` keeps the order of the request. */
export interface PutEventsResult {
  FailedEntryCount?: number;
  Entries?: Array<{ EventId?: string; ErrorCode?: string; ErrorMessage?: string }>;
}

/** The one EventBridge call the drainer makes. Tests pass a fake. */
export interface PutEventsClient {
  putEvents(entries: PutEventsEntry[], options?: { abortSignal?: AbortSignal }): Promise<PutEventsResult>;
}

export interface EventBridgeClientSettings {
  region: string;
  endpoint?: string;
}

/**
 * Wraps the AWS SDK EventBridge client. The SDK reads credentials from its default chain.
 * `endpoint` points the client at a local fake bus in the system tests.
 */
export function createEventBridgeClient(settings: EventBridgeClientSettings): PutEventsClient {
  const client = new EventBridgeClient({
    region: settings.region,
    // ADR-0010 gives retries to the drainer, so the SDK makes one attempt per call.
    maxAttempts: 1,
    ...(settings.endpoint ? { endpoint: settings.endpoint } : {}),
  });
  return {
    async putEvents(entries, options) {
      const output = await client.send(
        new PutEventsCommand({ Entries: entries }),
        options?.abortSignal ? { abortSignal: options.abortSignal } : {},
      );
      return { FailedEntryCount: output.FailedEntryCount, Entries: output.Entries };
    },
  };
}
