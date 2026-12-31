# Orchestrator reference: subagent dispatch

> Read this file before you spawn a subagent. The `ravintio-orchestrator` `SKILL.md` points here from its Pack Index.

## Subagent Dispatch

<!-- rule: orc-orch-consult-dispatch --> Consult `ravintio-north-star/standards/agent-dispatch-standards.md` before spawning every subagent. It holds the model tier table, the parallelism rules, and the dispatch template. Prefer parallel decomposition over sequential inline work. Resolve the tier to a concrete model name, pass it explicitly, and record the tier in the build log.

<!-- rule: orc-orch-no-tree-git --> Never run `git stash`, `git checkout -- {path}`, `git reset`, or `git clean` while any subagent runs.

## Progress watch

<!-- rule: orc-progress-watch --> If a feature runs in a background subagent, start this watch when it launches (ADR-0077):

`node ravintio-north-star/scripts/progress-watch.mjs {feature-id} --repo {owner}/{repo} --log {worktree}/plan/current/build-log.md --state {scratchpad}/{feature-id}.json`

- Run it under a Monitor, so each line reaches the orchestrator as it prints.
- Relay each line to the human in one or two sentences, after the time and the prefix.
- If the watch ends before the merge, start it again with the same command. The state file stops a repeat.
- On a failed check, run the log command in the line. Name the failing tests, and say whether the change caused them.

An inline run needs no watch, because each phase reply reports its progress.
