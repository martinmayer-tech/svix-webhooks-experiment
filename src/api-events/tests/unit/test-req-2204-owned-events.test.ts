import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, isOwnedEventType, loadSchema, OWNED_EVENT_TYPES, validateEvent } from '../../src/index.js';

const ID = '3f1c9a52-7d4e-4b8a-9c21-5e6f7a8b9c0d';
const deleted = (type: string, extra: object = {}) => ({ id: ID, type, occurredAt: '2026-12-31T09:00:00.000Z', data: { id: ID }, ...extra });

describe('req-2204-owned-events: a customer or order event names its partner', () => {
  it('AC-1: the five customer and order types are owned, and only their schemas require partnerId', () => {
    expect(OWNED_EVENT_TYPES).toEqual(EVENT_TYPES.filter((type) => /^(customer|order)\./.test(type)));
    for (const type of EVENT_TYPES) {
      const schema = loadSchema(type) as { required: string[]; properties: object };
      expect(schema.required.includes('partnerId'), type).toBe(isOwnedEventType(type));
      expect('partnerId' in schema.properties, type).toBe(isOwnedEventType(type));
    }
  });

  it('AC-1: the validator refuses an owned event with no partner, and a catalogue event with one', () => {
    expect(validateEvent(deleted('customer.deleted', { partnerId: 'app_2first' }))).toEqual({ valid: true });
    expect(validateEvent(deleted('customer.deleted')).valid).toBe(false);
    expect(validateEvent(deleted('product.deleted')).valid).toBe(true);
    expect(validateEvent(deleted('product.deleted', { partnerId: 'app_2first' })).valid).toBe(false);
  });

  it.each(['', 'partner-1', 'app_', 'app_a b', `app_${'a'.repeat(65)}`, 7, null])(
    'AC-1: the validator refuses the partner id %j',
    (partnerId) => {
      expect(validateEvent(deleted('customer.deleted', { partnerId })).valid).toBe(false);
    },
  );
});
