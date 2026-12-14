# Data Contract - partner-receiver

**Component:** partner-receiver
**Feature:** 0000023-partner-receiver-bff-site
**Owner:** partner-receiver
**Schema Version:** none

> The receiver has no database or table. It keeps the received events in process memory (ADR-0021). A restart empties the store.

## Owned records in memory

Only the receiver writes these records. `partner-bff` reads them through the read API.

### Stored event

| Field | Type | Holds |
|-------|------|-------|
| `id` | string | The `svix-id` of the delivery. It is the key |
| `eventId` | string | The `id` of the `api-events` payload |
| `eventType` | string | One of the 11 event types |
| `occurredAt` | date-time string | The `occurredAt` of the payload |
| `receivedAt` | date-time string | The receiver clock when it kept the event |
| `data` | object | The `data` of the payload, as the schema checked it |

**Indexes:**

- A map keyed by `svix-id` serves the repeat check and `GET /v1/events/{id}`.
- A receipt sequence number orders the list newest first. `nextCursor` encodes it as an opaque string.

### Stats

| Field | Holds |
|-------|-------|
| `total` | The count of stored events |
| `byEventType` | A count per event type. A type with no stored event has no key |

The receiver keeps the counts in step with each add and eviction. Each list reply carries them, whatever the filter.

## Invariants

- The store holds at most `RECEIVER_MAX_EVENTS` events, default 1000. When it is full, the oldest event leaves first.
- Each `svix-id` appears once. A repeat changes nothing.
- An event enters the store only after the auth, signature, and schema checks pass.
- A schema break leaves no record, so its `svix-id` stays unknown.
- An evicted `svix-id` no longer counts as a repeat.
- No other component writes the store.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| none | 0.6.0 | The receiver has no schema. It keeps events in memory | n/a | no |
