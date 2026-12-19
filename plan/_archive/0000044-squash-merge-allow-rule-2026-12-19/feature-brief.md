---
title: "Feature Brief - Squash merge allow rule"
summary: "One allow rule in .claude/settings.json for the agent squash merge."
---
# Feature Brief - Squash merge allow rule

## Business Goal

The north star merges each feature with no human gate. The permission prompt on each squash merge stops the loop.

## Features

- US-001: As the human, I see the agent merge a feature PR with no prompt, so that the loop runs to the end.

## Target Architecture

- No component changes. The run edits `.claude/settings.json` only.

## Stack

No change.

## Scope Boundaries

### In Scope

- One `permissions.allow` entry for `gh api -X PUT repos/martinmayer-tech/svix-webhooks-experiment/pulls/*/merge -f merge_method=squash`.

### Out of Scope

- Any other merge shape, method, or repository.
- Any change to `merge-guard` or the permission mode.

### Deferred

Nothing deferred.

## Non-Functional Requirements

- The rule matches one exact command shape. It admits no other command.

## Constraints and Assumptions

### Constraints

- The merge still needs a clean P3 and green CI.

### Assumptions

- Claude Code reads the repo `.claude/settings.json` allow rules in this cloud session. Impact if wrong: the human still sees a prompt.

## Acceptance Criteria

- AC-1: `.claude/settings.json` parses as JSON and holds the one allow rule.
- AC-2: The rule names only the squash method on this repository's pull requests.
