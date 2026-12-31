import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, isOwnedEventType, loadSchema, validateEvent } from '../../src/index.js';

describe('req-2304-test-event: each event schema holds one example', () => {
  it.each(EVENT_TYPES)('AC-1: the example of %s passes its own schema and marks itself as an example', (type) => {
    const { examples } = loadSchema(type) as { examples?: Record<string, unknown>[] };
    expect(examples).toHaveLength(1);
    const example = examples?.[0] ?? {};
    expect(validateEvent(example)).toEqual({ valid: true });
    expect(example['type']).toBe(type);
    expect(example['id']).toBe('00000000-0000-4000-8000-000000000000');
    expect(example['partnerId']).toBe(isOwnedEventType(type) ? 'app_example' : undefined);
  });
});
