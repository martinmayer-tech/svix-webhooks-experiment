import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { SinkSpan } from './trace-sink.js';

const run = promisify(execFile);

/** The REQ-805 ports, apart from every other workspace's system tests. */
export const PORTS = {
  coreApi: 3700,
  dispatcher: 3701,
  portal: 3702,
  receiver: 3703,
  bff: 3704,
  site: 3705,
  fakeAws: 4030,
  collector: 4318,
  sink: 4319,
} as const;

export const localUrl = (port: number) => `http://127.0.0.1:${port}`;

export const SERVICE_NAMES = [
  'core-api',
  'webhook-dispatcher',
  'partner-portal',
  'partner-receiver',
  'partner-bff',
  'partner-site',
] as const;

const COLLECTOR_IMAGE = 'amazon/aws-otel-collector:v0.51.0@sha256:955e240b27d7fd3c7995fd937db4b963975948eb553f656d8c37a564e5b5e07d';
const COLLECTOR_CONTAINER = 'ravintio-req805-collector';
const COLLECTOR_CONFIG = fileURLToPath(new URL('../../collector/test.yaml', import.meta.url));

export const srcDir = (component: string) => fileURLToPath(new URL(`../../../${component}`, import.meta.url));

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through playwright.config.ts.`);
  return value;
}

/** Polls until the check returns true, or fails after the timeout. */
export async function waitFor(check: () => Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`${label}: not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? Number.NaN;
}

// These are not credentials. The AWS SDK needs a key pair to sign, and the fake ignores the signature.
const DUMMY_AWS = { AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_REGION: 'eu-west-2' };

/** True for a runner variable that no child may inherit: any AWS_ or OTEL_ value, and the run's own secrets. */
function isWithheld(name: string): boolean {
  return name.startsWith('AWS_') || name.startsWith('OTEL_') || name.startsWith('TRACE_') || name === 'SVIX_JWT_SECRET';
}

/**
 * Builds a child environment from the runner's, without any withheld key. The filter reads key names
 * only, so no AWS_ value is ever read. The dummy AWS pair and tracing settings then go on top.
 */
function childEnv(extra: Record<string, string>): Record<string, string> {
  const base: Record<string, string> = {};
  for (const name of Object.keys(process.env).filter((key) => !isWithheld(key))) {
    const value = process.env[name];
    if (value !== undefined) base[name] = value;
  }
  return {
    ...base,
    ...DUMMY_AWS,
    OTEL_EXPORTER_OTLP_ENDPOINT: required('TRACE_COLLECTOR_URL'),
    OTEL_BSP_SCHEDULE_DELAY: '200',
    HOST: '127.0.0.1',
    ...extra,
  };
}

/** A process the spec starts. It keeps the output in memory, so a failed start can show it. */
export class ChildService {
  private readonly chunks: string[] = [];
  private readonly child: ChildProcess;
  private exited = false;

  constructor(
    readonly name: string,
    cwd: string,
    script: string,
    env: Record<string, string>,
  ) {
    // `node --import tsx` runs the script in this one process, so a signal reaches the server itself.
    this.child = spawn(process.execPath, ['--import', 'tsx', script], {
      cwd,
      env: childEnv(env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.child.stdout?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.stderr?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.on('exit', () => {
      this.exited = true;
    });
  }

  output(): string {
    return this.chunks.join('');
  }

  /** Waits until `healthUrl` answers 200, or fails with the process output. */
  async ready(healthUrl: string): Promise<void> {
    await waitFor(
      async () => {
        if (this.exited) throw new Error(`${this.name} exited before it was healthy:\n${this.output()}`);
        try {
          return (await fetch(healthUrl)).status === 200;
        } catch {
          return false;
        }
      },
      30_000,
      `${this.name} is healthy`,
    );
  }

  /** Stops this process by its own pid: SIGTERM, then SIGKILL after 5 s. */
  async stop(): Promise<void> {
    if (this.exited) return;
    const gone = new Promise<void>((resolve) => this.child.once('exit', () => resolve()));
    this.child.kill('SIGTERM');
    const timer = setTimeout(() => this.child.kill('SIGKILL'), 5_000);
    await gone;
    clearTimeout(timer);
  }
}

/** True when anything answers HTTP at the collector's OTLP receiver. */
async function collectorAnswers(collectorUrl: string): Promise<boolean> {
  try {
    await fetch(`${collectorUrl}/v1/traces`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    return true;
  } catch {
    return false;
  }
}

export interface Collector {
  /** True when the spec started the container, so the spec stops it. */
  readonly isOwn: boolean;
  stop(): Promise<void>;
}

async function removeOwnContainer(): Promise<void> {
  // The container name is the spec's own, so this removes nothing that another run started.
  await run('docker', ['rm', '--force', COLLECTOR_CONTAINER]).catch(() => undefined);
}

/**
 * Reuses the collector at TRACE_COLLECTOR_URL when one answers, as in CI. Otherwise starts the
 * ADOT container on the host network with collector/test.yaml, sending to the sink.
 */
export async function startCollector(sinkUrl: string): Promise<Collector> {
  const collectorUrl = required('TRACE_COLLECTOR_URL');
  if (await collectorAnswers(collectorUrl)) return { isOwn: false, stop: async () => undefined };
  if (collectorUrl.replace(/\/+$/, '') !== localUrl(PORTS.collector)) {
    throw new Error(`No collector answers at TRACE_COLLECTOR_URL, and collector/test.yaml listens on ${localUrl(PORTS.collector)} only.`);
  }
  // Docker makes a folder at a missing mount path, so a missing config stops the run first.
  if (!existsSync(COLLECTOR_CONFIG)) throw new Error(`The collector config ${COLLECTOR_CONFIG} is missing.`);
  await removeOwnContainer();
  await run('docker', [
    'run',
    '--detach',
    '--name',
    COLLECTOR_CONTAINER,
    '--network',
    'host',
    '--env',
    `TRACE_SINK_URL=${sinkUrl}`,
    '--volume',
    `${COLLECTOR_CONFIG}:/etc/otel/test.yaml:ro`,
    COLLECTOR_IMAGE,
    '--config',
    '/etc/otel/test.yaml',
  ]);
  const collector = { isOwn: true, stop: removeOwnContainer };
  try {
    await waitFor(() => collectorAnswers(collectorUrl), 60_000, 'the collector receiver answers');
  } catch (error) {
    const logs = await run('docker', ['logs', COLLECTOR_CONTAINER]).catch(() => ({ stdout: '', stderr: '' }));
    await collector.stop();
    throw new Error(`${(error as Error).message}\n${logs.stdout}${logs.stderr}`, { cause: error });
  }
  return collector;
}

/** Lists the spans the sink holds. */
export async function sinkSpans(sinkUrl: string): Promise<SinkSpan[]> {
  const response = await fetch(`${sinkUrl}/_spans`);
  return ((await response.json()) as { spans: SinkSpan[] }).spans;
}

/** A fresh W3C `traceparent` whose trace id starts with the epoch seconds, as X-Ray ids do. */
export function freshTraceparent(): { traceId: string; traceparent: string } {
  const epoch = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const traceId = `${epoch}${randomBytes(12).toString('hex')}`;
  return { traceId, traceparent: `00-${traceId}-${randomBytes(8).toString('hex')}-01` };
}

/** One JSON call with the reply status and parsed body. */
export async function callJson<T>(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const response = await fetch(url, {
    method: init.method ?? 'GET',
    headers: { ...(init.body === undefined ? {} : { 'content-type': 'application/json' }), ...init.headers },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
}
