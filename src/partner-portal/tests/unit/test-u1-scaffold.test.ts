import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('u1-scaffold: workspace dependencies and contract', () => {
  it('resolves the Svix SDK and api-events, and the contract lists the 11 types', async () => {
    const svix = await import('svix');
    const events = await import('@svix-webhooks-experiment/api-events');
    expect(typeof svix.Svix).toBe('function');
    expect(events.EVENT_TYPES).toHaveLength(11);
    const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
    expect(contract.components.schemas.EventTypeName.enum).toEqual([...events.EVENT_TYPES]);
  });
});
