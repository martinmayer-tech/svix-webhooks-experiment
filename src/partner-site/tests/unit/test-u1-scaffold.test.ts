import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('u1-scaffold: site workspace dependencies and contract', () => {
  it('resolves Fastify and api-events, and the contract holds the site routes', async () => {
    const fastify = await import('fastify');
    const events = await import('@svix-webhooks-experiment/api-events');
    expect(typeof fastify.default).toBe('function');
    expect(events.EVENT_TYPES).toHaveLength(11);
    const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
    expect(contract['x-service']).toBe('partner-site');
    expect(Object.keys(contract.paths).sort()).toEqual(['/', '/app.js', '/config.json', '/health', '/openapi.yaml']);
  });
});
