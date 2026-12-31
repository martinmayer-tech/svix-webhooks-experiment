// REQ-2602: the templates open nothing by mistake, hold no secret, and give each service the settings it reads.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { loadPublisherSettings } from '../../../core-api/src/events/settings.js';
import { parsePartnerKeys } from '../../../core-api/src/keys.js';
import { limitSetting, trustedProxySetting } from '../../../core-api/src/rate-limit.js';
import { loadServerSettings } from '../../../core-api/src/settings.js';
import { tlsSettings } from '../../../core-api/src/tls.js';
import { loadSettings as loadBffSettings } from '../../../partner-bff/src/settings.js';
import { loadPortalSettings } from '../../../partner-portal/src/settings.js';
import { loadSettings as loadReceiverSettings } from '../../../partner-receiver/src/settings.js';
import { loadSettings as loadSiteSettings } from '../../../partner-site/src/settings.js';
import { SERVICES } from '../../../service-images/src/build.js';
import { makeCertificate } from '../../../service-images/src/make-certificate.js';
import { loadTracingSettings } from '../../../tracing/src/settings.js';
import { loadDispatcherSettings } from '../../../webhook-dispatcher/src/settings.js';
import { guideStacks, maps, tasksOf, type Json, type JsonMap } from '../stack.js';

type Env = Record<string, string | undefined>;

const { registry, system, partner } = guideStacks('0.25.0', {}, {}, { PartnerKeys: 'on' });
const stacks = [system, partner];
const tasks = stacks.flatMap(tasksOf);
const containers = tasks.flatMap((task) => task.containers);
const all = (type: string) => stacks.flatMap((stack) => stack.resources(type));

describe('test-req-2602-templates: closed', () => {
  it('AC-2: only the balancer takes calls from the internet, on 443 and its redirect from 80', () => {
    const open = [];
    for (const [id, group] of all('AWS::EC2::SecurityGroup')) {
      for (const rule of maps(group['SecurityGroupIngress'])) {
        if (rule['SourceSecurityGroupId'] === undefined) open.push([id, rule['FromPort'], rule['ToPort']]);
        else expect(rule['SourceSecurityGroupId']).toMatch(/Group\.GroupId$/);
      }
    }
    expect(open).toEqual([['BalancerGroup', 80, 80], ['BalancerGroup', 443, 443]]);
    expect(all('AWS::EC2::SecurityGroupIngress')).toEqual([]);
    const [redirect] = all('AWS::ElasticLoadBalancingV2::Listener').filter(([, listener]) => listener['Port'] === 80);
    expect(maps(redirect?.[1]['DefaultActions'])).toEqual([expect.objectContaining({ Type: 'redirect' })]);
  });

  it('AC-2: a role holds a wildcard only for the calls that take no resource', () => {
    const wildcards = new Set<string>();
    for (const [id, role] of all('AWS::IAM::Role')) {
      expect(role['ManagedPolicyArns'], id).toBeUndefined();
      const statements = maps(role['Policies']).flatMap((policy) => maps((policy['PolicyDocument'] as JsonMap)['Statement']));
      for (const { Action, Resource } of statements) {
        const actions = [Action].flat() as string[];
        for (const action of actions) expect(action, id).not.toContain('*');
        if (Resource === '*') for (const action of actions) wildcards.add(action);
        else for (const one of [Resource].flat() as string[]) expect(one, id).not.toMatch(/^(\*|arn:aws:[a-z]+:\*)/);
      }
    }
    expect([...wildcards].sort()).toEqual(['ecr:GetAuthorizationToken', 'xray:PutTelemetryRecords', 'xray:PutTraceSegments']);
  });

  it('AC-2: a secret value never sits in a plain setting', () => {
    const secretNames = new Set(containers.flatMap((container) => Object.keys(container.secrets)).filter((name) => name !== 'AOT_CONFIG_CONTENT'));
    for (const { name, env, secrets } of containers) {
      const plain = Object.keys(env).filter((key) => secretNames.has(key) || /(TOKEN|SECRET|PASSWORD|_KEYS?)$/.test(key));
      expect(plain, name).toEqual([]);
      expect(Object.values(env).filter((value) => /:\/\/[^/]*:[^/]*@/.test(value)), name).toEqual([]);
      for (const [key, place] of Object.entries(secrets)) {
        if (key !== 'AOT_CONFIG_CONTENT') expect(place, key).toMatch(/:[A-Za-z_]+::$/);
      }
    }
  });

  it('AC-2: each container runs locked down, and each store stays inside the network', () => {
    for (const { name, properties } of containers) {
      expect(properties['ReadonlyRootFilesystem'], name).toBe(true);
      expect(properties['LinuxParameters'], name).toEqual({ Capabilities: { Drop: ['ALL'] } });
      expect(properties['LogConfiguration'], name).toMatchObject({ Options: { 'awslogs-group': 'Logs', 'awslogs-stream-prefix': name } });
    }
    for (const [, database] of all('AWS::RDS::DBInstance')) expect(database).toMatchObject({ PubliclyAccessible: false, StorageEncrypted: true });
    for (const [, store] of all('AWS::ElastiCache::ReplicationGroup')) expect(store).toMatchObject({ TransitEncryptionEnabled: true, AtRestEncryptionEnabled: true });
    const routed = all('AWS::EC2::SubnetRouteTableAssociation').map(([, association]) => association['SubnetId']);
    expect(routed).toEqual(['AlbSubnetA', 'AlbSubnetB', 'TaskSubnetA', 'TaskSubnetB']);
  });

  it('AC-2: a deploy never runs two tasks of one service at once', () => {
    const services = all('AWS::ECS::Service');
    expect(services).toHaveLength(3);
    for (const [, service] of services) {
      expect(service).toMatchObject({
        DesiredCount: 1,
        AvailabilityZoneRebalancing: 'DISABLED',
        DeploymentConfiguration: { MinimumHealthyPercent: 0, MaximumPercent: 100, DeploymentCircuitBreaker: { Enable: true, Rollback: true } },
      });
    }
  });
});

describe('test-req-2602-templates: settings match', () => {
  let folder = '';
  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'templates-'));
    const { cert, key } = makeCertificate();
    writeFileSync(join(folder, 'cert.pem'), cert);
    writeFileSync(join(folder, 'key.pem'), key);
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  const TOKEN = (letter: string) => letter.repeat(40);
  const SECRETS: Record<string, string> = {
    CORE_API_KEYS: TOKEN('a'),
    CORE_API_PARTNER_KEYS: `app_1:${TOKEN('b')}`,
    SVIX_AUTH_TOKEN: TOKEN('c'),
    PORTAL_OPERATOR_TOKEN: TOKEN('d'),
    RECEIVER_SIGNING_SECRET: `whsec_${Buffer.alloc(24, 1).toString('base64')}`,
    RECEIVER_READ_TOKEN: TOKEN('e'),
    BFF_SIGN_IN_TOKEN: TOKEN('f'),
    RECEIVER_AUTH_TOKEN: TOKEN('g'),
    RECEIVER_API_KEY: TOKEN('h'),
    RECEIVER_BASIC_PASSWORD: TOKEN('i'),
  };
  const limits = (env: Env) => {
    limitSetting('RATE_LIMIT_PER_MINUTE', env['RATE_LIMIT_PER_MINUTE'], 1);
    trustedProxySetting('TRUSTED_PROXY_ADDRESSES', env['TRUSTED_PROXY_ADDRESSES']);
  };
  /** What `src/server.ts` of each service reads at its start. */
  const LOADERS: Record<string, (env: Env) => unknown> = {
    'core-api': (env) => {
      if (!env['CORE_API_KEYS']) throw new Error('CORE_API_KEYS is not set.');
      parsePartnerKeys(env['CORE_API_PARTNER_KEYS']);
      loadPublisherSettings(env);
      limits(env);
      return loadServerSettings(env);
    },
    'webhook-dispatcher': (env) => loadDispatcherSettings(env as NodeJS.ProcessEnv),
    'partner-portal': (env) => (limits(env), loadPortalSettings(env as NodeJS.ProcessEnv)),
    'partner-receiver': (env) => (limits(env), loadReceiverSettings(env)),
    'partner-bff': (env) => (limits(env), loadBffSettings(env)),
    'partner-site': loadSiteSettings,
  };
  const start = (from: typeof containers, service: string) => {
    const container = from.find(({ name }) => name === service);
    if (container === undefined) throw new Error(`No container runs ${service}.`);
    const env: Env = { ...container.env };
    for (const key of Object.keys(container.secrets)) env[key] = SECRETS[key];
    if (env['TLS_CERT_FILE']) Object.assign(env, { TLS_CERT_FILE: join(folder, 'cert.pem'), TLS_KEY_FILE: join(folder, 'key.pem') });
    const read = new Set<string>();
    const watched = new Proxy(env, { get: (target, key: string) => (read.add(key), target[key]) });
    LOADERS[service]?.(watched);
    tlsSettings(watched, watched['HOST'] ?? '');
    loadTracingSettings(watched);
    // Node and the AWS client read these two themselves.
    return Object.keys(env).filter((key) => !read.has(key) && !['NODE_EXTRA_CA_CERTS', 'AWS_REGION'].includes(key));
  };

  it.each([...SERVICES])('AC-3: %s starts with its settings, and reads each one', (service) => {
    // The receiver reads the user name for the basic type only.
    const unread = start(containers, service);
    expect(unread).toEqual(service === 'partner-receiver' ? ['RECEIVER_BASIC_USERNAME'] : []);
  });

  it.each(['none', 'bearer', 'apiKey', 'basic'])('AC-3: the receiver starts with the auth type %s', (AuthType) => {
    const stack = guideStacks('0.25.0', {}, { AuthType }).partner;
    const own = tasksOf(stack).flatMap((task) => task.containers);
    expect(() => start(own, 'partner-receiver')).not.toThrow();
  });

  it('AC-3: with no partner key yet, core-api gets no such setting', () => {
    const [api] = tasksOf(guideStacks('0.25.0').system).flatMap((task) => task.containers.filter(({ name }) => name === 'core-api'));
    expect(Object.keys(api?.secrets ?? {})).toEqual(['CORE_API_KEYS']);
  });

  it('AC-3: each port agrees from the container to the balancer', () => {
    const groups = Object.fromEntries(all('AWS::ElasticLoadBalancingV2::TargetGroup'));
    const forwarded = all('AWS::ElasticLoadBalancingV2::ListenerRule').flatMap(([, rule]) => maps(rule['Actions']).map((action) => action['TargetGroupArn']));
    const used: Json[] = [];
    for (const [id, service] of all('AWS::ECS::Service')) {
      const task = tasks.find((one) => one.id === service['TaskDefinition']);
      const own = task?.containers.flatMap(({ env }) => (env['PORT'] === undefined ? [] : [env['PORT']])) ?? [];
      expect(new Set(own).size, id).toBe(own.length);
      const targets = maps(service['LoadBalancers']);
      for (const { ContainerName, ContainerPort, TargetGroupArn } of targets) {
        const container = task?.containers.find(({ name }) => name === ContainerName);
        expect(container?.ports).toEqual([ContainerPort]);
        expect(container?.env['PORT']).toBe(String(ContainerPort));
        expect(container?.env['HOST']).toBe('0.0.0.0');
        expect(groups[String(TargetGroupArn)]).toMatchObject({ Port: ContainerPort, Protocol: 'HTTPS', HealthCheckPath: '/health' });
        used.push(TargetGroupArn);
      }
      const network = (service['NetworkConfiguration'] as JsonMap)['AwsvpcConfiguration'] as JsonMap;
      const [groupId] = network['SecurityGroups'] as string[];
      const rules = all('AWS::EC2::SecurityGroup').find(([name]) => `${name}.GroupId` === groupId)?.[1];
      expect(maps(rules?.['SecurityGroupIngress']).map((rule) => rule['FromPort'])).toEqual(targets.map((target) => target['ContainerPort']));
      const open = task?.containers.filter(({ env }) => env['HOST'] === '0.0.0.0').map(({ name }) => name);
      expect(open).toEqual(targets.map((target) => target['ContainerName']));
    }
    expect(used.sort()).toEqual(forwarded.sort());
  });

  it('AC-3: each image has a repository, and each service has a container', () => {
    const [address] = Object.values(registry.exports());
    const repositories = registry.resources('AWS::ECR::Repository').map(([, one]) => `000000000000.dkr.ecr.eu-west-2.amazonaws.com/${String(one['RepositoryName'])}`);
    const pulled = new Set(containers.map(({ image }) => image.slice(0, image.lastIndexOf(':'))));
    expect([...pulled].sort()).toEqual([...repositories].sort());
    for (const repository of repositories) expect(repository.startsWith(`${address}/`)).toBe(true);
    for (const service of SERVICES) expect(containers.map(({ name }) => name)).toContain(service);
  });

  it('AC-3: the collector config is cloudwatch.yaml, on loopback and with no health checks', () => {
    const [config] = system.resources('AWS::SSM::Parameter');
    const file = readFileSync(new URL('../../../tracing/collector/cloudwatch.yaml', import.meta.url), 'utf8');
    const expected = parse(file.replace('0.0.0.0:4318', '127.0.0.1:4318').replace('[batch]', '[filter, batch]')) as { processors: object };
    const filter = { error_mode: 'ignore', traces: { span: ['attributes["http.route"] == "/health"'] } };
    expect(parse(String(config?.[1]['Value']))).toEqual({ ...expected, processors: { ...expected.processors, filter } });
  });

  it('AC-3: a partner can not take the name of a system host', () => {
    const passes = (PartnerName: string) => guideStacks('0.25.0', {}, { PartnerName }).partner.passesRules();
    expect(['acme', 'api', 'portal'].map(passes)).toEqual([true, false, false]);
  });

  it('AC-3: two partners take different rules, and no partner takes a system rule', () => {
    const priorities = [system, partner, guideStacks('0.25.0', {}, { Slot: '2', PartnerName: 'globex' }).partner].flatMap((stack) =>
      stack.resources('AWS::ElasticLoadBalancingV2::ListenerRule').map(([, rule]) => Number(rule['Priority'])),
    );
    expect(new Set(priorities).size).toBe(8);
  });
});
