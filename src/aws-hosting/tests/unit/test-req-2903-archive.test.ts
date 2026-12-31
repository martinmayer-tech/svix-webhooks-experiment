// REQ-2903: the bus keeps each core-api event for 14 days, and the operations guide replays it (ADR-0069).
import { describe, expect, it } from 'vitest';
import { blocksOf, operations } from '../guide.js';
import { guideStacks } from '../stack.js';

const { system } = guideStacks('0.28.0');

describe('test-req-2903-archive', () => {
  it('AC-1: the archive holds the events of the dispatch rule for as long as the dead-letter queue', () => {
    const [[, archive] = [], ...others] = system.resources('AWS::Events::Archive');
    expect(others).toEqual([]);
    expect(archive).toMatchObject({ SourceArn: 'EventBus.Arn', RetentionDays: 14 });
    const [[, rule] = []] = system.resources('AWS::Events::Rule');
    expect(archive?.['EventPattern']).toEqual(rule?.['EventPattern']);
    const kept = system.resources('AWS::SQS::Queue').map(([, queue]) => queue['MessageRetentionPeriod']);
    expect(kept).toEqual([1209600, 1209600]);
  });

  it('AC-1: the three addresses of the replay name the archive, the bus, and the dispatch rule', () => {
    const outputs = system.template.Outputs ?? {};
    const named = blocksOf(operations).filter(({ heading }) => heading === 'Replay a period').flatMap(({ code }) => [...code.matchAll(/OutputKey=='(\w+)'/g)].map(([, name = '']) => name));
    expect(named.map((name) => system.resolve(outputs[name]?.Value))).toEqual(['EventArchive.Arn', 'EventBus.Arn', 'EventRule.Arn']);
  });

  it('AC-1: a fault of the queue store reaches the operator by email', () => {
    const [[, store] = []] = system.resources('AWS::ElastiCache::ReplicationGroup');
    expect(store).toMatchObject({ NotificationTopicArn: 'AlarmTopic' });
  });
});
