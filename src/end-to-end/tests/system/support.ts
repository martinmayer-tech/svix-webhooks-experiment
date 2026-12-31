import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, request as httpRequest, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { createFakeAws } from '../../../webhook-dispatcher/tests/system/fake-aws.js';

/** The end-to-end ports, apart from every other workspace's system tests (ADR-0029). */
export const PORTS = {
  coreApi: 3800,
  dispatcher: 3801,
  portal: 3802,
  site: 3830,
  fakeAws: 4040,
} as const;

const QUEUE_NAME = 'svix-webhooks-experiment-end-to-end';

export type AuthType = 'none' | 'bearer' | 'apiKey' | 'basic';

/** One partner path: its auth type, its receiver port, and the BFF port that reads it. */
export interface PartnerPath {
  authType: AuthType;
  receiverPort: number;
  bffPort: number;
}

/** Receiver 381n takes one auth type, and BFF 382n reads receiver 381n. */
export const PATHS: readonly PartnerPath[] = [
  { authType: 'none', receiverPort: 3810, bffPort: 3820 },
  { authType: 'bearer', receiverPort: 3811, bffPort: 3821 },
  { authType: 'apiKey', receiverPort: 3812, bffPort: 3822 },
  { authType: 'basic', receiverPort: 3813, bffPort: 3823 },
];

/** The header that carries the API key, on the portal endpoint and the receiver alike. */
export const API_KEY_HEADER = 'X-Partner-Key';
export const BASIC_USERNAME = 'acme';

export const localUrl = (port: number) => `http://127.0.0.1:${port}`;

export const srcDir = (component: string) => fileURLToPath(new URL(`../../../${component}`, import.meta.url));

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through playwright.config.ts.`);
  return value;
}

/** Polls until the check returns true, or fails after the timeout. */
export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs: number,
  label: string,
  stepMs = 50,
): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`${label}: not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, stepMs));
  }
}

export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? Number.NaN;
}

// These are not credentials. The AWS SDK needs a key pair to sign, and the fake ignores the signature.
export const DUMMY_AWS = { AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_REGION: 'eu-west-2' } as const;

/**
 * The only runner keys a child or the browser may inherit. An allowlist keeps out every token,
 * AWS_ value, OTEL_ value, loader option, and run secret, including ones no one has named yet.
 */
const INHERITED_KEYS = new Set(['PATH', 'HOME', 'TMPDIR', 'LANG', 'TZ']);

/** Copies the allowlisted keys of a runner environment. It reads key names first, so no other value is read. */
export function inheritedEnv(runner: NodeJS.ProcessEnv): Record<string, string> {
  const base: Record<string, string> = {};
  for (const name of Object.keys(runner).filter((key) => INHERITED_KEYS.has(key))) {
    const value = runner[name];
    if (value !== undefined) base[name] = value;
  }
  return base;
}

/**
 * Builds a child environment from the allowlisted runner keys. The dummy AWS pair and the extra values
 * go on top. No OTEL_ value goes in, so tracing stays off in every child.
 */
export function childEnv(runner: NodeJS.ProcessEnv, extra: Record<string, string>): Record<string, string> {
  return { ...inheritedEnv(runner), ...DUMMY_AWS, HOST: '127.0.0.1', ...extra };
}

/** Runs a service from its image, and where to mount a folder that it writes to. */
export interface ImageRun {
  image: string;
  volume?: string;
}

/**
 * The Docker command for one service. It names each setting and not its value, so no secret shows in
 * the process list. The host network lets the container reach Svix and the other services on loopback.
 */
function dockerCommand(container: string, { image, volume }: ImageRun, settings: string[]): string[] {
  return [
    ...['run', '--rm', '--name', container, '--network', 'host', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'],
    ...(volume === undefined ? [] : ['--volume', volume]),
    ...settings.flatMap((name) => ['--env', name]),
    image,
  ];
}

/** Every child a spec starts. A worker that exits early still kills them. */
const liveChildren = new Set<ChildProcess>();
const liveContainers = new Set<string>();
process.once('exit', () => {
  for (const child of liveChildren) child.kill('SIGKILL');
  // A stopped Docker client leaves its container behind.
  if (liveContainers.size > 0) spawnSync('docker', ['rm', '--force', '--volumes', ...liveContainers]);
});

/** A process the spec starts. It keeps the output in memory, so a failed start can show it. */
export class ChildService {
  private readonly chunks: string[] = [];
  private readonly child: ChildProcess;
  private exited = false;
  /** The container that the child runs, if any. */
  private readonly container: string | undefined;

  constructor(
    readonly name: string,
    cwd: string,
    script: string,
    env: Record<string, string>,
    run?: ImageRun,
  ) {
    this.container = run === undefined ? undefined : `end-to-end-${randomUUID()}`;
    const settings = Object.keys(childEnv({}, env));
    // `node --import tsx` runs the script in this one process, so a signal reaches the server itself. `docker run` passes it on.
    const [command, args] =
      run === undefined || this.container === undefined
        ? [process.execPath, ['--import', 'tsx', script]]
        : ['docker', dockerCommand(this.container, run, settings)];
    this.child = spawn(command, args, {
      cwd,
      env: childEnv(process.env, env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    liveChildren.add(this.child);
    if (this.container !== undefined) liveContainers.add(this.container);
    this.child.stdout?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.stderr?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.on('exit', () => {
      this.exited = true;
      liveChildren.delete(this.child);
      if (this.container !== undefined) liveContainers.delete(this.container);
    });
  }

  get running(): boolean {
    return !this.exited;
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
    ).catch((error: unknown) => {
      throw new Error(`${(error as Error).message}\n${this.output()}`, { cause: error });
    });
  }

  /** Stops this process by its own pid: SIGTERM, then SIGKILL after 5 s. */
  async stop(): Promise<void> {
    if (this.exited) return;
    const gone = new Promise<void>((resolve) => this.child.once('exit', () => resolve()));
    this.child.kill('SIGTERM');
    const timer = setTimeout(() => {
      this.child.kill('SIGKILL');
      if (this.container !== undefined) spawnSync('docker', ['rm', '--force', '--volumes', this.container]);
    }, 5_000);
    await gone;
    clearTimeout(timer);
  }
}

/** One event as `core-api` sent it in a `PutEvents` entry. */
export interface PublishedEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

/** `data.id`, or `data.order.id` for `order.status-changed`, as the BFF reads it. */
export function subjectIdOf(event: { type: string; data: Record<string, unknown> }): string | undefined {
  const subject = event.type === 'order.status-changed' ? event.data['order'] : event.data;
  return typeof subject === 'object' && subject !== null ? ((subject as Record<string, unknown>)['id'] as string) : undefined;
}

export interface FakeAws {
  url: string;
  /** Every event `core-api` published, in arrival order. */
  published: PublishedEvent[];
  /** While true, the bus answers 503 to each `PutEvents` call. */
  busDown: boolean;
  close(): Promise<void>;
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** Records the events in a `PutEvents` body. Any other call passes through unread. */
function recordPutEvents(target: string, body: Buffer, published: PublishedEvent[]): void {
  if (target !== 'AWSEvents.PutEvents') return;
  // A body that is not JSON passes through unrecorded. The fake behind the front answers it.
  try {
    const entries = (JSON.parse(body.toString('utf8')) as { Entries?: { Detail?: string }[] }).Entries ?? [];
    for (const entry of entries) {
      if (entry.Detail !== undefined) published.push(JSON.parse(entry.Detail) as PublishedEvent);
    }
  } catch {
    return;
  }
}

const listen = (server: Server, port: number) =>
  new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });

const close = (server: Server) =>
  new Promise<void>((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });

/**
 * Runs the dispatcher's fake AWS in the test process on a free port, behind a front on `port`.
 * The front records each event `core-api` publishes, so the spec knows each write's event id.
 */
export async function startFakeAws(port: number): Promise<FakeAws> {
  const fake = createFakeAws();
  await listen(fake, 0);
  const fakePort = (fake.address() as AddressInfo).port;
  const published: PublishedEvent[] = [];
  const state = { busDown: false };
  const front = createServer((incoming, outgoing) => {
    void readBody(incoming).then((body) => {
      if (state.busDown && incoming.headers['x-amz-target'] === 'AWSEvents.PutEvents') {
        outgoing.writeHead(503).end();
        return;
      }
      recordPutEvents(String(incoming.headers['x-amz-target'] ?? ''), body, published);
      const forward = httpRequest(
        { host: '127.0.0.1', port: fakePort, method: incoming.method, path: incoming.url, headers: incoming.headers },
        (reply) => {
          outgoing.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.pipe(outgoing);
        },
      );
      forward.on('error', () => outgoing.writeHead(502).end());
      forward.end(body);
    });
  });
  await listen(front, port);
  return Object.assign(state, {
    url: localUrl(port),
    published,
    close: async () => {
      await close(front);
      await close(fake);
    },
  });
}

/** One JSON call with the reply status, parsed body, and raw body text. */
export async function callJson<T>(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: unknown } = {},
): Promise<{ status: number; body: T; raw: string }> {
  const response = await fetch(url, {
    method: init.method ?? 'GET',
    headers: { ...(init.body === undefined ? {} : { 'content-type': 'application/json' }), ...init.headers },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const raw = await response.text();
  return { status: response.status, body: (raw ? JSON.parse(raw) : undefined) as T, raw };
}

/**
 * Scans text for the run's secrets. A finding names the source and never the value, so a failure
 * report cannot leak a secret.
 */
export class SecretScan {
  private readonly secrets: string[] = [];
  readonly findings = new Set<string>();

  add(...values: string[]): void {
    for (const value of values) {
      if (value.length < 8) throw new Error('A secret shorter than 8 characters makes the scan unreliable.');
      this.secrets.push(value);
    }
  }

  get size(): number {
    return this.secrets.length;
  }

  scan(source: string, text: string): void {
    if (this.secrets.some((secret) => text.includes(secret))) this.findings.add(source);
  }
}

/** One endpoint as the portal API lists it. */
export interface PortalEndpoint {
  id: string;
  url: string;
  auth: { type: AuthType };
}

/** One event as a BFF lists it. */
export interface Webhook {
  id: string;
  eventId: string;
  eventType: string;
  subjectId: string;
  data: Record<string, unknown>;
}

export const coreApiUrl = (path: string) => `${localUrl(PORTS.coreApi)}${path}`;
export const portalUrl = (path: string) => `${localUrl(PORTS.portal)}${path}`;
export const svixUrl = (path: string) => `${required('SVIX_SERVER_URL').replace(/\/$/, '')}/api/v1${path}`;
export const bearerHeader = (token: string) => ({ authorization: `Bearer ${token}` });
export const endpointUrlOf = (path: PartnerPath) => `${localUrl(path.receiverPort)}/webhooks`;
export const readTokenOf = (path: PartnerPath) => required(`E2E_TEST_READ_TOKEN_${path.receiverPort}`);
/** The token that opens the path's BFF. */
export const signInTokenOf = (path: PartnerPath) => required(`E2E_TEST_SIGN_IN_TOKEN_${path.receiverPort}`);
/** The header that a signed-in caller of the BFF on this port sends. */
export function signInHeaderOf(bffPort: number) {
  const path = PATHS.find((candidate) => candidate.bffPort === bffPort);
  if (path === undefined) throw new Error(`No partner path has a BFF on port ${bffPort}.`);
  return bearerHeader(signInTokenOf(path));
}

/** The auth label the portal page shows beside each endpoint. */
export const AUTH_LABELS: Record<AuthType, string> = {
  none: 'No auth',
  bearer: 'Bearer token',
  apiKey: `API key in ${API_KEY_HEADER}`,
  basic: `Basic as ${BASIC_USERNAME}`,
};

/** One partner with its portal token and its `core-api` key. */
export interface StackPartner {
  id: string;
  token: string;
  apiKey: string;
}

/**
 * The end-to-end stack: fake AWS, `core-api`, the dispatcher, the portal, its partners, and one
 * receiver and BFF per auth type. Each start step records what it started, so `stop` cleans up
 * after a partial start too.
 */
export class EndToEndStack {
  readonly services: ChildService[] = [];
  readonly receivers = new Map<number, ChildService>();
  readonly bffs = new Map<number, ChildService>();
  readonly signingSecrets = new Map<number, string>();
  fakeAws: FakeAws | undefined;
  /** The partners in create order. */
  readonly partners: StackPartner[] = [];
  /** Holds the `core-api` outbox from `startCore` to `stop`. */
  private outboxFolder = '';

  /** With `imageOf`, each service runs from its image instead of its source. */
  constructor(private readonly imageOf?: (component: string) => string) {}

  /** The first partner, whose endpoints feed every path in `PATHS`. */
  get partner(): StackPartner | undefined {
    return this.partners[0];
  }

  /** Starts one service from `src/server.ts` of its component and waits for its health check. */
  async startService(component: string, port: number, env: Record<string, string>, name = component): Promise<ChildService> {
    const run =
      this.imageOf === undefined ? undefined : { image: this.imageOf(component), volume: `${this.outboxFolder}:${this.outboxFolder}` };
    const service = new ChildService(name, srcDir(component), 'src/server.ts', { PORT: String(port), ...env }, run);
    this.services.push(service);
    await service.ready(`${localUrl(port)}/health`);
    return service;
  }

  /** Starts fake AWS, the dispatcher, and the portal, creates the partners, then starts `core-api` with their keys. */
  async startCore(partnerCount = 1): Promise<StackPartner> {
    this.outboxFolder = mkdtempSync(join(tmpdir(), 'core-api-outbox-'));
    // A container writes to the folder as another user.
    chmodSync(this.outboxFolder, 0o777);
    const svixToken = required('E2E_TEST_SVIX_TOKEN');
    const fakeAws = await startFakeAws(PORTS.fakeAws);
    this.fakeAws = fakeAws;
    await Promise.all([
      this.startService('webhook-dispatcher', PORTS.dispatcher, {
        SQS_QUEUE_URL: `${fakeAws.url}/000000000000/${QUEUE_NAME}`,
        SQS_ENDPOINT: fakeAws.url,
        SQS_WAIT_SECONDS: '1',
        SVIX_SERVER_URL: required('SVIX_SERVER_URL'),
        SVIX_AUTH_TOKEN: svixToken,
      }),
      this.startService('partner-portal', PORTS.portal, {
        SVIX_SERVER_URL: required('SVIX_SERVER_URL'),
        SVIX_AUTH_TOKEN: svixToken,
        PORTAL_OPERATOR_TOKEN: required('E2E_TEST_OPERATOR_TOKEN'),
        // The specs send over 600 requests a minute from one address (ADR-0045).
        RATE_LIMIT_PER_MINUTE: '100000',
        PORTAL_ALLOW_HTTP: 'true',
        PORTAL_ALLOW_PRIVATE_HOSTS: 'true',
      }),
    ]);
    for (let count = 0; count < partnerCount; count += 1) {
      const created = await callJson<{ id: string; token: string }>(portalUrl('/v1/partners'), {
        method: 'POST',
        headers: bearerHeader(required('E2E_TEST_OPERATOR_TOKEN')),
        body: { name: `End-to-end ${randomBytes(6).toString('hex')}` },
      });
      if (created.status !== 201) throw new Error(`The portal answered ${created.status} to the partner create.`);
      this.partners.push({ ...created.body, apiKey: randomBytes(32).toString('base64url') });
    }
    // `core-api` starts last, because its key table names the partners that the portal made.
    await this.startCoreApi();
    const [first] = this.partners;
    if (first === undefined) throw new Error('The stack needs at least one partner.');
    return first;
  }

  /** Starts `core-api`. A second start finds the outbox of the first. */
  async startCoreApi(): Promise<ChildService> {
    const fakeAwsUrl = this.fakeAws?.url ?? '';
    return this.startService('core-api', PORTS.coreApi, {
      CORE_API_KEYS: required('E2E_TEST_CORE_API_KEY'),
      CORE_API_PARTNER_KEYS: this.partners.map(({ id, apiKey }) => `${id}:${apiKey}`).join(','),
      // The specs send over 600 requests a minute from one address (ADR-0045).
      RATE_LIMIT_PER_MINUTE: '100000',
      EVENTS_PUBLISHER: 'eventbridge',
      EVENT_BUS_NAME: QUEUE_NAME,
      EVENT_OUTBOX_FILE: join(this.outboxFolder, 'events.jsonl'),
      EVENTBRIDGE_ENDPOINT: fakeAwsUrl,
    });
  }

  /** Signs in to the portal page with the partner token. */
  async signIn(page: Page): Promise<void> {
    await page.goto(portalUrl('/'));
    await page.getByLabel('Partner token').fill(this.partner?.token ?? '');
    await page.getByRole('button', { name: 'Sign in' }).click();
  }

  /** Lists the partner's endpoints through the portal API. */
  async listEndpoints(): Promise<PortalEndpoint[]> {
    const listed = await callJson<{ data: PortalEndpoint[] }>(portalUrl('/v1/endpoints'), {
      headers: bearerHeader(this.partner?.token ?? ''),
    });
    if (listed.status !== 200) throw new Error(`The portal answered ${listed.status} to the endpoint list.`);
    return listed.body.data;
  }

  /** Reads each endpoint's signing secret through the portal API, keyed by receiver port. */
  async readSigningSecrets(): Promise<Map<number, string>> {
    const endpoints = await this.listEndpoints();
    for (const path of PATHS) {
      const endpoint = endpoints.find((candidate) => candidate.url === endpointUrlOf(path));
      if (endpoint === undefined) throw new Error(`No endpoint for ${endpointUrlOf(path)}.`);
      const secret = await callJson<{ key: string }>(portalUrl(`/v1/endpoints/${encodeURIComponent(endpoint.id)}/secret`), {
        headers: bearerHeader(this.partner?.token ?? ''),
      });
      if (secret.status !== 200) throw new Error(`The portal answered ${secret.status} to a secret read.`);
      this.signingSecrets.set(path.receiverPort, secret.body.key);
    }
    return this.signingSecrets;
  }

  /** Starts one receiver per path with its signing secret, then one BFF per receiver. */
  async startPartnerPaths(options: { siteBffPort?: number } = {}): Promise<void> {
    const authEnv: Record<AuthType, Record<string, string>> = {
      none: {},
      bearer: { RECEIVER_AUTH_TOKEN: required('E2E_TEST_BEARER_TOKEN') },
      apiKey: { RECEIVER_API_KEY_HEADER: API_KEY_HEADER, RECEIVER_API_KEY: required('E2E_TEST_API_KEY') },
      basic: { RECEIVER_BASIC_USERNAME: BASIC_USERNAME, RECEIVER_BASIC_PASSWORD: required('E2E_TEST_BASIC_PASSWORD') },
    };
    await Promise.all(
      PATHS.map(async (path) => {
        const receiver = await this.startService(
          'partner-receiver',
          path.receiverPort,
          {
            RECEIVER_SIGNING_SECRET: this.signingSecrets.get(path.receiverPort) ?? '',
            RECEIVER_AUTH_TYPE: path.authType,
            RECEIVER_READ_TOKEN: readTokenOf(path),
            RECEIVER_MAX_EVENTS: '1000',
            ...authEnv[path.authType],
          },
          `partner-receiver ${path.receiverPort}`,
        );
        this.receivers.set(path.receiverPort, receiver);
      }),
    );
    await Promise.all(
      PATHS.map(async (path) => {
        const bff = await this.startService(
          'partner-bff',
          path.bffPort,
          {
            RECEIVER_URL: localUrl(path.receiverPort),
            // The specs send over 600 requests a minute from one address (ADR-0045).
            RATE_LIMIT_PER_MINUTE: '100000',
            RECEIVER_READ_TOKEN: readTokenOf(path),
            BFF_SIGN_IN_TOKEN: signInTokenOf(path),
            ...(path.bffPort === options.siteBffPort ? { BFF_ALLOWED_ORIGIN: localUrl(PORTS.site) } : {}),
          },
          `partner-bff ${path.bffPort}`,
        );
        this.bffs.set(path.bffPort, bff);
      }),
    );
  }

  /** Starts the partner site against one BFF. That BFF must allow the site origin. */
  async startSite(bffPort: number): Promise<ChildService> {
    return this.startService('partner-site', PORTS.site, { SITE_BFF_URL: localUrl(bffPort) });
  }

  /** Stops every child, deletes the partners' Svix applications, and closes fake AWS. Each step runs. */
  async stop(): Promise<void> {
    const failures: string[] = [];
    await Promise.allSettled(this.services.map((service) => service.stop()));
    for (const partner of this.partners) {
      const failure = await fetch(svixUrl(`/app/${encodeURIComponent(partner.id)}/`), {
        method: 'DELETE',
        headers: bearerHeader(required('E2E_TEST_SVIX_TOKEN')),
      }).then(
        (response) => (response.status === 204 || response.status === 404 ? undefined : `Svix answered ${response.status}`),
        (error: unknown) => `Svix did not answer: ${String(error)}`,
      );
      if (failure !== undefined) failures.push(failure);
    }
    await this.fakeAws?.close();
    if (this.outboxFolder !== '') rmSync(this.outboxFolder, { recursive: true, force: true });
    // A failed delete would leave the run's Svix application behind, so the run reports it.
    if (failures.length > 0) throw new Error(`The Svix application delete failed. ${failures.join('. ')}.`);
  }
}
