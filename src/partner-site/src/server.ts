import { buildApp } from './app.js';
import { loadSettings, type SiteSettings } from './settings.js';

async function main(): Promise<void> {
  let settings: SiteSettings;
  try {
    settings = loadSettings(process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  const app = buildApp({ settings });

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
  console.error(`Partner site failed to start: ${(error as Error).message}`);
  process.exit(1);
});
