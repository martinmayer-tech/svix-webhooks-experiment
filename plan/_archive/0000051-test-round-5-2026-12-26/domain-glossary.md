---
title: "Domain Glossary - Test-and-fix round 5"
summary: "Terms used by the round 5 fixes."
status: "active"
version: "0.14.0"
---
# Domain Glossary - Test-and-fix round 5

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Version:** 0.14.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Test round | One pass of edge-case probes over every shipped component, with a failing test and a fix for each bug (ADR-0016) | round | plan |
| Probe finding | A bug that a round's probe confirmed, named A1 to C3 in `discovery.md` | finding | plan |
| Plain UUID | 36 characters of hex digits and hyphens in either case, with no `urn:uuid:` prefix | strict id | core-api, api-events |
| Receive limit | The longest time one SQS receive may take: `SQS_WAIT_SECONDS` plus 5 s (ADR-0041) | none | webhook-dispatcher |
| Open receive | A receive call that SQS has not answered yet. A stop aborts it | long poll | webhook-dispatcher |
| Batch in hand | The messages that a receive has returned and the dispatcher still sends or deletes. A stop waits for it | last batch | webhook-dispatcher |
| Stop rule | What each service does from `SIGTERM` to exit: answer open requests with `Connection: close`, then close every other socket (ADR-0041) | none | all six services |
| Silent socket | A client connection that has sent no complete request. Fastify does not close it on a stop by default | none | all six services |
| Client error handler | The Fastify `clientErrorHandler` option. It writes the raw 400 reply in the service envelope (ADR-0039) | none | all six services |
| Early 404 | The `onRequest` reply of 404 for a request that matches no route, sent before the body parser runs | none | all services but partner-site |
| Visible ASCII | The characters `!` to `~`. Every token setting holds only these. A receiver API key may also hold inner spaces, and the Basic pair any character but a colon in the name (ADR-0043) | none | partner-portal, partner-receiver, partner-bff, webhook-dispatcher |
| Lost reply | A Svix create that Svix may have applied but whose answer never reached the portal | none | partner-portal |
| Leftover | An endpoint or application in Svix that no partner or operator got a success reply for | orphan | partner-portal |
| Request uid | The random UUID that the portal sends as the Svix `uid` of one create. Only that create can hold it (ADR-0042) | uid | partner-portal |
| Undo | The Svix calls that take back a half-done or lost change. A failed one logs `webhook service undo failed` | none | partner-portal |
| Fetch limit | The 10 s that one page fetch may take, its body included | none | partner-site |
