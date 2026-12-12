---
title: "ADR 0012: measure every feature on one scoreboard and add improvement rows"
summary: "plan/metrics.md gains a row per shipped feature, and the roadmap gains improvement rows that each name the metric they move."
status: "accepted"
component: "none"
version: "0.3.0"
---
# ADR-0012 - Measure every feature on one scoreboard and add improvement rows

**Skill:** [north-star](../../.claude/skills/ravintio-north-star/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Component:** none
**Decided by:** agent
**File:** `docs/adr/0012-improve-and-measure.md`
**Date:** 2026-12-12T03:06:00Z

## Context

On 2026-12-12 the human added a goal to `plan/north-star.md`: "Continually improve the solution. Measure as you go." The north star names no metric and no stop rule. The pack already records per-feature numbers in each archive, but nothing compares one feature with the next.

## Decision

- `plan/metrics.md` holds one row per shipped feature. The agent adds the row in the post-merge commit of each feature.
- Each metric comes from a recorded source, never from memory:

| Metric | Source |
|--------|--------|
| Unit tests, system tests | `acceptance-evidence.md` of the archive |
| Create p95 | The latency system test of the feature |
| CI duration | The `CI duration:` line from `post-squash.mjs` |
| Agents, self-corrections | The build-log Summary table |
| Highest rework, `Blocked:` stops | The workflow governance table |
| Open medium+ findings | The security report rows at medium or above that stay accepted or open |
| Open backlog | Rows in `plan/backlog/index.md` at the post-merge commit |

- A missing past value reads `not recorded`.
- After roadmap row 8, the agent adds improvement rows to the roadmap. Each row names one backlog entry and the metric it should move.
- A row that touches code next to an open gap may fold that gap in, if the release budget allows.
- The loop stops adding improvement rows when the latest improvement row moved no metric. The agent then writes the final report.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Read the numbers from each archive when asked | No new file | No trend, and nothing prompts an improvement | The goal asks to measure as the work goes |
| Track line coverage | A common metric | The repo has no coverage tool, and adding one changes the stack | Test counts and p95 already exist in every archive |
| Improve with no stop rule | Never idle | No clear end, so the loop never writes its report | A measured stop keeps the loop finite |

## Affected Components

| Component | Impact |
|-----------|--------|
| none | Process only. `plan/metrics.md` and `plan/roadmap.md` change |

## Consequences

**Positive:**
- Each feature shows its effect on tests, latency, CI time, and open risk.
- Improvement rows have a named target, so P3 can check the gain.

**Negative:**
- The post-merge commit gains one manual step that no pack script runs.

**Risks:**
- A metric with a different operation per feature, such as p95 on product create and later order create, can mislead. The scoreboard names the operation.

## Related ADRs

- ADR-0001 - related-to
