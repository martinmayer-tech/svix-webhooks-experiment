// REGRESSION-CANDIDATE: covers the 11 event schemas and validateEvent, tagged for human review
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, validateEvent } from '../../src/index.js';

const SCHEMAS_DIR = fileURLToPath(new URL('../../schemas/', import.meta.url));
const SCHEMA_SUFFIX = '.schema.json';

const EXPECTED_EVENT_TYPES = [
  'product.created',
  'product.updated',
  'product.deleted',
  'category.created',
  'category.updated',
  'category.deleted',
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'order.created',
  'order.status-changed',
];

const EXTRA_FIELD = 'unexpectedField';

const PRODUCT_ID = '3f1c9a52-7d4e-4b8a-9c21-5e6f7a8b9c0d';
const CATEGORY_ID = '8a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const CUSTOMER_ID = 'b7c8d9e0-f1a2-4b3c-8d4e-5f6a7b8c9d0e';
const ORDER_ID = 'c1d2e3f4-a5b6-4c7d-9e8f-0a1b2c3d4e5f';
const CREATED_AT = '2026-12-08T09:15:00.000Z';
const UPDATED_AT = '2026-12-08T10:30:00.000Z';

const product = {
  id: PRODUCT_ID,
  name: 'Rye sourdough loaf',
  description: 'A dense rye loaf baked each morning.',
  sku: 'RYE-LOAF-800',
  price: { amount: 450, currency: 'GBP' },
  categoryId: CATEGORY_ID,
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
};

const category = {
  id: CATEGORY_ID,
  name: 'Bread',
  slug: 'bread',
  description: 'Loaves and rolls.',
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
};

const customer = {
  id: CUSTOMER_ID,
  partnerId: 'app_2test',
  name: 'Aino Virtanen',
  email: 'aino@example.com',
  phone: '+358401234567',
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
};

const order = {
  id: ORDER_ID,
  partnerId: 'app_2test',
  customerId: CUSTOMER_ID,
  status: 'paid',
  lines: [
    {
      productId: PRODUCT_ID,
      name: 'Rye sourdough loaf',
      quantity: 2,
      unitPrice: { amount: 450, currency: 'GBP' },
      lineTotal: { amount: 900, currency: 'GBP' },
    },
  ],
  total: { amount: 900, currency: 'GBP' },
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
};

const EVENT_DATA: Record<string, Record<string, unknown>> = {
  'product.created': product,
  'product.updated': product,
  'product.deleted': { id: PRODUCT_ID },
  'category.created': category,
  'category.updated': category,
  'category.deleted': { id: CATEGORY_ID },
  'customer.created': customer,
  'customer.updated': customer,
  'customer.deleted': { id: CUSTOMER_ID },
  'order.created': { ...order, status: 'pending' },
  'order.status-changed': { order, previousStatus: 'pending', status: 'paid' },
};

function sampleEvent(type: string, data: Record<string, unknown>): Record<string, unknown> {
  return {
    id: '0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f',
    type,
    ...(/^(customer|order)\./.test(type) ? { partnerId: 'app_2test' } : {}),
    occurredAt: UPDATED_AT,
    data,
  };
}

function schemaTypesOnDisk(): string[] {
  return readdirSync(SCHEMAS_DIR)
    .filter((file) => file.endsWith(SCHEMA_SUFFIX))
    .map((file) => file.slice(0, -SCHEMA_SUFFIX.length));
}

describe('req-001-event-schemas: one JSON Schema per event type and a validator', () => {
  it('AC-1: EVENT_TYPES and the schemas folder hold the same 11 types, and Ajv compiles each schema', () => {
    expect([...EVENT_TYPES].sort()).toEqual([...EXPECTED_EVENT_TYPES].sort());
    expect(schemaTypesOnDisk().sort()).toEqual([...EXPECTED_EVENT_TYPES].sort());

    for (const type of EXPECTED_EVENT_TYPES) {
      const ajv = new Ajv2020.default({ strict: true, allErrors: true });
      addFormats.default(ajv);
      const schema: unknown = JSON.parse(
        readFileSync(`${SCHEMAS_DIR}${type}${SCHEMA_SUFFIX}`, 'utf8'),
      );
      expect(() => ajv.compile(schema as object), `schema for ${type}`).not.toThrow();
    }
  });

  it('AC-2: each sample event is valid, and a copy with an extra data field is invalid and names the field', () => {
    expect(Object.keys(EVENT_DATA).sort()).toEqual([...EXPECTED_EVENT_TYPES].sort());

    for (const [type, data] of Object.entries(EVENT_DATA)) {
      const valid = validateEvent(sampleEvent(type, data));
      expect(valid, `sample ${type}`).toEqual({ valid: true });

      const invalid = validateEvent(sampleEvent(type, { ...data, [EXTRA_FIELD]: 'surprise' }));
      expect(invalid.valid, `copy of ${type} with an extra data field`).toBe(false);
      const errors = invalid.valid ? [] : invalid.errors;
      expect(
        errors.some((error) => error.includes(EXTRA_FIELD)),
        `errors for ${type} name ${EXTRA_FIELD}: ${JSON.stringify(errors)}`,
      ).toBe(true);
    }
  });

  it('AC-3: an event with the unknown type product.archived is invalid', () => {
    const result = validateEvent(sampleEvent('product.archived', product));
    expect(result.valid).toBe(false);
  });
});
