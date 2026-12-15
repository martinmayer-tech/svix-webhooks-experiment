---
title: "Domain Glossary - Partner site"
summary: "Terms used by the partner site slice."
status: "active"
version: "0.7.0"
---
# Domain Glossary - Partner site

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Partner site | The per-partner service that serves one page, its script, and its config. The page reads that partner's BFF | site | partner-site |
| Page | The static HTML page at `GET /` and its script at `GET /app.js` | none | partner-site |
| Page policy | The `content-security-policy` value on `/` and `/app.js`. It limits `connect-src` to the site and the BFF origin | CSP | partner-site |
| BFF origin | The scheme, host, and port of `SITE_BFF_URL`. The page calls only this origin | none | partner-site, partner-bff |
| Site config | The `GET /config.json` reply with `bffUrl` and `eventTypes` | config | partner-site |
| Webhook view | A stored event plus `resource`, `action`, and `subjectId`, as the BFF serves it | view | partner-bff, partner-site |
| Summary | The BFF reply with `total`, `byEventType`, and `lastReceivedAt` | none | partner-bff, partner-site |
| Subject | The `subjectId` of a webhook view, shown in the Subject column | subject id | partner-site |
| Type filter | The select that limits the list to one event type | filter | partner-site |
| Older page | The next page of the list, read with `nextCursor`, and the button that loads it | next page | partner-site |
| Detail | The id and indented `data` JSON of one opened webhook | payload view | partner-site |
| Status line | The page line that shows the loading, empty, or error message | none | partner-site |
| Page load time | Time from the start of a navigation to 20 rendered rows | none | partner-site tests |
