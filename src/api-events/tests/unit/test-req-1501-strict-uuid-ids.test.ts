// REGRESSION-CANDIDATE: covers the strict uuid format of validateEvent, tagged for human review
import { describe, expect, it } from 'vitest';
import { validateEvent } from '../../src/index.js';

const EVENT_ID = '0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f';
const PRODUCT_ID = '3f1c9a52-7d4e-4b8a-9c21-5e6f7a8b9c0d';
const UUID_ERROR = 'must match format "uuid"';

function productCreated(id: string, productId: string): Record<string, unknown> {
  return {
    id,
    type: 'product.created',
    occurredAt: '2026-12-08T10:30:00.000Z',
    data: {
      id: productId,
      name: 'Rye sourdough loaf',
      description: 'A dense rye loaf baked each morning.',
      sku: 'RYE-LOAF-800',
      price: { amount: 450, currency: 'GBP' },
      categoryId: '8a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      createdAt: '2026-12-08T09:15:00.000Z',
      updatedAt: '2026-12-08T10:30:00.000Z',
    },
  };
}

describe('req-1501-strict-uuid-ids: validateEvent accepts only a plain 36-character UUID', () => {
  it('AC-3: a urn:uuid: prefix on the event id is invalid and the error names /id', () => {
    expect(validateEvent(productCreated(`urn:uuid:${EVENT_ID}`, PRODUCT_ID))).toEqual({
      valid: false,
      errors: [`/id ${UUID_ERROR}`],
    });
  });

  it('AC-3: a urn:uuid: prefix on data.id is invalid and the error names /data/id', () => {
    expect(validateEvent(productCreated(EVENT_ID, `urn:uuid:${PRODUCT_ID}`))).toEqual({
      valid: false,
      errors: [`/data/id ${UUID_ERROR}`],
    });
  });

  it('AC-3: the unchanged event is valid in lower case and in upper case', () => {
    expect(validateEvent(productCreated(EVENT_ID, PRODUCT_ID))).toEqual({ valid: true });
    expect(
      validateEvent(productCreated(EVENT_ID.toUpperCase(), PRODUCT_ID.toUpperCase())),
    ).toEqual({ valid: true });
  });
});
