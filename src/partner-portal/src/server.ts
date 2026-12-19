import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { loadPortalSettings, type PortalSettings } from './settings.js';
import { createPortalSvix } from './svix-api.js';

async function main(): Promise<void> {
  let settings: PortalSettings;
  let tracing: Tracing;
  try {
    settings = loadPortalSettings(process.env);
    // Tracing starts before the app, so the fetch instrumentation is in place for every call.
    tracing = startTracing('partner-portal', process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // The tokens go only to the Svix client and to the app. Nothing here prints them.
  const app = buildApp({
    svix: createPortalSvix(settings.svixServerUrl, settings.svixAuthToken),
    operatorToken: settings.operatorToken,
    allowHttp: settings.allowHttp,
  });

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
  console.error(`Partner portal failed to start: ${(error as Error).message}`);
  process.exit(1);
});
