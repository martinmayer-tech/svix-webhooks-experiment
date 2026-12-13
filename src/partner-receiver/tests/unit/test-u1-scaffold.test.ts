import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('u1-scaffold: receiver workspace dependencies and contract', () => {
  it('resolves the Svix Webhook class and api-events, and the contract holds the receiver routes', async () => {
    const svix = await import('svix');
    const events = await import('@svix-webhooks-experiment/api-events');
    expect(typeof svix.Webhook).toBe('function');
    expect(typeof events.validateEvent).toBe('function');
    const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
    expect(contract['x-service']).toBe('partner-receiver');
    expect(Object.keys(contract.paths).sort()).toEqual(['/health', '/openapi.yaml', '/v1/events', '/v1/events/{id}', '/webhooks']);
  });
});
