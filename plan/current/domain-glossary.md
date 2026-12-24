---
title: "Domain Glossary - Test-and-fix round 2"
summary: "Terms used by the round 2 fixes."
status: "active"
version: "0.11.0"
---
# Domain Glossary - Test-and-fix round 2

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Version:** 0.11.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Test round | One pass of edge-case probes over every shipped component, with a failing test and a fix for each bug (ADR-0016) | round | plan |
| Probe finding | A bug that a round's probe confirmed, named C1 to C5 in `discovery.md` | finding, C-number | plan |
| Decimal page number | `limit` or `offset` text that matches `^[0-9]+$` and reads as a safe whole number (ADR-0034) | none | core-api |
| Oversized entry | A `PutEvents` entry whose `entrySize` passes 262,144 bytes. The outbox drops it on arrival | none | core-api |
| Entry size | The bytes AWS counts for one `PutEvents` entry, from `entrySize` (REQ-1102) | none | core-api |
| Code point count | The number of Unicode code points in a text, as JSON Schema `maxLength` counts. One emoji counts as 1 | none | partner-portal |
| Private host | An endpoint host in a loopback, private, shared, or link-local range, or a `localhost` name (ADR-0033) | internal host | partner-portal |
| Metadata host | The cloud metadata address `169.254.169.254` or `fd00:ec2::254`. Each falls in a private host range | none | partner-portal |
| Allow-http switch | `PORTAL_ALLOW_HTTP`. On, it allows `http` URLs and private hosts for local runs (ADR-0019, ADR-0033) | `allowHttp` | partner-portal |
| Router error | An error that Fastify raises before routing ends, such as a broken percent code or a path part over the parameter limit. Fastify passes it to `frameworkErrors` | framework error | partner-portal, partner-receiver, partner-bff, webhook-dispatcher |
| Bad URL | A request path that Fastify cannot decode, such as `/%E0%A4%A`. It gets 400 `VALIDATION_ERROR` | none | partner-portal, partner-receiver, partner-bff, webhook-dispatcher |
| Parameter limit | Fastify `maxParamLength`: 100 characters in the portal, and 1024 in the receiver and the BFF | `maxParamLength` | partner-portal, partner-receiver, partner-bff |
| Service envelope | The error body `{ "error": { "code", "message", "details" } }` that each service sends | error envelope | all five services |
