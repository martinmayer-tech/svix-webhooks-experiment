---
title: "Domain Glossary - Test-and-fix round 4"
summary: "Terms used by the round 4 fixes."
status: "active"
version: "0.13.0"
---
# Domain Glossary - Test-and-fix round 4

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Version:** 0.13.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Test round | One pass of edge-case probes over every shipped component, with a failing test and a fix for each bug (ADR-0016) | round | plan |
| Probe finding | A bug that a round's probe confirmed, named A1 to C3 in `discovery.md` | finding | plan |
| Foreign charset | A `charset` parameter on a JSON body other than `utf-8` or `utf8`. `core-api` refuses it (ADR-0040) | none | core-api |
| Fatal decoder | A `TextDecoder` built with `fatal: true`. It throws on a bad UTF-8 byte in place of writing U+FFFD | strict decoder | core-api |
| Early 404 | The `onRequest` reply of 404 for a request that matches no route, sent before the body parser runs | none | core-api, webhook-dispatcher |
| Settings rule | The shared `PORT` and `HOST` check: empty reads as unset, and `PORT` is a whole number from 1 to 65535 | none | core-api |
| Single try | One HTTP request per Svix SDK call, set by `numRetries: 0` (ADR-0038) | no SDK retry | webhook-dispatcher, partner-portal |
| Svix call limit | The 5 s `requestTimeout` on each Svix try. With a single try it bounds the whole call | call time limit | webhook-dispatcher, partner-portal |
| Thrown value | Anything a rejected promise carries, an `Error` or not. The poll loop reads a safe message from it | rejection value | webhook-dispatcher |
| Request counter | The `latestSummary`, `latestList`, or `latestDetail` number on the site page. A reply counts only while its number is the latest | latest counter | partner-site |
| Late reply | A reply whose request counter is no longer the latest. The page drops it | stale reply | partner-site |
| Page harness | The Vitest set-up that runs `public/app.js` in `node:vm` with a fake DOM and a fake `fetch` | none | partner-site |
| Client error | A request that Node's HTTP parser refuses before Fastify routes it, such as a bad request line or an oversized header | raw HTTP error | partner-site, partner-bff, partner-receiver |
| Client error handler | The Fastify `clientErrorHandler` option. It writes the raw 400 reply in the service envelope (ADR-0039) | none | partner-site, partner-bff, partner-receiver |
