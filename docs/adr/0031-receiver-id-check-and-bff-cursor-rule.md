---
title: "ADR 0031: receiver id check after the signature, and the BFF cursor rule"
summary: "The receiver refuses a svix-id outside the EventId pattern after the signature check. The BFF copies the receiver's cursor decode rule and answers 400 for a bad cursor."
status: "proposed"
component: "partner-receiver"
version: "0.10.0"
---
# ADR-0031 - Receiver id check after the signature, and the BFF cursor rule

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Component:** partner-receiver
**Decided by:** agent
**File:** `docs/adr/0031-receiver-id-check-and-bff-cursor-rule.md`
**Date:** 2026-12-21T04:10:17Z

## Context

Round 1 found two faults on the path from the receiver to the site.

- The receiver stores a delivery whose `svix-id` breaks the `EventId` pattern, such as `msg.dot`. The BFF lists it, then answers 404 when the site opens it (finding B4).
- The BFF passes any cursor of 1 to 200 characters to the receiver. The receiver answers 400, and the BFF turns that into 502 `UPSTREAM_ERROR`. REQ-505 says the BFF checks its query itself (finding B2).

ADR-0022 sets the receiver check order: auth header, signature, repeat id, schema. A new id check needs a place in that order. The cursor rule belongs to the receiver, so a BFF check couples the two services.

## Decision

- The receiver checks `svix-id` against `^[A-Za-z0-9_-]{1,128}$` after the signature check and before the repeat check. The order becomes auth header, signature, id pattern, repeat id, schema.
- A `svix-id` outside the pattern gets 400 `VALIDATION_ERROR` that names `svix-id`. The receiver records nothing.
- `GET /v1/events/{id}` answers 404 for an id outside the pattern, as its contract lists.
- The BFF copies the receiver's cursor decode rule: base64url text that decodes to `{ "s": n }`, with `n` a safe whole number of 1 or more. A bad cursor gets 400 `VALIDATION_ERROR` that names `cursor`.
- A receiver 400 on a list call maps to BFF 400 `VALIDATION_ERROR`, in case the two rules drift.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Check the id before the auth and signature checks | Refuses an odd id with the least work | A forged call learns that the id check exists, and an unsigned odd id gets 400 rather than the fixed 401 | ADR-0022 keeps every unsigned call on one 401 reply |
| Check the id after the repeat check | The repeat set stays first | A repeat of an odd id would get 204, so Svix stops retrying a delivery the receiver never stored | The id must fail before the receiver treats it as known |
| Escape odd ids on read rather than refuse them | Svix gets 204 for every signed delivery | Every reader must escape the id, and the BFF contract pattern still refuses it | Refusing at receipt keeps every stored id inside the contract |
| BFF maps a receiver 400 to 400 and keeps no rule of its own | No copied rule and no coupling | Every bad cursor costs a receiver call, and REQ-505 asks the BFF to check its query | The copy is one short function, and the 400 mapping covers drift |
| Share the cursor code through a package | One rule in one place | A new package for one function, and the BFF gains a build link to the receiver | ADR-0020 keeps each receiver and BFF pair apart |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-receiver | One id check on receipt and one on read |
| partner-bff | One cursor check and one new mapping for a receiver 400 |

## Consequences

**Positive:**
- Every stored id matches the pattern, so the BFF can open every event it lists.
- A bad cursor gets 400 at the BFF with no receiver call.

**Negative:**
- The cursor rule lives in two services. A change to the receiver cursor needs the same change in the BFF.
- A signed delivery with an odd id gets 400, so Svix retries it until its schedule ends.

**Risks:**
- A real Svix id outside the pattern would fail every retry. Svix ids use `msg_` and a KSUID, which match. The Mac receiver check would show a refusal.

## Related ADRs

- ADR-0022 - extends
- ADR-0021 - related-to
- ADR-0020 - related-to
