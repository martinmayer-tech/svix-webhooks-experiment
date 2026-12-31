// REQ-2703: the operations guide has one section for each alarm, and each link in it leads somewhere.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blocksOf, guide, operations } from '../guide.js';
import { guideStacks } from '../stack.js';

const { system, partner } = guideStacks('0.26.0');
const [, sections = ''] = /## Act on an alarm\n([\s\S]*?)\n## /.exec(operations) ?? [];
const headings = [...sections.matchAll(/^### (.+)$/gm)].map(([, name]) => name);

describe('test-req-2703-operations-guide', () => {
  it('AC-3: each alarm has a section, and each section has an alarm', () => {
    const names = [system, partner].flatMap((stack) => stack.resources('AWS::CloudWatch::Alarm').map(([, alarm]) => String(alarm['AlarmName']).replace(`${stack.name}-`, '')));
    expect([...headings].sort()).toEqual(names.sort());
  });

  it('AC-3: each message in a repair table counts as a lost event', () => {
    const [[, filter] = []] = system.resources('AWS::Logs::MetricFilter').filter(([id]) => id === 'LostEventsFilter');
    const [, lostEvents = ''] = /### lost-events\n([\s\S]*?)\n### /.exec(sections) ?? [];
    const named = [...lostEvents.matchAll(/^\| `([^`]+)` \|/gm)].map(([, message = '']) => message);
    expect(named.length).toBeGreaterThan(4);
    const known = [...String(filter?.['FilterPattern']).matchAll(/"([^"]+)"/g)].map(([, message = '']) => message.replace('*', ''));
    for (const message of named) expect(known.some((start) => message.startsWith(start)), message).toBe(true);
    for (const start of known) expect(named.some((message) => message.startsWith(start)), start).toBe(true);
  });

  it('REQ-2901: the dead-letters table names each reason that the dispatcher gives for a kept event', () => {
    const consumer = readFileSync(new URL('../../../webhook-dispatcher/src/consumer.ts', import.meta.url), 'utf8');
    const named = [...sections.matchAll(/^ +\| `(.+), message kept for retry` \|/gm)].map(([, message = '']) => message);
    expect(named).toHaveLength(3);
    for (const message of named) expect(consumer).toContain(message);
  });

  it('AC-3: each link inside the two guides leads to a heading', () => {
    const anchors = (text: string) => [...text.matchAll(/^##+ (.+)$/gm)].map(([, name = '']) => name.toLowerCase().replaceAll(' ', '-'));
    for (const text of [guide, operations]) for (const [, anchor] of text.matchAll(/\]\(#([^)]+)\)/g)) expect(anchors(text)).toContain(anchor);
    for (const [, anchor] of guide.matchAll(/\]\(operations-guide\.md#([^)]+)\)/g)) expect(anchors(operations)).toContain(anchor);
  });

  it('AC-1: the two queue addresses of the redrive name the right queues', () => {
    const outputs = system.template.Outputs as unknown as Record<string, { Value: unknown }>;
    expect(JSON.stringify([outputs['DeadLetterQueueArn']?.Value, outputs['DispatchQueueArn']?.Value])).toMatch(/DeadLetterQueue.*EventQueue/);
  });

  it('AC-1: the list of stuck events prints no customer data', () => {
    const list = blocksOf(operations).find(({ heading, code }) => heading === 'Send stuck events back' && code.includes('receive-message'));
    expect(list?.code).toContain('[$m, (.time? // "-"), (.detail.id? // "-"), (.detail.type? // "-"), (.detail.partnerId? // "every partner")]');
  });
});
