import { createEventBridgeClient, type EventBridgeClientSettings, type PutEventsClient } from './client.js';
import { createOutbox, type EventLog } from './outbox.js';
import { openOutboxFile } from './outbox-file.js';
import { createNoopSink, type EventSink } from './sink.js';
import { refuseClearText } from '../tls.js';

export type PublisherSettings =
  | { publisher: 'none' }
  | { publisher: 'eventbridge'; busName: string; region: string; outboxFile: string; outboxGuardFolder?: string; endpoint?: string };

type Env = Record<string, string | undefined>;

function required(env: Env, name: string): string {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set. EVENTS_PUBLISHER=eventbridge needs it.`);
  }
  return value;
}

/**
 * Reads the publisher settings. With `EVENTS_PUBLISHER` unset or empty the publisher is `none`,
 * and no other variable is read. A bad value throws an error that names the variable
 * and never echoes its value.
 */
export function loadPublisherSettings(env: Env): PublisherSettings {
  const publisher = env['EVENTS_PUBLISHER'];
  if (publisher === undefined || publisher === '' || publisher === 'none') {
    return { publisher: 'none' };
  }
  if (publisher !== 'eventbridge') {
    throw new Error('EVENTS_PUBLISHER must be none or eventbridge.');
  }
  const busName = required(env, 'EVENT_BUS_NAME');
  // AWS refuses every event for another name, and the drainer would then drop each one as invalid.
  if (!/^[/.\-_A-Za-z0-9:]{1,1600}$/.test(busName)) {
    throw new Error('EVENT_BUS_NAME must be the name or the ARN of an event bus.');
  }
  const region = required(env, 'AWS_REGION');
  const outboxFile = required(env, 'EVENT_OUTBOX_FILE');
  const guardFolder = env['EVENT_OUTBOX_GUARD_FOLDER'];
  const outbox = { outboxFile, ...(guardFolder === undefined || guardFolder === '' ? {} : { outboxGuardFolder: guardFolder }) };
  const endpoint = env['EVENTBRIDGE_ENDPOINT'];
  if (endpoint === undefined || endpoint === '') {
    return { publisher, busName, region, ...outbox };
  }
  let protocol: string | undefined;
  try {
    protocol = new URL(endpoint).protocol;
  } catch {
    protocol = undefined;
  }
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error('EVENTBRIDGE_ENDPOINT must be an http or https URL.');
  }
  refuseClearText('EVENTBRIDGE_ENDPOINT', new URL(endpoint));
  return { publisher, busName, region, ...outbox, endpoint };
}

/** Builds the event sink the publisher selects. `none` builds no AWS client and opens no file. */
export async function createEventSink(
  settings: PublisherSettings,
  log: EventLog,
  clientFactory: (settings: EventBridgeClientSettings) => PutEventsClient = createEventBridgeClient,
): Promise<EventSink> {
  if (settings.publisher === 'none') {
    return createNoopSink();
  }
  const client = clientFactory(settings);
  const file = await openOutboxFile(settings.outboxFile, log, { guardFolder: settings.outboxGuardFolder });
  return createOutbox({ client, busName: settings.busName, log, file });
}
