import { buildApp } from './app.js';
import { loadPublisherSettings, type PublisherSettings } from './events/settings.js';

const apiKeys = (process.env['CORE_API_KEYS'] ?? '')
  .split(',')
  .map((key) => key.trim())
  .filter((key) => key !== '');

if (apiKeys.length === 0) {
  console.error('CORE_API_KEYS is not set. Set it to one or more comma-separated API keys.');
  process.exit(1);
}

let publisher: PublisherSettings;
try {
  publisher = loadPublisherSettings(process.env);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const port = Number(process.env['PORT'] ?? 3000);
const host = process.env['HOST'] ?? '127.0.0.1';

const app = await buildApp({ apiKeys, logger: true, publisher });

// The start line names the publisher, and for eventbridge the bus and region. It never holds a credential.
app.log.info(
  publisher.publisher === 'eventbridge'
    ? { publisher: publisher.publisher, busName: publisher.busName, region: publisher.region }
    : { publisher: publisher.publisher },
  'event publisher ready',
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ port, host });
