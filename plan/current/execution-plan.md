---
title: "Execution Plan - Squash merge allow rule"
summary: "One allow rule in a tracked .claude/settings.json for the agent squash merge."
status: "active"
version: "0.7.1"
---
# Execution Plan - Squash merge allow rule

**Feature:** 0000044-squash-merge-allow-rule

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-701-squash-merge-allow-rule.md](requirements/req-701-squash-merge-allow-rule.md) | One allow rule in a tracked `.claude/settings.json` |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-701 AC-1 |
| AC-2 | REQ-701 AC-1 and AC-2 |

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-701 | node check | The settings check in the U1 unit notes. No workspace owns `.claude/`, so no Vitest file applies |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Allow rule width | 1 entry, naming the squash method on this repository's PRs only | The settings check (REQ-701 AC-1) |
| NFR-002 | Security | Tracked files under `.claude/` | `.claude/settings.json` only | `git ls-files .claude` in a clean clone (REQ-701 AC-2) |

## API Summary

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| GitHub `PUT /repos/{owner}/{repo}/pulls/{n}/merge` | called by the agent at P4 | The squash merge that the rule allows | REQ-701 |

## Data Model Summary

No data. The run changes project settings only.

## Component Interactions

None. No component changes.

## Pass signal paths

None. No requirement judges another component by its exit code.

## Test impact

The scan grepped `src/*/tests` for `.claude`, `settings.json`, `.gitignore`, `merge_method`, and `product.yml`. No schema change, path move, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Output change | none found | U1-allow-rule |
| Workflow job or step edit | none found. The run edits no workflow | U1-allow-rule |
| New test file | none found. The check runs as a node command | U1-allow-rule |

## Branch-point reads

Base: `origin/main` at `e30a255`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| `.claude/settings.json` | new | U1-allow-rule |
| `.gitignore` | `12729a1` | U1-allow-rule |
| `docs/adr/0025-squash-merge-allow-rule.md` | new | U1-allow-rule |
| `product.yml` | `e30a255` | P4 version |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-allow-rule | none | .claude/settings.json, .gitignore, docs/adr/0025-squash-merge-allow-rule.md | 1 | The run has one unit | none |

Living docs unit: none. The run changes no file under `docs/` beyond its ADR.

## Unit notes

- U1-allow-rule is an inline content unit. Its check:
  - `node -e` parses `.claude/settings.json` and asserts `permissions.allow` equals the one squash entry, and `hooks` is present.
  - `git ls-files .claude` prints `.claude/settings.json` only, and `git check-ignore -q .claude/skills` exits 0.

## Assumptions

- The cloud session reads repo allow rules (A-001).

## Open Questions

None.
