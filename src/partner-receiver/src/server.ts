import { buildApp } from './app.js';
import { loadSettings, type ReceiverSettings } from './settings.js';

async function main(): Promise<void> {
  let settings: ReceiverSettings;
  try {
    settings = loadSettings(process.env);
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
