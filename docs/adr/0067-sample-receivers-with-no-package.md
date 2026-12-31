---
title: "ADR 0067: the sample receivers use no package"
summary: "Four short programs check the signature with the standard library of their language."
status: "proposed"
component: "partner-portal"
version: "0.27.0"
---
# ADR-0067 - the sample receivers use no package

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0067-sample-receivers-with-no-package.md`
**Date:** 2026-12-31T14:03:33Z

## Context

A partner must check each signature. Most faults come from a parsed body, a missing time check, or a comparison that ends early. A sample that needs an install step also costs time.

## Decision

- The kit holds a receiver in Node, Python, PHP, and Java. Each one is a single file that uses its standard library only.
- Each one checks the raw body, the time within 5 minutes, and every signature in the header, in constant time.
- Each one knows a repeat by `svix-id` and answers it with 204.
- Each one listens on 127.0.0.1 and takes a body of up to 256 KiB. The page names what to replace before real use.
- One set of cases runs against all four, with signatures from the Svix library.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Samples with the Svix library | Fewer lines | An install step, and the check stays hidden | The page names the library as the choice for real use |
| Snippets on the page only | Shorter | No one can run them, so a fault stays hidden | A test must run each sample |
| More languages | More partners served | Each one needs a runtime in CI | The library covers the others |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Four sample files and their tests |

## Consequences

**Positive:**
- A partner sees a correct check in one file of about 100 lines.

**Negative:**
- The tests need Python, PHP, and Java beside Node.

**Risks:**
- A partner can copy a sample into production. A restart then forgets the ids that it saw.

## Related ADRs

- ADR-0058 - related-to
