# Changelog (0000019-core-api-catalogue-and-orders, 08 DEC 2026)

**Feature:** Categories, customers, and orders
**Version:** 0.2.0
**PR:** pending

## What changed

- `core-api` serves categories and customers CRUD under `/api/v1/categories` and `/api/v1/customers`.
- Products take an optional `categoryId`, and the product list filters by it.
- Orders under `/api/v1/orders`: create with a price snapshot, read, list by `customerId`, and a status change.
- The order status machine from ADR-0007 and the referential checks from ADR-0008.
- New error codes: `CONFLICT`, `INVALID_STATUS_TRANSITION`, `REFERENCE_NOT_FOUND`, and `CURRENCY_MISMATCH`.
- Routes moved to one module per resource under `src/core-api/src/routes/`.
- 41 unit tests and 35 Playwright system API tests.

## Why

The north star asks for a complex CRUD API that partners use. This slice also defines the 11 writes that roadmap row 3 turns into event types.

## Deviations

- Two inline units joined the plan. U6 fixed a contract typo from the review, and U7 added the NFR-003 log privacy test.
- `AppOptions.logger` now takes a stream, so a test can read the log lines.

## Validation results

- Pending P3.

## Skipped phases

None
