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

  it('S-004: the validator refuses an envelope that names another partner than its record', () => {
    const stamp = '2026-12-31T09:00:00.000Z';
    const times = { createdAt: stamp, updatedAt: stamp };
    const customer = (partnerId: string) => ({ id: ID, partnerId, name: 'Ann', email: 'ann@example.com', ...times });
    const money = { amount: 1, currency: 'GBP' };
    const line = { productId: ID, name: 'Tea', quantity: 1, unitPrice: money, lineTotal: money };
    const order = (partnerId: string) => ({ id: ID, partnerId, customerId: ID, status: 'paid', lines: [line], total: money, ...times });
    const bodies: [string, (partnerId: string) => object][] = [
      ['customer.created', customer],
      ['customer.updated', customer],
      ['order.created', order],
      ['order.status-changed', (partnerId) => ({ order: order(partnerId), previousStatus: 'pending', status: 'paid' })],
    ];
    for (const [type, data] of bodies) {
      expect(validateEvent(deleted(type, { partnerId: 'app_1', data: data('app_1') })), type).toEqual({ valid: true });
      expect(validateEvent(deleted(type, { partnerId: 'app_1', data: data('app_2') })), type).toEqual({
        valid: false,
        errors: ['/partnerId must equal the partnerId of the record'],
      });
    }
  });
});
