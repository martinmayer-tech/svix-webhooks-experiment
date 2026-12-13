---
title: "Scope - Partner portal for endpoint registration"
summary: "In, out, and deferred boundaries for the partner portal slice."
status: "active"
version: "0.5.0"
---
# Scope - Partner portal for endpoint registration

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0

## In Scope

- A new `src/partner-portal` service with its contract, manifest, and docs.
- Operator routes to create and list partners and to reissue a token.
- Partner routes to create, list, read, delete, and change the auth of endpoints, and to read the signing secret.
- The four auth options as Svix endpoint headers.
- One web page with a strict content security policy.
- Playwright API and browser tests against a real Svix server and a local receiver.
- A CI change that runs Svix on the host network and installs Chromium.
- A Mac run guide section for the portal.
- Updates to the living docs.

## Out of Scope

- Webhook receipt, verification, and storage. Roadmap row 6. The story map names it as a gap.
- Partner self sign-up, passwords, and single sign-on. The story map names it as a gap.
- Tracing. Roadmap row 7.
- Rate limiting of the portal.
- Changes to `core-api`, `api-events`, and `webhook-dispatcher` code.
- Any database besides the Svix PostgreSQL.

## Deferred

- Nothing deferred.
