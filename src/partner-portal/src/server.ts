import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import { buildApp } from './app.js';
import { DEFAULT_FAILURE_LIMIT, DEFAULT_REQUEST_LIMIT, limitSetting, trustedProxySetting } from './rate-limit.js';
import { loadPortalSettings, type PortalSettings } from './settings.js';
import { createPortalSvix } from './svix-api.js';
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
  let settings: PortalSettings;
  let tls: TlsSettings | undefined;
  let limits: { requests: number; failures: number; trustedProxies: string[] | undefined };
  let tracing: Tracing;
  try {
    settings = loadPortalSettings(process.env);
    tls = tlsSettings(process.env, settings.host);
    limits = {
      requests: limitSetting('RATE_LIMIT_PER_MINUTE', process.env['RATE_LIMIT_PER_MINUTE'], DEFAULT_REQUEST_LIMIT),
      failures: limitSetting('AUTH_FAILURES_PER_MINUTE', process.env['AUTH_FAILURES_PER_MINUTE'], DEFAULT_FAILURE_LIMIT),
      trustedProxies: trustedProxySetting('TRUSTED_PROXY_ADDRESSES', process.env['TRUSTED_PROXY_ADDRESSES']),
    };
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
    allowPrivateHosts: settings.allowPrivateHosts,
    limits,
    tls,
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

  announceTls(app, tls);
  await app.listen({ port: settings.port, host: settings.host });
}

main().catch((error: unknown) => {
  console.error(`Partner portal failed to start: ${describeStartFault(error)}`);
  process.exit(1);
});
