import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { createConsumer } from './consumer.js';
import { registerEventTypes } from './registry.js';
import { createSender } from './sender.js';
import { createQueueApi } from './sqs-api.js';
import { loadDispatcherSettings, type DispatcherSettings } from './settings.js';
import { createSvixApis } from './svix-api.js';
import { announceTls, tlsSettings, type TlsSettings } from './tls.js';

/**
 * Names a start fault. A system fault gives its call and code, such as `listen EADDRINUSE`, because its
 * message holds the HOST value (ADR-0043). Any other fault gives its message.
 */
function describeStartFault(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'syscall' in error && 'code' in error) {
    return `${String(error.syscall)} ${String(error.code)}`;
  }
  return error instanceof Error ? error.message : String(error);
}

async function main(): Promise<void> {
  let settings: DispatcherSettings;
  let tls: TlsSettings | undefined;
  try {
    settings = loadDispatcherSettings(process.env);
    tls = tlsSettings(process.env, settings.host);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // Tracing starts before the first Svix call, so the undici instrumentation sees every call.
  let tracing: Tracing;
  try {
    tracing = startTracing('webhook-dispatcher', process.env);
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  // The handlers come before the first Svix call. A container runs this as process 1, which ignores a
  // signal that has no handler, and Svix can take a while to answer (REQ-2502).
  let stopWork = async (): Promise<void> => undefined;
  let shuttingDown = false;
  const shutdown = async (): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    await stopWork();
    // The consumer has stopped, so every process span has ended before the flush.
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

  // The token goes only to the Svix client. Nothing here prints it.
  const svix = createSvixApis(settings.svixServerUrl, settings.svixAuthToken);
  try {
    await registerEventTypes(svix.eventTypes);
  } catch (error) {
    if (shuttingDown) return;
    console.error(`Event type registration failed against ${new URL(settings.svixServerUrl).origin}: ${(error as Error).message}`);
    process.exit(1);
  }

  const app = buildApp({ logger: true, tls });
  const consumer = createConsumer({
    queue: createQueueApi({
      queueUrl: settings.queueUrl,
      region: settings.region,
      ...(settings.sqsEndpoint === undefined ? {} : { endpoint: settings.sqsEndpoint }),
    }),
    sender: createSender(svix.messages, settings.maxInFlight),
    logger: app.log,
    waitSeconds: settings.waitSeconds,
  });

  // Both stops start at once, so a slow last batch and a slow last request never add up (ADR-0041).
  stopWork = async () => {
    await Promise.all([consumer.stop(), app.close()]);
  };

  announceTls(app, tls);
  await app.listen({ port: settings.port, host: settings.host });
  consumer.start();
}

main().catch((error: unknown) => {
  console.error(`Dispatcher failed to start: ${describeStartFault(error)}`);
  process.exit(1);
});
