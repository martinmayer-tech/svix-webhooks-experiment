# Changelog (0000064-delivery-log-and-replay, 31 DEC 2026)

**Feature:** Delivery log and replay
**Version:** 0.22.0
**PR:** [#27](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/27). The north-star skill sets the link in its post-merge commit

## What changed

- The portal lists the delivery attempts of an endpoint, with status, response text, and event type (ADR-0055).
- A partner can retry one event, or replay each failed event from a date at most 14 days back.
- A partner can send a test event to one endpoint. It comes from an example in each event schema (ADR-0056).
- The portal page shows all of this.
- The North Star pack matches upstream commit `d2ee79b`. The pack suite passes here, and backlog 0000030 closes.
- `ravintio.yml` runs the pack suite on each push to `main` too.

## Why

Before this change, a partner could not see a failed delivery and had to ask an operator.

## Upgrade

1. Upgrade the dispatcher and start it once, so Svix holds the schema examples.
2. Upgrade the portal.

## Deviations

- The plan let a partner replay at any time. The review showed that a failed replay ends the automatic retries in Svix. A replay now needs a newest attempt that arrived.
- The limit of five replays for each partner was not in the plan.
- The agent wrote the page and its spec in one step. It then ran the spec against the old page to prove that the spec can fail.

## Validation results

- Clean clone of `HEAD`: lint, type check, 1523 unit tests, and 108 system tests pass.
- Security: one high, two medium, and three low findings. The agent fixed five and accepted one.

## Skipped phases

None
