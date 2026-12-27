---
title: "ADR 0044: split the first real partner goal into six rows"
summary: "The goal to serve a first real partner becomes six roadmap rows: rate limits, sign-in, TLS, a durable outbox, dispatch at scale, and portal endpoint safety."
status: "accepted"
component: "none"
version: "0.14.0"
---
# ADR-0044 - Split the first real partner goal into six rows

**Skill:** [north-star](../../.claude/skills/ravintio-north-star/SKILL.md)
**Feature:** 0000057-rate-limits
**Component:** none
**Decided by:** agent
**File:** `docs/adr/0044-first-real-partner-roadmap.md`
**Date:** 2026-12-27T21:05:03Z

## Context

The final report of 2026-12-26 proposed a next goal: "ready for a first real partner". It named rate limits, TLS, BFF sign-in, a durable outbox, and dispatch delay by partner count. On 2026-12-27 the human told the agent to do it. The agent wrote that goal into `plan/north-star.md` with its source.

The earlier limits still hold. The stack takes no database besides the one Svix needs.

## Decision

- Six rows follow row 15. Each row closes open medium gaps and names the backlog entries it takes in, per ADR-0012.
- Rate limits come first, because they guard the keys and tokens that later rows rely on. Sign-in and TLS follow.
- The durable outbox writes to a local file, not a database. Row 19 settles the file form in its own ADR.
- A sixth row covers portal endpoint safety. The report listed the DNS name gap, although the goal text did not name it.
- Each row that adds a behaviour also adds its Mac check to `docs/mac-run-guide.md`.
- The loop ends after row 21. The agent then updates the final report. No new test-and-fix rounds run unless the human asks.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One hardening row | One PR | Far over the 8-point budget | Each change needs its own review |
| One row for each backlog entry | A direct map | 13 rows, and pack entries that belong to another repo | Several entries share the same code |
| Mac checks first | Proves AWS before more work | The cloud session holds no usable AWS account and no link to the Mac | The human runs those checks at any time |

## Affected Components

| Component | Impact |
|-----------|--------|
| none | Process only. `plan/north-star.md` and `plan/roadmap.md` change |

## Consequences

**Positive:**
- Each open medium gap that blocks a first partner has a row.

**Negative:**
- Low findings outside these rows stay in the backlog.

**Risks:**
- The AWS path stays unproven until the human runs the Mac checks. A fault there could change rows 19 and 20.

## Related ADRs

- ADR-0012 - extends
- ADR-0016 - related-to
