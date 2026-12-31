---
title: "ADR 0066: the portal serves one public developer page, made from the event schemas"
summary: "A partner reads the quick start, the catalogue, and the sample receivers at one address with no token."
status: "proposed"
component: "partner-portal"
version: "0.27.0"
---
# ADR-0066 - the portal serves one public developer page, made from the event schemas

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0066-developer-page-in-the-portal.md`
**Date:** 2026-12-31T14:03:33Z

## Context

A partner developer gets a token and a form. No page says how to check a signature, what each event holds, or when Svix tries again. The developer is often not the person with the token.

## Decision

- The portal serves `/developers` with no token. It holds the quick start, the delivery rules, and the event catalogue.
- The portal builds the page once at start, from a template file and the schemas of `api-events`. No one writes a field table by hand.
- The portal also serves each sample file, and each schema without its ban on other fields. The strict schema would refuse a later version that adds a field.
- The page holds one made-up signing secret with a known signature, so a partner can test its own code.
- The page tells partners to ignore unknown fields. A strict schema check in a partner's receiver would refuse a later version of an event.
- The page has no script, so the content security policy stays.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A static site on Amazon S3 | Separate from the portal | One more thing to deploy, and it can differ from the running version | The portal image holds the schemas already |
| The app portal of Svix | Ready made | Only the hosted Svix product has it | The system runs the open-source server |
| Behind the partner token | Less public | The developer needs the token to read a page | The page holds nothing private |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Four public routes, one page, and four sample files |

## Consequences

**Positive:**
- The page always matches the schemas of the running version.

**Negative:**
- Anyone can read the event types and their fields.

**Risks:**
- The retry times come from Svix defaults. An upgrade of Svix can change them.

## Related ADRs

- ADR-0055 - related-to
- ADR-0056 - extends
