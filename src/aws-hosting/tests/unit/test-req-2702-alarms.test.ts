// REQ-2702: each alarm watches something that exists, and each log filter names a message that a service writes.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { count, logMetrics } from '../log-metrics.js';
import { guideStacks, maps, type JsonMap } from '../stack.js';

const { system, partner } = guideStacks('0.26.0');
const metrics = logMetrics(system);
const alarms = [system, partner].flatMap((stack) => stack.resources('AWS::CloudWatch::Alarm').map(([id, alarm]) => ({ id, stack, alarm })));

/** The dimensions that AWS puts on each metric, by namespace. */
const DIMENSIONS: Record<string, Record<string, string[]>> = {
  'AWS/SQS': { ApproximateNumberOfMessagesVisible: ['QueueName'], ApproximateAgeOfOldestMessage: ['QueueName'] },
  'AWS/ApplicationELB': {
    HealthyHostCount: ['LoadBalancer', 'TargetGroup'],
    TargetResponseTime: ['LoadBalancer', 'TargetGroup'],
    HTTPCode_Target_5XX_Count: ['LoadBalancer'],
    HTTPCode_Target_4XX_Count: ['LoadBalancer'],
    HTTPCode_ELB_5XX_Count: ['LoadBalancer'],
    RequestCount: ['LoadBalancer'],
  },
  'AWS/RDS': { FreeStorageSpace: ['DBInstanceIdentifier'], CPUUtilization: ['DBInstanceIdentifier'] },
  'AWS/ElastiCache': { DatabaseMemoryUsagePercentage: ['CacheClusterId'] },
  'AWS/ECS': { CPUUtilization: ['ClusterName', 'ServiceName'], MemoryUtilization: ['ClusterName', 'ServiceName'] },
  webhooks: Object.fromEntries(metrics.map(({ name }) => [name, []])),
};

/** The error messages in the source of one service folder. A number in a message becomes 5. */
function errorMessages(folder: string): string[] {
  const root = fileURLToPath(new URL(`../../../${folder}`, import.meta.url));
  const source = readdirSync(root).filter((name) => name.endsWith('.ts')).map((name) => readFileSync(join(root, name), 'utf8')).join('\n');
  const calls = source.matchAll(/\.(?:error|warn)\(([\s\S]*?)\);\n/g);
  return [...calls].flatMap(([, call = '']) => {
    const text = /(?:^|, |\s)(['`])((?:(?!\1).)+)\1,?\s*$/.exec(call)?.[2];
    return text === undefined ? [] : [text.replaceAll(/\$\{[^}]+\}/g, '5')];
  });
}
// The collector v0.51.0 writes this line when AWS X-Ray does not take its traces.
const COLLECTOR_FAULT = 'Sender failed';
// Svix v1.105.0 writes this line when Valkey does not answer, or came back empty.
const SVIX_QUEUE_FAULT = 'Error receiving task';
const messages = [...['core-api/src/events', 'webhook-dispatcher/src', 'tracing/src'].flatMap(errorMessages), COLLECTOR_FAULT, SVIX_QUEUE_FAULT];
const countOf = (msg: string) => count(metrics, JSON.stringify({ level: 50, msg }));

describe('test-req-2702-alarms', () => {
  it('AC-1: each alarm watches a metric that AWS or a log filter makes, and emails its start and its end', () => {
    expect(alarms.length).toBeGreaterThan(10);
    const topics = new Set([...system.resources('AWS::SNS::Topic').map(([id]) => id)]);
    expect(system.resources('AWS::SNS::Topic')[0]?.[1]).toMatchObject({ Subscription: [{ Protocol: 'email', Endpoint: 'operator@example.com' }] });
    for (const { id, alarm } of alarms) {
      const known = DIMENSIONS[String(alarm['Namespace'])]?.[String(alarm['MetricName'])];
      expect(maps(alarm['Dimensions']).map(({ Name }) => Name), id).toEqual(known);
      for (const actions of [alarm['AlarmActions'], alarm['OKActions']]) {
        expect(actions, id).toHaveLength(1);
        expect(topics, id).toContain((actions as string[])[0]);
      }
      expect(alarm['AlarmDescription'], id).toMatch(/\. See docs\/operations-guide\.md\.$/);
    }
  });

  it('AC-1: each dimension names a resource of its own stack or of the system', () => {
    for (const { id, stack, alarm } of alarms) {
      for (const { Value } of maps(alarm['Dimensions'])) {
        const [resource = ''] = String(Value).replace(/-001$/, '').split('.');
        expect([...Object.keys(stack.template.Resources), 'Balancer'], id).toContain(resource);
      }
    }
  });

  it('AC-1: a lost event raises an alarm at once, and a missing service counts as down', () => {
    const byName = Object.fromEntries(alarms.map(({ alarm }) => [String(alarm['AlarmName']), alarm]));
    expect(byName['webhooks-lost-events']).toMatchObject({ Threshold: 1, Period: 60, EvaluationPeriods: 1 });
    for (const name of ['webhooks-api-down', 'webhooks-hub-down', 'webhooks-acme-partner-down']) {
      expect(byName[name], name).toMatchObject({ Threshold: 1, ComparisonOperator: 'LessThanThreshold', TreatMissingData: 'breaching' });
    }
    // Amazon SQS returns an event for about 10 minutes, so this alarm comes before the last try.
    expect(byName['webhooks-failed-events']).toMatchObject({ MetricName: 'EventsFailed', Threshold: 1, Period: 60, EvaluationPeriods: 3 });
  });

  it('AC-1: a first deploy creates each service before the alarm that watches it', () => {
    const needs = Object.fromEntries([system, partner].flatMap((stack) => Object.entries(stack.template.Resources)).map(([id, resource]) => [id, (resource as { DependsOn?: unknown }).DependsOn]));
    expect(needs).toMatchObject({ ApiDownAlarm: 'ApiService', HubDownAlarm: 'HubService', PartnerDownAlarm: 'PartnerService' });
  });

  it('AC-2: each filter names a message that a service writes', () => {
    for (const { name, messages: wanted } of metrics.filter(({ name }) => !name.startsWith('Events'))) {
      for (const message of wanted) {
        const start = message.replace(/\*$/, '');
        expect(messages.some((text) => (message.endsWith('*') ? text.startsWith(start) : text === start)), `${name}: ${message}`).toBe(true);
      }
    }
  });

  it('AC-2: each message about a lost event counts', () => {
    const lost = messages.filter((text) => /dropped|events left|damaged/.test(text) && !/^Trace|kept in the file/.test(text));
    expect(lost.length).toBeGreaterThan(5);
    for (const text of lost) expect(countOf(text), text).toMatchObject({ LostEvents: 1, OutboxFaults: 0 });
    for (const text of messages.filter((one) => !lost.includes(one))) expect(countOf(text)['LostEvents'], text).toBe(0);
  });

  it('AC-2: the batch line gives the counts of sent and failed events', () => {
    const batch = JSON.stringify({ level: 30, received: 9, sent: 5, skipped: 1, failed: 2, invalid: 1, msg: 'dispatch batch' });
    expect(count(metrics, `${batch}\n${batch}\nnot json`)).toEqual({ LostEvents: 0, OutboxFaults: 0, QueueFaults: 0, LostTraces: 0, EventsSent: 10, EventsFailed: 4 });
    const lines = 'Trace export to http://127.0.0.1:4318 failed. Spans are dropped.\n2026-12-31T13:34:29.505Z\twarn\tbatchprocessor@v0.158.0/batch_processor.go:272\tSender failed\t{}';
    for (const stack of [system, partner]) expect(count(logMetrics(stack), lines)['LostTraces'], stack.name).toBe(2);
    expect(partner.resources('AWS::Logs::MetricFilter').map(([, filter]) => maps(filter['MetricTransformations'])[0]?.['MetricNamespace'])).toEqual(['webhooks']);
  });

  it('AC-3: the dashboard shows every alarm and every log metric, and reads metrics that exist', () => {
    const [[, dashboard] = []] = system.resources('AWS::CloudWatch::Dashboard');
    const { widgets } = JSON.parse(String(dashboard?.['DashboardBody'])) as { widgets: { type: string; x: number; y: number; width: number; height: number; properties: JsonMap }[] };
    const shown = widgets.filter(({ type }) => type === 'alarm').flatMap(({ properties }) => properties['alarms'] as string[]);
    expect(shown.sort()).toEqual(system.resources('AWS::CloudWatch::Alarm').map(([id]) => `${id}.Arn`).sort());

    const lines = widgets.filter(({ type }) => type === 'metric').flatMap(({ properties }) => properties['metrics'] as (string | JsonMap)[][]);
    for (const line of lines) {
      const [namespace, name, ...rest] = line.filter((part): part is string => typeof part === 'string');
      expect(rest.filter((_part, index) => index % 2 === 0), name).toEqual(DIMENSIONS[namespace ?? '']?.[name ?? '']);
    }
    for (const { name } of metrics) expect(lines.map(([, shownName]) => shownName)).toContain(name);

    const cells = widgets.flatMap(({ x, y, width, height }) => Array.from({ length: width * height }, (_, cell) => `${x + (cell % width)},${y + Math.floor(cell / width)}`));
    expect(new Set(cells).size).toBe(cells.length);
    expect(widgets.every(({ x, width }) => x + width <= 24)).toBe(true);
  });
});
