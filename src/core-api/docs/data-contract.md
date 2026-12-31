---
title: "Data Contract: Core API"
summary: "The shape of the data that core-api owns and holds in memory."
status: "active"
version: "0.21.0"
---
# Data Contract - Core API

**Skill:** [implement](../../../.claude/skills/ravintio-implement/SKILL.md)
**Component:** core-api
**Feature:** 0000063-partner-data-isolation
**Owner:** core-api
**Schema Version:** 0.21.0

> This file defines the data that `core-api` owns. Each store is an in-memory `Map` per resource (ADR-0004). The outbox is an in-memory queue (ADR-0010) with a copy in one local file (ADR-0048). The component holds no tables.

## Tables

### products (in-memory map)

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | UUID v4 string | no | `crypto.randomUUID()` | PK, map key |
| name | string | no | none | 1 to 200 characters |
| description | string | yes | none | up to 2000 characters |
| sku | string | yes | none | `^[A-Z0-9-]{1,40}$` |
| price.amount | integer | no | none | 0 to 9007199254740991, minor units (M-004) |
| price.currency | string | no | none | `^[A-Z]{3}$` |
| categoryId | UUID v4 string | yes | none | names a stored category (ADR-0008) |
| createdAt | ISO-8601 string | no | the time of create | set once |
| updatedAt | ISO-8601 string | no | the time of create | set on each update |

**Indexes:**
- The map key `id`. The list sorts by `createdAt`, then `id`.

**Relationships:**
- `categoryId` points at one category, or at none.

### categories (in-memory map)

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | UUID v4 string | no | `crypto.randomUUID()` | PK, map key |
| name | string | no | none | 1 to 200 characters |
| slug | string | no | none | `^[a-z0-9]+(-[a-z0-9]+)*$`, up to 80 characters, unique |
| description | string | yes | none | up to 2000 characters |
| createdAt | ISO-8601 string | no | the time of create | set once |
| updatedAt | ISO-8601 string | no | the time of create | set on each update |

**Relationships:**
- One category has many products. A delete with products returns 409 (ADR-0008).

### customers (in-memory map)

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | UUID v4 string | no | `crypto.randomUUID()` | PK, map key |
| partnerId | string | no | the partner of the key, or the operator names it | `^app_[A-Za-z0-9]{1,64}$`, set once (M-006) |
| name | string | no | none | 1 to 200 characters |
| email | string | no | none | email format, up to 254 characters, unique within one partner, ignoring case |
| phone | string | yes | none | E.164, `^\+[1-9][0-9]{6,14}$` |
| createdAt | ISO-8601 string | no | the time of create | set once |
| updatedAt | ISO-8601 string | no | the time of create | set on each update |

**Relationships:**
- One customer has many orders. A delete with orders returns 409 (ADR-0008).

**Classification:** confidential. The names and emails are fake, and the logs never hold them.

### orders (in-memory map)

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | UUID v4 string | no | `crypto.randomUUID()` | PK, map key |
| partnerId | string | no | the `partnerId` of the customer | `^app_[A-Za-z0-9]{1,64}$`, set once (M-006) |
| customerId | UUID v4 string | no | none | names a stored customer |
| status | string | no | `pending` | moves by the ADR-0007 table |
| lines | array | no | none | 1 to 100 lines |
| lines[].productId | UUID v4 string | no | none | named a stored product at create |
| lines[].name | string | no | the product name at create | snapshot |
| lines[].quantity | integer | no | none | 1 to 1000 |
| lines[].unitPrice | Money | no | the product price at create | snapshot. `amount` at most 9007199254740991 |
| lines[].lineTotal | Money | no | `unitPrice.amount` times `quantity` | derived |
| total | Money | no | the sum of `lineTotal` | one currency. `amount` at most 9007199254740991, which is `Number.MAX_SAFE_INTEGER` |
| createdAt | ISO-8601 string | no | the time of create | set once |
| updatedAt | ISO-8601 string | no | the time of create | set on each update |

**Relationships:**
- Each order belongs to one customer. Lines copy product data, so a product delete leaves orders intact.

### outbox (in-memory queue and local file)

| Field | Type | Nullable | Default | Constraints |
|-------|------|----------|---------|------------|
| event.id | UUID v4 string | no | `crypto.randomUUID()` | unique, the consumer's idempotency key |
| event.type | string | no | none | one of the 11 `EVENT_TYPES` of `api-events` |
| event.partnerId | string | yes | the `partnerId` of the record | set for customer and order events only |
| event.occurredAt | ISO-8601 string | no | the record write time: `createdAt` for a create, `updatedAt` for an update or status change, a time later than the record's `updatedAt` for a delete, so a delete sorts after every write to that record | set once |
| event.data | object | no | none | passes `validateEvent` for the event type |
| tries | integer | no | 0 | 0 to 5. The drainer adds 1 each time the bus refuses the entry in an answered call. The file does not hold it, so a restart sets it to 0 |

**Indexes:**
- None. The queue keeps write order. The drainer takes entries from the head, up to 10 entries and 262,144 counted bytes. A partial failure retries only the failed entries. A retried entry may arrive after later entries, because EventBridge keeps no order (ADR-0035).

**Limits:**
- At most 10,000 entries. A full outbox drops the oldest entry of the owner that holds the most, and logs its `id` and `type` at error level.
- An entry leaves the queue when `PutEvents` accepts it.
- An entry also leaves the queue when the bus refuses it for the fifth time. The drainer logs its `id` and `type` at error level.
- A call that fails as a whole uses up no try. An entry with an AWS fault code uses up none either (ADR-0048).

**File:**
- `EVENT_OUTBOX_FILE` names it. It is JSON Lines, and only its owner can read it (mode 0600).
- An add line holds `event` and `trace`, the X-Ray header of the publish span. A done line holds `done`, a list of ids that need no more work.
- `core-api` appends the add line before the route answers, with no disk sync. The file survives the death of the process. A power loss can lose its last lines.
- The file goes to zero bytes when no event waits. Past 64 MB, `core-api` writes the waiting events to a fresh file.
- A start queues each event with no done line, in write order. A damaged line costs that line only, and `core-api` keeps a copy at `{path}.damaged-{epoch ms}`.

**Relationships:**
- One entry for each successful write. A later update makes a new resource object, so the entry keeps the state from its own write.

**Classification:** confidential for `customer.*` events. The test data uses fake names and emails. The logs never hold an event body. The outbox file holds bodies while an event waits, and a `.damaged-` copy holds them until the operator deletes it.

## Invariants

- `updatedAt` is never earlier than `createdAt`.
- Only `core-api` writes this data. `api-events` owns the event shapes and holds no data.
- Every stored `categoryId` and `customerId` names a stored record.
- One partner holds at most 10,000 customers and 10,000 orders by default.
- An order and its customer hold the same `partnerId`.
- An order's `total` equals the sum of its line totals.
- The queue keeps write order, and a retry puts failed events back at the head. A retried entry may arrive after later entries, so a consumer that needs order sorts by `occurredAt` (ADR-0035).
- A refused write adds no outbox entry.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| M-001 | 0.1.0 | Initial in-memory shape | applied | no |
| M-002 | 0.2.0 | Add categories, customers, and orders, and an optional product `categoryId` | applied | no |
| M-003 | 0.3.0 | Add the in-memory outbox | applied | no |
| M-004 | 0.10.0 | Cap `Money.amount` at 9007199254740991 | applied | no |
| M-005 | 0.18.0 | Keep the outbox in a local file | applied | no |
| M-006 | 0.21.0 | Give each customer, order, and owned event a `partnerId` | applied | no |
