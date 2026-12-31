import type { Archive, DeadLetters } from '../../../webhook-dispatcher/tests/system/fake-aws.js';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build } from 'esbuild';
import { imageName } from '../../../service-images/src/images.js';
import { SERVICES } from '../../../service-images/src/build.js';
import { DOMAIN, maps, PARTNER_SECRET, SYSTEM_SECRET, tasksOf, type Container, type JsonMap, type Stack, type Task } from '../stack.js';

const run = promisify(execFile);

export const TAG = 'aws-hosting';
/** The queue on AWS hides a message for 30 s. 20 tries must outlast the minute that the dispatcher gives Svix. */
const VISIBILITY_MS = 4_000;
/** Addresses in the subnets of `system.yaml`, so `TRUSTED_PROXY_ADDRESSES` needs no change. */
const ADDRESSES = { balancer: '10.0.0.10', hub: '10.0.10.10', api: '10.0.10.11', partner: '10.0.10.12', database: '10.0.20.10', queue: '10.0.20.11', loadPartners: '10.0.0.20' };
/** The stand-ins listen here for the test only. */
const CONTROL = `http://${ADDRESSES.balancer}:8081`;
const TASK_ADDRESSES: Record<string, string> = {
  HubTaskDefinition: ADDRESSES.hub,
  ApiTaskDefinition: ADDRESSES.api,
  PartnerTaskDefinition: ADDRESSES.partner,
};
const POSTGRES = 'postgres:16';
const NODE = '/nodejs/bin/node';
const PUBLIC_IMAGES: Record<string, string> = {
  'svix-server': 'svix/svix-server',
  'aws-otel-collector': 'amazon/aws-otel-collector',
};

/** What the system stack puts out for the redrive. A unit test compares the names with the template. */
export const QUEUE_ARNS = {
  DeadLetterQueueArn: 'arn:aws:sqs:eu-west-2:000000000000:webhooks-dead-letters',
  DispatchQueueArn: 'arn:aws:sqs:eu-west-2:000000000000:webhooks',
};

/** What the system stack puts out for a replay. */
export const REPLAY_ARNS = {
  EventArchiveArn: 'arn:aws:events:eu-west-2:000000000000:archive/webhooks',
  EventBusArn: 'arn:aws:events:eu-west-2:000000000000:event-bus/webhooks',
  EventRuleArn: 'arn:aws:events:eu-west-2:000000000000:rule/webhooks/webhooks-EventRule',
};

/** The values that only AWS makes. The test network answers at each name. */
export const MADE = {
  'Database.Endpoint.Address': 'database.example.internal',
  'Database.Endpoint.Port': '5432',
  'QueueStore.PrimaryEndPoint.Address': 'queue.example.internal',
  'QueueStore.PrimaryEndPoint.Port': '6379',
  EventQueue: 'https://sqs.eu-west-2.amazonaws.com/000000000000/webhooks',
  DeadLetterQueue: 'https://sqs.eu-west-2.amazonaws.com/000000000000/webhooks-dead-letters',
  DatabaseSecret: 'arn:aws:secretsmanager:eu-west-2:000000000000:secret:webhooks/database-AbCdEf',
};

const AWS_LOGIN = { AWS_ACCESS_KEY_ID: 'made-up', AWS_SECRET_ACCESS_KEY: 'made-up' };
/**
 * Every setting that this run changes or adds. All else comes from the templates.
 * The certificate of the stand-ins is made for the run, so each client gets it as a trusted one. AWS gives a task
 * its login through the task role. The stand-ins sit on private addresses, which Svix and the portal refuse.
 */
const CHANGES: Record<string, Record<string, string>> = {
  'core-api': { ...AWS_LOGIN, NODE_EXTRA_CA_CERTS: '/stand-ins/cert.pem' },
  'webhook-dispatcher': { ...AWS_LOGIN, NODE_EXTRA_CA_CERTS: '/stand-ins/cert.pem' },
  collector: { ...AWS_LOGIN, SSL_CERT_FILE: '/stand-ins/cert.pem' },
  svix: {
    SSL_CERT_FILE: '/stand-ins/cert.pem',
    SVIX_WHITELIST_SUBNETS: '["10.0.0.0/24"]',
    // The second retry waits 5 minutes on AWS.
    SVIX_RETRY_SCHEDULE: '[5,15,15,15]',
  },
  'partner-portal': { PORTAL_ALLOW_PRIVATE_HOSTS: 'true' },
};

export async function docker(...args: string[]): Promise<string> {
  try {
    return (await run('docker', args, { maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
  } catch (error) {
    throw new Error(`docker ${args[0]} failed: ${(error as { stderr: string }).stderr}`, { cause: error });
  }
}

export async function until(check: () => Promise<boolean>, what: string, limitMs = 60_000, stepMs = 250): Promise<void> {
  const end = Date.now() + limitMs;
  while (Date.now() < end) {
    if (await check().catch(() => false)) return;
    await new Promise((resolve) => setTimeout(resolve, stepMs));
  }
  throw new Error(`Timed out: ${what}`);
}

/** Calls a public host name through the stand-in for the load balancer. */
export function call<T>(host: string, path: string, options: { method?: string; headers?: Record<string, string>; body?: unknown } = {}) {
  return new Promise<{ status: number; body: T }>((resolve, reject) => {
    const servername = `${host}.${DOMAIN}`;
    const headers = { host: servername, ...(options.body === undefined ? {} : { 'content-type': 'application/json' }), ...options.headers };
    const { method = 'GET', body } = options;
    const sent = request({ host: ADDRESSES.balancer, servername, path, method, headers, rejectUnauthorized: false, agent: false }, (reply) => {
      const chunks: Buffer[] = [];
      reply.on('data', (chunk: Buffer) => chunks.push(chunk));
      reply.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        const isJson = String(reply.headers['content-type']).includes('json');
        resolve({ status: reply.statusCode ?? 0, body: (isJson ? JSON.parse(text) : text) as T });
      });
    });
    sent.on('error', reject);
    sent.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

/** The part of an X-Ray segment that the test reads. */
interface Segment {
  trace_id: string;
  metadata?: { default: { 'otel.resource.service.name'?: string; 'http.route'?: string } };
}

export interface LoadCount {
  partners: number;
  refused: number;
  deliveries: number;
}

/** The receivers of many partners, in one container. */
export class LoadPartners {
  constructor(private readonly address: string) {}

  /** By the id of the changed record: how many partners got its event, how many refused it, and how many deliveries came in all. */
  async counts(): Promise<Record<string, LoadCount>> {
    return (await (await fetch(`${this.address}/_counts`)).json()) as Record<string, LoadCount>;
  }

  /** Makes every receiver refuse, or take webhooks again. */
  async turn(state: 'off' | 'on'): Promise<void> {
    await fetch(`${this.address}/_${state}`);
  }
}

/** A Docker network that stands in for one AWS account, and runs task definitions as AWS Fargate does. */
export class Fargate {
  private readonly id = `aws-hosting-${process.pid}`;
  private readonly folder = mkdtempSync(join(tmpdir(), 'aws-hosting-'));
  private readonly containers = new Set<string>();
  private readonly volumes = new Set<string>();
  /** The secret values, by ARN. */
  readonly secrets: Record<string, Record<string, string>> = {
    [SYSTEM_SECRET]: {},
    [PARTNER_SECRET]: {},
    [MADE.DatabaseSecret]: { username: 'svix', password: 'a-made-up-database-password' },
  };

  /** Starts the network, the two stores of Svix, and the stand-ins with the balancer rules of the stacks. */
  async start(stacks: Stack[]): Promise<void> {
    const names = [`*.${DOMAIN}`, '*.eu-west-2.amazonaws.com', '*.example.internal'].map((name) => `DNS:${name}`).join(',');
    await run('openssl', [
      ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=stand-ins', '-addext', `subjectAltName=${names}`],
      ...['-out', join(this.folder, 'cert.pem'), '-keyout', join(this.folder, 'key.pem')],
    ]);
    await build({
      entryPoints: ['stand-ins', 'load-partners'].map((name) => fileURLToPath(new URL(`./${name}.ts`, import.meta.url))),
      outdir: this.folder,
      outExtension: { '.js': '.mjs' },
      bundle: true,
      platform: 'node',
      format: 'esm',
      logLevel: 'error',
    });
    await run('chmod', ['-R', 'a+rX', this.folder]);
    await docker('network', 'create', '--subnet', '10.0.0.0/16', this.id);

    const password = this.secrets[MADE.DatabaseSecret]?.['password'] ?? '';
    // PostgreSQL takes a key only from a file of its own user.
    const ownKey = 'cp /stand-ins/*.pem /tmp && chown postgres /tmp/key.pem && chmod 600 /tmp/key.pem';
    const withTls = '-c ssl=on -c ssl_cert_file=/tmp/cert.pem -c ssl_key_file=/tmp/key.pem';
    const rules = Object.fromEntries(stacks.flatMap((stack) => this.rulesOf(stack)));
    const aliases = [...Object.keys(rules), ...['events', 'sqs', 'xray'].map((name) => `${name}.eu-west-2.amazonaws.com`)];
    await Promise.all([
      this.run('database', ADDRESSES.database, [MADE['Database.Endpoint.Address']], [
        ...['--env', 'POSTGRES_USER=svix', '--env', `POSTGRES_PASSWORD=${password}`, '--entrypoint', 'sh', POSTGRES],
        ...['-c', `${ownKey} && exec docker-entrypoint.sh postgres ${withTls}`],
      ]),
      this.run('queue', ADDRESSES.queue, [MADE['QueueStore.PrimaryEndPoint.Address']], [
        ...['valkey/valkey:8-alpine', 'valkey-server', '--port', '0', '--tls-port', '6379', '--tls-auth-clients', 'no'],
        ...['--tls-cert-file', '/stand-ins/cert.pem', '--tls-key-file', '/stand-ins/key.pem', '--tls-ca-cert-file', '/stand-ins/cert.pem'],
        // The node on AWS keeps no copy on a disk, so a stop loses its content.
        ...['--save', ''],
      ]),
      this.run('stand-ins', ADDRESSES.balancer, aliases, [
        ...['--env', `RULES=${JSON.stringify(rules)}`, '--env', `DEAD_LETTERS=${JSON.stringify(this.redriveOf(stacks))}`, '--env', `ARCHIVE=${JSON.stringify(this.archiveOf(stacks) ?? null)}`, '--entrypoint', NODE, imageName('core-api', TAG)],
        ...['-e', 'import("/stand-ins/stand-ins.mjs")'],
      ]),
    ]);
    await until(async () => (await call('none', '/')).status === 404, 'the stand-ins answer');
  }

  /** The redrive policy of the one queue that has it. */
  private redriveOf(stacks: Stack[]): DeadLetters {
    const [policy] = stacks.flatMap((stack) => stack.resources('AWS::SQS::Queue')).flatMap(([, queue]) => (queue['RedrivePolicy'] === undefined ? [] : [queue['RedrivePolicy'] as JsonMap]));
    return { queueUrl: MADE.DeadLetterQueue, arns: [QUEUE_ARNS.DeadLetterQueueArn, QUEUE_ARNS.DispatchQueueArn], maxReceiveCount: Number(policy?.['maxReceiveCount']), visibilityMs: VISIBILITY_MS };
  }

  /** The archive of the bus, if a stack has one. */
  private archiveOf(stacks: Stack[]): Archive | undefined {
    if (stacks.every((stack) => stack.resources('AWS::Events::Archive').length === 0)) return undefined;
    return { archiveArn: REPLAY_ARNS.EventArchiveArn, busArn: REPLAY_ARNS.EventBusArn, ruleArn: REPLAY_ARNS.EventRuleArn };
  }

  /** The balancer rules of a stack: each host name, with the address of the task behind it. */
  private rulesOf(stack: Stack): [string, { host: string; port: number }][] {
    const ports = Object.fromEntries(stack.resources('AWS::ElasticLoadBalancingV2::TargetGroup').map(([id, group]) => [id, Number(group['Port'])]));
    const tasks = stack.resources('AWS::ECS::Service').flatMap(([, service]) =>
      maps(service['LoadBalancers']).map((target): [string, string] => [String(target['TargetGroupArn']), String(service['TaskDefinition'])]),
    );
    const taskOf = Object.fromEntries(tasks);
    return stack.resources('AWS::ElasticLoadBalancingV2::ListenerRule').flatMap(([, rule]) => {
      const target = String(maps(rule['Actions'])[0]?.['TargetGroupArn']);
      const hosts = maps(rule['Conditions']).flatMap((condition) => (condition['HostHeaderConfig'] as JsonMap)['Values'] as string[]);
      return hosts.map((host): [string, { host: string; port: number }] => [host, { host: TASK_ADDRESSES[taskOf[target] ?? ''] ?? '', port: ports[target] ?? 0 }]);
    });
  }

  private async run(name: string, address: string, aliases: string[], args: string[]): Promise<void> {
    const full = `${this.id}-${name}`;
    this.containers.add(full);
    const names = aliases.flatMap((alias) => ['--network-alias', alias]);
    await docker('run', '--detach', '--name', full, '--network', this.id, '--ip', address, ...names, '--volume', `${this.folder}:/stand-ins:ro`, ...args);
  }

  /** What AWS puts in the place of a secret or a parameter. */
  private secret(place: string, stacks: Stack[]): string {
    for (const [arn, values] of Object.entries(this.secrets)) {
      if (!place.startsWith(`${arn}:`)) continue;
      const value = values[place.slice(arn.length + 1).replace(/::$/, '')];
      if (value !== undefined) return value;
    }
    const parameter = stacks.flatMap((stack) => stack.resources('AWS::SSM::Parameter')).find(([id]) => id === place);
    // Amazon ECS stops a task whose secret has no such key.
    if (parameter === undefined) throw new Error(`No secret or parameter holds ${place}.`);
    return String(parameter[1]['Value']);
  }

  /** Starts the one task of a definition, container by container, in the order that it asks for. */
  async startTask(stack: Stack, id: string, stacks: Stack[]): Promise<void> {
    const task = this.taskOf(stack, id);
    // One container holds the network of the task, and the others join it.
    await this.run(id, TASK_ADDRESSES[id] ?? '', [], ['--entrypoint', NODE, imageName('core-api', TAG), '-e', 'setInterval(() => {}, 1e9)']);
    for (const volume of maps(task.properties['Volumes'])) await this.makeVolume(id, volume);
    const started = new Map<string, Promise<void>>();
    const start = (container: Container): Promise<void> => {
      const known = started.get(container.name);
      if (known !== undefined) return known;
      const needs = container.waits.map(async ({ name, until: condition }) => {
        const other = task.containers.find((one) => one.name === name);
        if (other === undefined) throw new Error(`${container.name} waits for ${name}, which the task does not have.`);
        await start(other);
        if (condition === 'SUCCESS') {
          if ((await docker('wait', this.nameOf(id, name))) !== '0') throw new Error(`${name} failed.`);
        } else await this.untilHealthy(id, other);
      });
      const promise = Promise.all(needs).then(() => this.runContainer(id, container, stacks));
      started.set(container.name, promise);
      return promise;
    };
    await Promise.all(task.containers.map(start));
    await Promise.all(task.containers.filter(({ properties }) => properties['HealthCheck'] !== undefined).map((container) => this.untilHealthy(id, container)));
  }

  /** Stops a task as AWS Fargate does, and removes its own volumes. A shared disk stays. */
  async stopTask(stack: Stack, id: string): Promise<void> {
    const { containers, properties } = this.taskOf(stack, id);
    const left = new Set(containers.map(({ name }) => name));
    while (left.size > 0) {
      // A container stops only after each one that waits for it.
      const next = containers.filter(({ name }) => left.has(name) && !containers.some((one) => left.has(one.name) && one.waits.some((wait) => wait.name === name)));
      await Promise.all(next.map((container) => docker('stop', '--time', String(container.properties['StopTimeout'] ?? 30), this.nameOf(id, container.name))));
      for (const { name } of next) left.delete(name);
    }
    for (const name of [...containers.map((container) => this.nameOf(id, container.name)), `${this.id}-${id}`]) await this.remove(name);
    for (const volume of maps(properties['Volumes'])) {
      if (volume['EFSVolumeConfiguration'] === undefined) await docker('volume', 'rm', this.nameOf(id, String(volume['Name'])));
    }
  }

  private taskOf(stack: Stack, id: string): Task {
    const task = tasksOf(stack).find((one) => one.id === id);
    if (task === undefined) throw new Error(`${stack.name} has no ${id}.`);
    return task;
  }

  private readonly nameOf = (task: string, part: string) => `${this.id}-${task}-${part}`;

  private async makeVolume(task: string, volume: JsonMap): Promise<void> {
    const name = this.nameOf(task, String(volume['Name']));
    if (volume['EFSVolumeConfiguration'] !== undefined) {
      if (this.volumes.has(name)) return;
      // The access point gives its folder to user 65532.
      await docker('run', '--rm', '--volume', `${name}:/disk`, '--entrypoint', 'sh', POSTGRES, '-c', 'chown 65532:65532 /disk && chmod 700 /disk');
    } else await docker('volume', 'create', name);
    this.volumes.add(name);
  }

  private async runContainer(task: string, container: Container, stacks: Stack[]): Promise<void> {
    const { name, image, env, secrets, mounts, properties } = container;
    const full = this.nameOf(task, name);
    this.containers.add(full);
    const fromSecrets = Object.fromEntries(Object.entries(secrets).map(([key, place]) => [key, this.secret(place, stacks)]));
    const settings = Object.entries({ ...env, ...fromSecrets, ...CHANGES[name] });
    const [entryPoint, ...rest] = (properties['EntryPoint'] ?? []) as string[];
    const dropped = ((properties['LinuxParameters'] as JsonMap)['Capabilities'] as JsonMap)['Drop'] as string[];
    await docker(
      ...['run', '--detach', '--name', full, '--network', `container:${this.id}-${task}`],
      ...(properties['ReadonlyRootFilesystem'] === true ? ['--read-only'] : []),
      ...dropped.flatMap((capability) => ['--cap-drop', capability]),
      ...mounts.flatMap(({ volume, path }) => ['--volume', `${this.nameOf(task, volume)}:${path}`]),
      ...['--volume', `${this.folder}:/stand-ins:ro`],
      ...settings.flatMap(([key, value]) => ['--env', `${key}=${value}`]),
      ...(entryPoint === undefined ? [] : ['--entrypoint', entryPoint]),
      this.localImage(image),
      ...rest,
      ...((properties['Command'] ?? []) as string[]),
    );
  }

  /** The local image behind an address in the registry. */
  private localImage(address: string): string {
    const [, repository = '', tag = ''] = /\/([\w-]+):([\w.-]+)$/.exec(address) ?? [];
    const service = SERVICES.find((one) => one === repository);
    if (service !== undefined) return imageName(service, tag);
    return `${PUBLIC_IMAGES[repository]}:${tag}`;
  }

  private async untilHealthy(task: string, container: Container): Promise<void> {
    const check = container.properties['HealthCheck'] as { Command: string[] } | undefined;
    if (check === undefined) throw new Error(`${container.name} has no health check.`);
    const [, ...command] = check.Command;
    const name = this.nameOf(task, container.name);
    try {
      await until(async () => (await docker('exec', name, ...command), true), `${container.name} is healthy`);
    } catch (error) {
      throw new Error(`${(error as Error).message}\n${await this.logs(task, container.name)}`, { cause: error });
    }
  }

  async logs(task: string, container: string, tail = '40'): Promise<string> {
    // Svix writes about 0.6 MB for one event to 1,000 partners.
    const { stdout, stderr } = await run('docker', ['logs', '--tail', tail, this.nameOf(task, container)], { maxBuffer: 400 * 1024 * 1024 });
    return stdout + stderr;
  }

  /** The whole output of a task, as its log group would hold it. */
  async allLogs(stack: Stack, id: string): Promise<string> {
    const texts = await Promise.all(this.taskOf(stack, id).containers.map(({ name }) => this.logs(id, name, 'all')));
    return texts.join('\n');
  }

  /** Stops the Svix database and starts it again, as a fault of Amazon RDS would. */
  async database(change: 'stop' | 'start'): Promise<void> {
    await docker(change, `${this.id}-database`);
  }

  /** Ends a store of Svix with no warning, and starts it again after a while. */
  async crashStore(name: 'database' | 'queue', awayMs: number): Promise<void> {
    await docker('kill', `${this.id}-${name}`);
    await new Promise((resolve) => setTimeout(resolve, awayMs));
    await docker('start', `${this.id}-${name}`);
  }

  /**
   * Makes each coming retry an hour late in the Svix database. On AWS the dispatcher takes a retry as lost
   * after 5 minutes, and the test does not wait that long.
   */
  async ageRetries(): Promise<void> {
    const sql = "UPDATE messageattempt SET next_attempt = next_attempt - interval '1 hour' WHERE next_attempt IS NOT NULL";
    await docker('exec', `${this.id}-database`, 'psql', '--username', 'svix', '--command', sql);
  }

  /** Ends every container of a task with no warning, and starts a fresh task in its place, as Amazon ECS does. */
  async crashTask(stack: Stack, id: string, stacks: Stack[]): Promise<void> {
    const running = (await docker('ps', '--format', '{{.Names}}')).split('\n');
    await docker('kill', ...this.taskOf(stack, id).containers.map(({ name }) => this.nameOf(id, name)).filter((name) => running.includes(name)));
    await this.stopTask(stack, id);
    await this.startTask(stack, id, stacks);
  }

  /** Starts one container that receives the webhooks of many partners. */
  async startLoadPartners(): Promise<LoadPartners> {
    await this.run('load-partners', ADDRESSES.loadPartners, [], ['--entrypoint', NODE, imageName('core-api', TAG), '-e', 'import("/stand-ins/load-partners.mjs")']);
    const partners = new LoadPartners(`http://${ADDRESSES.loadPartners}:8080`);
    await until(async () => (await partners.counts(), true), 'the load partners answer');
    return partners;
  }

  /** Makes `count` Svix applications with one endpoint each, from inside the hub task, where Svix listens. */
  async makePartners(count: number): Promise<void> {
    const token = this.secrets[SYSTEM_SECRET]?.['SVIX_AUTH_TOKEN'] ?? '';
    await docker(
      ...['run', '--rm', '--network', `container:${this.id}-HubTaskDefinition`, '--volume', `${this.folder}:/stand-ins:ro`],
      ...['--env', `TOKEN=${token}`, '--env', `COUNT=${count}`, '--env', `RECEIVER=http://${ADDRESSES.loadPartners}:8080`],
      ...['--entrypoint', NODE, imageName('core-api', TAG), '-e', 'import("/stand-ins/load-partners.mjs")'],
    );
  }

  async queues(): Promise<{ depth: number; dead: number }> {
    return (await (await fetch(`${CONTROL}/_queue`)).json()) as { depth: number; dead: number };
  }

  /** Reads the X-Ray segments, or turns the event bus off and on. */
  async control(path: '/segments' | '/bus/down' | '/bus/up'): Promise<Segment[]> {
    return (await (await fetch(`${CONTROL}${path}`)).json()) as Segment[];
  }

  /** The text of the one dead letter. */
  async deadLetter(): Promise<string> {
    const { body } = await (await fetch(`${CONTROL}/_dead`)).json() as { body: string };
    return body;
  }

  /** Puts a message on the dispatch queue. */
  async enqueue(body: string): Promise<void> {
    await fetch(`${CONTROL}/_enqueue`, { method: 'POST', body });
  }

  private async remove(name: string): Promise<void> {
    await docker('rm', '--force', '--volumes', name);
    this.containers.delete(name);
  }

  async stop(): Promise<void> {
    await Promise.allSettled([...this.containers].map((name) => this.remove(name)));
    await Promise.allSettled([...this.volumes].map((name) => docker('volume', 'rm', '--force', name)));
    await docker('network', 'rm', this.id).catch(() => undefined);
    rmSync(this.folder, { recursive: true, force: true });
  }
}
