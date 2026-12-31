# api-events: interface contract

The contract is the JSON Schema files in `../schemas/` and the exports of `../src/index.ts` (ADR-0009). The library has no HTTP interface.

## Event envelope

Every event `Detail` holds these fields. Both the envelope and `data` set `additionalProperties: false`.

| Field | Type | Meaning |
|-------|------|---------|
| `id` | Plain UUID string | A new value for each event. Consumers drop a repeat by `id` |
| `type` | string | The event type. Each schema fixes it with `const` |
| `partnerId` | string of the form `^app_[A-Za-z0-9]{1,64}$` | The partner of the record. The five customer and order types require it, and the other six refuse it (ADR-0053) |
| `occurredAt` | date-time string | The time of the write |
| `data` | object | The payload of the type |

`core-api` sends each event to EventBridge with `Source` `core-api` and `DetailType` equal to `type`.

## Event types

| Event type | `data` |
|------------|--------|
| `product.created` | The product |
| `product.updated` | The product |
| `product.deleted` | `{ id }` |
| `category.created` | The category |
| `category.updated` | The category |
| `category.deleted` | `{ id }` |
| `customer.created` | The customer |
| `customer.updated` | The customer |
| `customer.deleted` | `{ id }` |
| `order.created` | The order |
| `order.status-changed` | `{ order, previousStatus, status }` |

A resource in `data` has the shape that `src/core-api/openapi.yaml` gives it.

## Examples

Each schema holds one entry in `examples`. Svix sends it when a partner asks for a test event (ADR-0056). It uses the event id `00000000-0000-4000-8000-000000000000`, names that start with `Example`, and the partner id `app_example`.

## Exports

| Export | Meaning |
|--------|---------|
| `EVENT_TYPES` | The 11 type strings as a read-only tuple, in the order of the event types table |
| `OWNED_EVENT_TYPES`, `OwnedEventType` | The five customer and order types, whose events belong to one partner |
| `isOwnedEventType(type)` | True for one of those five types |
| `EventType` | The union of the 11 type strings |
| `ApiEvent` | The union of the 11 event interfaces |
| One interface per event | For example `OrderCreatedEvent` |
| `Product`, `Category`, `Customer`, `Order`, `OrderLine`, `Money`, `OrderStatus` | The resource shapes |
| `DeletedData`, `OrderStatusChangedData` | The `data` shapes of the delete and status events |
| `validateEvent(detail)` | Returns `{ valid: true }` or `{ valid: false, errors }` |
| `loadSchema(type)` | Reads the schema for one type from `SCHEMAS_DIR` |
| `SCHEMAS_DIR` | The absolute path of the `schemas/` folder |

## Validation

`validateEvent` takes a value of any shape.

- A value that isn't an object returns `/ must be an object`.
- An unknown `type` returns an error that lists the 11 types.
- An extra field returns an error that names the field path and the property.
- Each id must be a plain UUID: 36 characters of hex digits in either case, and four hyphens. A `urn:uuid:` prefix returns an error that names the path, such as `/data/id` (ADR-0043, REQ-1501).
- An envelope `partnerId` that differs from the one in its record returns `/partnerId must equal the partnerId of the record` (ADR-0053).
- Each schema compiles on first use and stays in a cache.
