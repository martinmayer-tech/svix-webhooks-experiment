---
title: "Domain Glossary - Test-and-fix round 3"
summary: "Terms used by the round 3 fixes."
status: "active"
version: "0.12.0"
---
# Domain Glossary - Test-and-fix round 3

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Version:** 0.12.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Test round | One pass of edge-case probes over every shipped component, with a failing test and a fix for each bug (ADR-0016) | round | plan |
| Probe finding | A bug that a round's probe confirmed, named A1 to C4 in `discovery.md` | finding | plan |
| Batch in flight | The entries of the `PutEvents` call that runs when `close()` aborts it. The close count includes them (ADR-0035) | in-flight batch | core-api |
| Close count | The `dropped` field of the line `event outbox closed with events left`. It counts the queue and the batch in flight | drop count | core-api |
| Write time | The time a record changed: `createdAt` for a create, `updatedAt` for an update, and the delete time for a delete. An event's `occurredAt` equals it | event time | core-api |
| Queue order | The write order of the outbox queue. It holds in the queue only, not at EventBridge (ADR-0035) | write order | core-api |
| Half-done change | A portal change whose first Svix call succeeded and whose second failed, so Svix and the portal view differ | partial change | partner-portal |
| Undo | The Svix call that reverses the first step of a half-done change, such as the old metadata write or an application delete (ADR-0036) | rollback | partner-portal |
| Reserved header name | An API key header name the portal refuses with 400, because Svix refuses it or a proxy may drop it | reserved name | partner-portal |
| Pending hash | The placeholder token hash an application holds between its create and its token write | `PENDING_HASH` | partner-portal |
| Secret body | The base64 text after `whsec_` in a signing secret. The SDK decodes it to the HMAC key | key body | partner-receiver |
| Timestamp pattern | `^[0-9]{1,12}$`, the contract pattern for `svix-timestamp` | none | partner-receiver |
| User part | The `username` and `password` fields of a URL, as in `http://user:pw@host` | userinfo | partner-bff |
