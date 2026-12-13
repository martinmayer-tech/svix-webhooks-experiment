import { buildApp } from './app.js';
import { loadSettings, type BffSettings } from './settings.js';

async function main(): Promise<void> {
  let settings: BffSettings;
  try {
    settings = loadSettings(process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // The read token goes only to the receiver call. Nothing here prints it.
  const app = buildApp({ settings, fetch: (input, init) => fetch(input, init) });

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
  console.error(`Partner BFF failed to start: ${(error as Error).message}`);
  process.exit(1);
});
