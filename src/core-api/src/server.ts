import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { loadPublisherSettings, type PublisherSettings } from './events/settings.js';
import { parsePartnerKeys, type PartnerKey } from './keys.js';
import { DEFAULT_FAILURE_LIMIT, DEFAULT_REQUEST_LIMIT, limitSetting, trustedProxySetting } from './rate-limit.js';
import { DEFAULT_PARTNER_RECORD_LIMIT } from './routes/common.js';
import { loadServerSettings, type ServerSettings } from './settings.js';
import { announceTls, tlsSettings, type TlsSettings } from './tls.js';

const apiKeys = (process.env['CORE_API_KEYS'] ?? '')
  .split(',')
  .map((key) => key.trim())
  .filter((key) => key !== '');

if (apiKeys.length === 0) {
  console.error('CORE_API_KEYS is not set. Set it to one or more comma-separated API keys.');
  process.exit(1);
}

// The key check stays first, so a start with no key names CORE_API_KEYS whatever PORT holds.
let partnerKeys: PartnerKey[];
let server: ServerSettings;
let tls: TlsSettings | undefined;
let publisher: PublisherSettings;
let partnerRecordLimit: number;
let limits: { requests: number; failures: number; trustedProxies: string[] | undefined };
try {
  partnerKeys = parsePartnerKeys(process.env['CORE_API_PARTNER_KEYS']);
  server = loadServerSettings(process.env);
  tls = tlsSettings(process.env, server.host);
  publisher = loadPublisherSettings(process.env);
  partnerRecordLimit = limitSetting(
    'PARTNER_RECORD_LIMIT',
    process.env['PARTNER_RECORD_LIMIT'],
    DEFAULT_PARTNER_RECORD_LIMIT,
  );
  limits = {
    requests: limitSetting('RATE_LIMIT_PER_MINUTE', process.env['RATE_LIMIT_PER_MINUTE'], DEFAULT_REQUEST_LIMIT),
    failures: limitSetting('AUTH_FAILURES_PER_MINUTE', process.env['AUTH_FAILURES_PER_MINUTE'], DEFAULT_FAILURE_LIMIT),
    trustedProxies: trustedProxySetting('TRUSTED_PROXY_ADDRESSES', process.env['TRUSTED_PROXY_ADDRESSES']),
  };
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

// Tracing starts before the app, so the first request already has a tracer. A bad OTEL_ value stops the start.
let tracing: Tracing;
try {
  tracing = startTracing('core-api', process.env);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

/**
 * Names a start fault. A system fault gives its call and code, such as `listen EADDRINUSE`, because its
 * message holds the HOST value (0000050 S-003). Any other fault gives its message.
 */
function describeStartFault(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'syscall' in error && 'code' in error) {
    return `${String(error.syscall)} ${String(error.code)}`;
  }
  return error instanceof Error ? error.message : String(error);
}

// A build or listen fault, such as a port in use, prints one line with no stack trace.
async function failStart(error: unknown): Promise<never> {
  console.error(`core-api failed to start: ${describeStartFault(error)}`);
  await tracing.shutdown().catch(() => undefined);
  process.exit(1);
}

const app = await buildApp({ apiKeys, partnerKeys, logger: true, publisher, limits, partnerRecordLimit, tls }).catch(failStart);

// The start line names the publisher, and for eventbridge the bus and region. It never holds a credential.
app.log.info(
  publisher.publisher === 'eventbridge'
    ? { publisher: publisher.publisher, busName: publisher.busName, region: publisher.region }
    : { publisher: publisher.publisher },
  'event publisher ready',
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    // The outbox drains in app.close(), so its publish spans end before the flush.
    void app
      .close()
      .then(() => tracing.shutdown())
      .then(() => process.exit(0));
  });
}

announceTls(app, tls);
await app.listen({ port: server.port, host: server.host }).catch(failStart);
