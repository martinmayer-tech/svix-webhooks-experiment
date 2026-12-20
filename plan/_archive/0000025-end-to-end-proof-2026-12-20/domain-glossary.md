---
title: "Domain Glossary - End-to-end proof and Mac run guide"
summary: "Terms used by the end-to-end proof slice."
status: "active"
version: "0.9.0"
---
# Domain Glossary - End-to-end proof and Mac run guide

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Version:** 0.9.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Full flow | The chain from a `core-api` write through fake AWS, the dispatcher, Svix, a receiver, and its BFF to the site page | end-to-end flow | end-to-end |
| Stack | The run's fake AWS and 12 child processes on ports 3800 to 3830 and 4040 | none | end-to-end |
| Child process | A service the support starts with `node --import tsx` and a filtered environment, stopped by its own pid | child | end-to-end, tracing tests |
| Filtered environment | The runner environment without any `AWS_`, `OTEL_`, or `TRACE_` key or `SVIX_JWT_SECRET`, plus the dummy AWS pair | none | end-to-end, tracing tests |
| Auth type | One of None, Bearer, API key, and Basic, as the portal sets on an endpoint | auth option | partner-portal, partner-receiver, end-to-end |
| Flow time | Time from the end of a `core-api` write reply to the first BFF read that lists its event id (ADR-0029) | none | end-to-end |
| Sentinel write | A valid product create after a fault. Its arrival at the BFFs bounds what each one received (ADR-0029) | sentinel | end-to-end |
| Warm-up write | The first product create in the edge-case spec, which proves every path before the faults | none | end-to-end |
| Run secret | A secret the config makes for one run, such as a token, key, or auth value. The scan looks for each one | none | end-to-end |
| North-star item | One row of the `What the north star asks for` table in `plan/north-star.md` | none | docs, end-to-end |
| Coverage table | The `## North-star coverage` table in `docs/mac-run-guide.md`, one row per north-star item | none | docs, end-to-end |
| Mac check | A level-2 section of `docs/mac-run-guide.md` whose heading ends in `check` | check section | docs |
