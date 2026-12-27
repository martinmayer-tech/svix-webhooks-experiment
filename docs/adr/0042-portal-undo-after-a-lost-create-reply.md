---
title: "ADR 0042: the portal clears a create whose reply it never got"
summary: "The portal sends a random Svix uid with each create. If the create ends with no answer, it deletes by that uid at once and again over about 15 s. Only that request's own leftover can match."
status: "accepted"
component: "partner-portal"
version: "0.14.0"
---
# ADR-0042 - The portal clears a create whose reply it never got

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0042-portal-undo-after-a-lost-create-reply.md`
**Date:** 2026-12-26T19:31:57Z

## Context

Svix can apply a create while its reply gets lost. The portal then returns 502 and holds no id. An endpoint stays listed, and a retry makes a second one (finding C1). A partner with no token stays listed in the same way (finding C3). ADR-0036 covers only a create whose reply arrived.

The agent tested Svix server v1.105.0 with SDK 2.11.2:

- `uid` works on endpoints and applications. A second create with the same `uid` gets 409, and a delete accepts the `uid` in place of the id.
- Metadata cannot find a record. The portal would have to list and compare.
- An idempotency key gives the same record on a repeat, even if the first create arrives later. If the client leaves mid-request, the key then answers 500 for each repeat the test made.
- In 150 creates, the client left 31 before the reply came. One delete by `uid` left nothing behind.
- A proxy held a create for 2.5 s, so Svix applied it after the first delete got 404. A second delete then removed it.

## Decision

- The portal sends a new random UUID as `uid` with each endpoint and application create. No reply and no log line holds it.
- A create that fails with a 4xx status needs no undo, since Svix refused it. Any other failure starts the undo.
- The undo deletes by that `uid`. It tries at once, then 1 s, 5 s, and 15 s after the failure, and ends at the first 204.
- After a timeout, the undo skips the first try. It makes 3 tries, at 1 s, 5 s, and 15 s. A try that takes 5 s can push the next one back.
- After a lost connection or a 5xx, the 502 waits for the first try, for at most 1 s. After a timeout, the 502 goes out at once, and the first try runs 1 s later.
- If the last try fails with anything but 404, the portal logs `webhook service undo failed`. The operation is `deleteEndpoint` or `deleteApplication`. The line also holds the Svix status, and the partner id once one exists.
- `svixStatus` holds an HTTP status only. A timeout or a lost connection gives none.
- If the last try gets 404, Svix holds no such record at that point. The portal logs one warning, `webhook service create unconfirmed`. The operation is `createEndpoint` or `createApplication`, and the line holds the partner id once one exists.
- The undo runner knows each create from before the call until its last step ends. A stop then finds a create whose client has gone.
- A stop has 1 s for all of this. A create in flight gets 500 ms to end by itself, and then one delete by its `uid`. An undo that had no try yet gets one try at once.
- After those tries, an undo whose last try got 404 logs the unconfirmed warning. An undo whose last try failed or is still in flight logs the failed line.
- Each other undo in the portal uses `undoQuietly`, so an endpoint undo now logs its failure (finding B9). The failed line for a header write, an auth change, and a token hash write holds the partner id.
- An auth change whose metadata write gets no answer also restores the old metadata.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Repeat the create with the same idempotency key, then delete the returned id | It blocks a create that arrives late | It makes a live endpoint in order to delete it. A key from a broken call answers 500 | It fails in the case it should cover |
| Repeat the create and return 201 | The partner gets a success | It brings back the retry that ADR-0038 removed, and a hung Svix would pass the 6 s bound | The contract already has 502 for this fault |
| List the endpoints and match URL and time | No new field | Two requests can send the same URL at the same time | It could delete another request's endpoint |
| Put the unique value in the metadata | The portal already writes metadata | Each undo reads every page, and Svix enforces no uniqueness | `uid` does the same in one call |
| Delete once and stop | One call | A create applied after that delete stays | The test showed that case |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | A `uid` on each create, an undo that runs up to 15 s after the reply, and one more logged undo |

## Consequences

**Positive:**
- After a lost connection or a 5xx, the leftover is usually gone before the 502 arrives.
- The undo can match only the record of its own request.

**Negative:**
- During a Svix outage, each failed create makes up to 4 more calls.
- After a timeout, a leftover can stay listed for up to 15 s.
- A change with two Svix calls takes about 10 s if Svix stops answering between them. The change and its undo each wait 5 s.

**Risks:**
- Svix applies the create after the last delete, about 15 s after the portal gave up. The leftover stays, and only the warning points to it. Only a proxy or a stalled host that holds the request that long can cause it.
- The portal stops or crashes during a create or its undo. A clean stop deletes the record or logs one line. A crash logs nothing.
- Svix can store the hash of a reissued token and lose the reply. The old token then gets 401, and nobody holds the new one. The operator reissues the token again.
- Svix can apply the header write of an auth change and lose the reply. The new header then stays, because the portal never holds the old one (ADR-0036).

## Related ADRs

- ADR-0036 - extends
- ADR-0038 - depends-on
- ADR-0017 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |

## Revision

2026-12-27: ADR-0051 closes the lost reissue reply from Svix. A reissue takes two writes, so the operator holds a token that works. The portal also holds at most 500 open undos (REQ-2105).
