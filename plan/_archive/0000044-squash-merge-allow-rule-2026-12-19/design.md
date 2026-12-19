# Design - 0000044-squash-merge-allow-rule

## Feature
- Problem: the permission prompt on each squash merge puts a human gate in a loop that the north star runs without one.
- Adoption mode: standard-iterative. Signal: seven components in `src/` beside seven archives.
- Feature ID: 0000044-squash-merge-allow-rule
- Version: 0.7.0, unchanged. The max-component-version policy derives it, and no component changed.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As the human, I see the agent merge a feature PR with no prompt, so that the loop runs to the end.
- Acceptance criteria confirmed: 2 (AC-1 and AC-2 in `feature-brief.md`)
- Constraints: `merge-guard` and the P3 and CI gates stay as they are.
- Integrations: none.

## Architecture Layer
- Latency target: not constrained.
- Availability target: not constrained.
- Scalability target: not constrained.
- Security:
  - The rule allows one command shape: `gh api -X PUT repos/martinmayer-tech/svix-webhooks-experiment/pulls/*/merge -f merge_method=squash`.
  - The `*` stands for the PR number. `merge-guard` rejects a chained, piped, or redirected command, so the wildcard admits no extra command.
  - Data class: no data.
- Data privacy: none.
- Observability: none.
- Cost boundary: none.

## Engineering Layer
- Stack: no change.
- Components: none. The run edits project settings only.
- Tracking: `.gitignore` ignores `.claude/*` but not `.claude/settings.json`, so a fresh clone carries the rule. Setup merges its hooks into the tracked file (ADR-0025).
- Data ownership: no change.
- Tests: a JSON parse check and a check of the rule text.

## Component Paths
- .claude/settings.json
- .gitignore
- docs/
- product.yml

## Scope
- In: the one allow rule.
- Out: other merge shapes, other repositories, and the permission mode.
- Deferred: nothing deferred.

## Assumptions
- The cloud session reads allow rules from the repo `.claude/settings.json`. Impact if wrong: the prompt stays.

## Risks
- The rule admits more than one command. Likelihood low, impact high. `merge-guard` still checks the whole command.

## Dependencies
- Upstream: none.
- Downstream: rows 9 and 10 merge without a prompt.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-701 - squash-merge-allow-rule | ravintio-implement | One settings edit with a parse check |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 16 DEC 2026 @ 09:13 PM UTC
