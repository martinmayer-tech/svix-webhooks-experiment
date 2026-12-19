---
title: "Requirement: REQ-701 - Squash merge allow rule"
summary: "A tracked .claude/settings.json allows the one squash merge command shape, so the agent merges with no prompt."
status: "active"
version: "0.7.1"
---
# Requirement: REQ-701 - Squash merge allow rule

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000044-squash-merge-allow-rule
**Source:** US-001
**Priority:** must-have

## User Story

As the human, I see the agent merge a feature PR with no prompt, so that the loop runs to the end.

## Functional Requirements

- `.claude/settings.json` holds `permissions.allow` with exactly one entry: `Bash(gh api -X PUT repos/martinmayer-tech/svix-webhooks-experiment/pulls/*/merge -f merge_method=squash)`.
- `.gitignore` ignores `.claude/*` and negates `.claude/settings.json`, so git tracks the settings file and nothing else under `.claude/`.
- The settings file keeps every key that setup wrote: `env`, `allowedTools`, `attribution`, `outputStyle`, and `hooks`.
- The settings file holds no secret and no absolute machine path.

## Acceptance Criteria

- [ ] AC-1: One allow rule
  - Given the committed `.claude/settings.json`
  - When a check parses it as JSON
  - Then `permissions.allow` holds the one squash merge entry and no other entry
  - And the `hooks` key still holds the setup hooks
- [ ] AC-2: Git tracks only the settings file
  - Given a clean clone
  - When a check runs `git ls-files .claude`
  - Then it prints `.claude/settings.json` only
  - And `git check-ignore .claude/skills` still matches

## Dependencies

- `merge-guard` keeps its two squash shapes. ADR-0025.
