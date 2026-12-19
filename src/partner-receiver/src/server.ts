import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { loadSettings, type ReceiverSettings } from './settings.js';

async function main(): Promise<void> {
  let settings: ReceiverSettings;
  let tracing: Tracing;
  try {
    settings = loadSettings(process.env);
    // Tracing starts before the app, so the fetch instrumentation is in place for every call.
    tracing = startTracing('partner-receiver', process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // The secrets go only to the verifier and the auth checks. Nothing here prints them.
  const app = buildApp({ settings, logger: process.stdout });

  let shuttingDown = false;
  const shutdown = async (): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    await app.close();
    // Flushes the open span batch. It resolves within 2 s, even with the collector down.
    await tracing.shutdown();
    process.exit(0);
  };
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      shutdown().catch((error: unknown) => {
        console.error(`Shutdown failed: ${(error as Error).message}`);
        process.exit(1);
      });
    });
  }

  await app.listen({ port: settings.port, host: settings.host });
}

main().catch((error: unknown) => {
  console.error(`Partner receiver failed to start: ${(error as Error).message}`);
  process.exit(1);
});
