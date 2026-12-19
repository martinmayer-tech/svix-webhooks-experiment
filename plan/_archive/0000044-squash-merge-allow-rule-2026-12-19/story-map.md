---
title: "Story Map - 0000044-squash-merge-allow-rule"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000044-squash-merge-allow-rule

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Ship a feature | The agent runs the squash merge after a clean P3 and green CI | US-001 | REQ-701 |
| Ship a feature | A fresh clone carries the allow rule | US-001 | REQ-701 |
| Ship a feature | The agent merges with another method or shape | none | gap: out of scope |

## Gaps

- Other merge methods and shapes stay out of scope. `merge-guard` blocks them, and the rule names the squash shape only.
