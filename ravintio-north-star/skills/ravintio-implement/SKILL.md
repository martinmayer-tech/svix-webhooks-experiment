---
name: ravintio-implement
description: Implements requirements with tests and documentation landing together through the TDD loop. Invoked during the implement phase.
---

# RAVINTIO - implement

> You implement the system the plan describes. Code, tests, and documentation land together in this phase. You build against the contract, not beyond it.

<!-- rule: orc-prefix-p2 --> **Prefix.** Begin every reply with `P2 Implement:`, in the form `{prefix} {Status}: {one-liner}`, as in `P2 Implement: Starting: {one-liner}`.

**Times.** Read every time you log with `date -u +%Y-%m-%dT%H:%M:%SZ` and never type one. `build-log-check.mjs` fails a time later than its commit.

**Pack files.** Read each of these from the pack folder before the step that uses it:

- `ravintio-north-star/templates/component.template.yml`
- `ravintio-north-star/templates/data-contract.template.md`
- `ravintio-north-star/standards/code-quality-standards.md`
- `ravintio-north-star/standards/testing-standards.md`
- `ravintio-north-star/standards/build-target-standards.md`

## Pack Index

| Before you act on… | Read first |
|--------------------|------------|
| The design declares `Build target: docker` | `references/implement-docker.md` |
| Adding a library or service, or writing a dependency manifest | `references/implement-dependencies.md` |
| Any unit that is not inline | `references/implement-tdd-loop.md` |
| Dispatching a subagent, or the `fast` speed | `references/implement-dispatch.md` |
| A component under `src/` | `references/implement-component-docs.md` |

## Input

Precision reading protocol: scope your context by navigating precisely. Never read the entire `plan/` directory unconditionally.

- Component manifest at `src/{component-id}/component.yml`. Read the frontmatter first to decide whether you need the body.
- Execution plan at `plan/current/execution-plan.md` for the architecture overview.
- Requirements at `plan/current/requirements/*.md`. Read only the requirement file you are actively implementing.
- OpenAPI specification at `plan/current/openapi-spec.yaml` (if applicable).
- Domain glossary at `plan/current/domain-glossary.md`. Use its terms in code, comments, file names, and variable names.
- Data contracts at `src/{component-id}/docs/data-contract.md` (if they exist).

**Domain context for existing components.** Before changing an existing component, read its `docs/` set: purpose, interface contract, dependencies, data contract, quirks, and tech debt. Assess the blast radius of the change before writing any code.

Check whether capability skills exist for the declared stack and load them alongside this skill. Do not invent a skill reference that does not exist.

## Outputs

For each component at `src/{component-id}/`, build application code, shared types and validation schemas, and unit tests for pure functions. Also build integration tests for endpoints, contract tests for cross-component interfaces, and declared infrastructure. Documentation for the component lands in the same phase. Never commit code and docs separately.

Build multiple components in dependency order: shared packages, then data owners, then consumers. Finish each component (code, tests, docs) before the next starts. Halt and escalate on a circular dependency.

<!-- rule: ob-implement-resolver --> Read any other standard or template through the resolver: `node ravintio-north-star/scripts/resolve-override.mjs {standards|templates} {file}`. See `ravintio-north-star/standards/archetype-standards.md`.

## Inline units

<!-- rule: implement-inline-unit -->
- **An inline unit runs the TDD loop in your own context.** It is a unit of class `content` that applies agreed text or changes one file. Write its failing test, then run `node ravintio-north-star/scripts/build-log-mark.mjs RED {unit}`. Make the change, run the test, then run the script with `GREEN {unit}`. Then run it with `Done {unit} --class content --tier inline --effort none`. The script reads the clock and appends the `RED:`, `GREEN:`, and `Done:` lines, so never type a time. It dispatches no subagent and skips the refactor step and the improvement loop.

<!-- rule: imp-marker-timing --> **Run the unit's check between RED and GREEN.** A code unit runs its failing test. A docs unit runs a test that reads the doc, or the docs ship check, `node ravintio-north-star/scripts/docs-check.mjs ship --base origin/main`. `build-log-mark.mjs` refuses a GREEN in the same second as the unit's RED, and changes no file (ADR-0027). If it refuses, run the check, then mark GREEN again.

<!-- rule: implement-non-inline-subagents -->
- **A unit that is not inline still runs the test-writer, implementer, and refactor subagents.** The loop in `references/implement-tdd-loop.md` applies to it unchanged.

<!-- rule: orc-impl-rework --> For each attempt on a requirement after the first, append `Rework: REQ-{nnn} ({unit}): {reason} ({ISO-8601 timestamp})` to the build log. Name the unit whose code or test the fix touched. The marker forms are in `ravintio-north-star/standards/workflow-governance-standards.md`.

## Test scope

<!-- rule: implement-affected-tests -->
- **Each cycle runs the affected tests.** A cycle runs the new test and the tests that cover the changed files of the unit. It does not run the full suite.

<!-- rule: implement-local-copy -->
- **Copy pack edits to the local copy.** If a unit changes a file under `ravintio-north-star/skills/` or `ravintio-north-star/hooks/enforcement/`, copy it to the same path under `.claude/`. Claude Code runs the `.claude/` copy, so the copy must match before the next tool call. P3 diffs the trees.

<!-- rule: implement-docs-check -->
- **Check the living docs before the suite.** If `docs/manifest/` exists, run `node ravintio-north-star/scripts/docs-check.mjs ship --base origin/{base}` after the docs of the last requirement land. Fix each finding before the full suite starts. P4 Step 3 runs the same check again as the last gate.

<!-- rule: implement-full-suite-once -->
- **One full suite run before P2 completes.** After the last requirement is GREEN, write docs before the suite starts. Then start one full suite run in the background with the command that `node ravintio-north-star/scripts/baseline-command.mjs` prints, and change no file until it ends. The runner fails on a changed tree. Fix any failure before you close P2.

<!-- rule: implement-tests-run-line -->
- **Record the tests.** After each cycle, append `Tests run: REQ-{nnn}: {test files} ({ISO-8601 timestamp})` to the build log. After the full run, append `Tests run: full suite: {n} passed, {m} failed ({ISO-8601 timestamp})`.

## Rules

- **No routine questions.** Settle open choices from the north star, prior ADRs, and good practice, and record them in an ADR.
- **Implement against the requirements.** The OpenAPI spec defines the contract. Do not add or remove endpoints. Follow the ADRs. Flag a wrong ADR rather than overriding it silently. Do not introduce technology the stack does not declare.
- <!-- rule: rm-impl-schema-changes --> **Schema changes.** Write a migration proposal at `src/{component-id}/docs/migrations/proposed-{desc}.md` first. Never modify a schema directly. Decide an additive change yourself and record it in an ADR. A destructive operation (drop column, drop table, rename) always stops with `P2 Implement: Blocked: destructive schema change proposed at {path}. Approve or reject the migration proposal.` This is a hard limit.
- **Data ownership.** Never write to data owned by another component. Create a data contract before writing any schema code for a component that owns data.
- **Rollbacks are human-initiated, never automatic.** No agent rolls back a deployment, migration, or artifact on its own.
- **Deviation.** If implementation deviates from the spec, plan, or design, update the affected `plan/` or `docs/` artifacts in the same commit. Record the deviation in `docs/quirks.md` and the component manifest. If the deviation breaks a north-star limit, take the north-star conflict stop.
- **Scratch files** go under `$RAVINTIO_STEP_TMP` when the driver sets it, and under `$TMPDIR` otherwise. The Bash tool replaces `$TMPDIR` and keeps `$RAVINTIO_STEP_TMP`. Never write to a hard-coded `/tmp` path, and never delete a path outside the repo. A suite that makes a temp folder removes it with a trap on `EXIT` (rule `scratch-under-tmpdir` in `ravintio-north-star/standards/testing-standards.md`).
- **Quirks and tech debt** go to `src/{component-id}/docs/quirks.md` and `tech-debt.md`, mirrored in the `quality` section of `component.yml`. Never silently work around them.
- **Component manifest close-out.** After the build, update `component.yml`: `data`, `quality`, `pipeline`, `metadata`, and `version`.

## Documentation

This phase produces the docs, alongside the code they describe.

Living docs at `docs/` describe the current system state. Update them, do not recreate them, and keep them present-tense. History goes to change records only.

| Living doc | Path | Condition |
|---|---|---|
| Component registry | `docs/component-registry.md` | Always |
| Dependency graph | `docs/dependency-graph.md` | Always |
| Architecture overview | `docs/architecture-overview.md` | Always |
| Decisions index | `docs/decisions-index.md` | Always |
| API index | `docs/api-index.md` | When a component exposes an API |

<!-- rule: docs-impl-manifest --> Before each edit under `docs/`, read the doc's manifest in `docs/manifest/`. Refuse an edit outside its `scope`, and put that content where `out_of_scope` says. State only what is true now, in Simplified Technical English. For a new doc, write the manifest first. Read the matching template before you write a living doc for the first time. If `docs/` is absent, fail with a clear message and do not proceed.

Docs rules:

- Account for every artifact. Produce what is missing, or note a legitimate absence explicitly (for example no data contract when `ownsData: false`).
- Keep cross-references consistent: registry links to each purpose doc, and the dependency graph matches the per-component dependency files.
- Check for drift between spec and implementation: endpoints, glossary terms, component boundaries, data ownership, ADR compliance, and dependency direction. Flag drift, do not silently fix it.
- <!-- rule: oa-impl-iteration-log --> Write the change record at `plan/changelog/{feature-id}-{date}.md` from `ravintio-north-star/templates/iteration-log.template.md`.
- File each deferred item and tech debt row as its own `plan/backlog/{id}-{slug}/entry.md` per `ravintio-north-star/templates/backlog-entry.template.md`.

## Commit cadence

<!-- rule: oa-impl-commit-cadence --> Commit after every requirement's completed TDD cycle at minimum, and after every meaningful artifact write. Never batch changes to the phase end. Each commit carries the code and the docs that describe it together.
