import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { loadSettings, type BffSettings } from './settings.js';

async function main(): Promise<void> {
  let settings: BffSettings;
  let tracing: Tracing;
  try {
    settings = loadSettings(process.env);
    // Tracing starts before the app, so the fetch instrumentation is in place for every call.
    tracing = startTracing('partner-bff', process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // The read token goes only to the receiver call. Nothing here prints it.
  const app = buildApp({ settings });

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
  console.error(`Partner BFF failed to start: ${(error as Error).message}`);
  process.exit(1);
});
