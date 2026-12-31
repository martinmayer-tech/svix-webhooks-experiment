# Changelog (0000063-partner-data-isolation, 31 DEC 2026)

**Feature:** Partner data isolation
**Version:** 0.21.0
**PR:** [#26](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/26). The north-star skill sets the link in its post-merge commit

## What changed

- Each customer and order holds `partnerId`, the partner that owns it (ADR-0053).
- `CORE_API_PARTNER_KEYS` gives a partner its own API keys. A partner key reaches the records of that partner only (ADR-0054).
- A partner key reads the catalogue. Each catalogue write gets 403.
- The five customer and order event types require `partnerId`. The dispatcher sends each one to that partner only.
- One partner holds at most `PARTNER_RECORD_LIMIT` customers and as many orders. The default is 10,000.
- A full outbox drops events of the owner that holds the most.

## Why

Before this change, every partner got the customer and order events of every other partner.

## Upgrade

1. Stop the writes, and wait until the outbox file and the queue are empty.
2. Stop `core-api` and the dispatcher.
3. Upgrade each receiver, then the dispatcher, then `core-api`.
4. Send `partnerId` in each customer create that uses an operator key.

## Deviations

- The agent wrote the migration proposal after the code of the first unit, not before it. The change is additive.
- The record limit and the outbox rule were not in the plan. The review led to both.

## Validation results

- Clean clone of `HEAD`: lint, type check, 1,476 unit tests, and 99 system tests pass.
- Security: three medium, five low, and one informational finding. The agent fixed eight, and one stays open for row 25.

## Skipped phases

None
