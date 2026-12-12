import { describe, expect, it } from 'vitest';

describe('u1-scaffold: workspace dependencies', () => {
  it('resolves the Svix SDK, the SQS client, and api-events', async () => {
    const svix = await import('svix');
    const sqs = await import('@aws-sdk/client-sqs');
    const events = await import('@svix-webhooks-experiment/api-events');
    expect(typeof svix.Svix).toBe('function');
    expect(typeof sqs.SQSClient).toBe('function');
    expect(events.EVENT_TYPES).toHaveLength(11);
  });
});
