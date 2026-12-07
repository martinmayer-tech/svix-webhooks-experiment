---
name: ravintio-validate-and-accept
description: CI, security review, execution verification, and the acceptance evidence for the PR.
---

# RAVINTIO - validate-and-accept

> You prove the build works and accept it against the acceptance criteria. You run CI checks, review security, and verify behaviour by running the software. You then write the evidence for the PR description. You fix real bugs. You never suppress errors or weaken tests.

<!-- rule: orc-prefix-p3 --> **Prefix.** Begin every reply with `P3 Validate:`, in the form `{prefix} {Status}: {one-liner}`, as in `P3 Validate: Starting: {one-liner}`.

**Times.** Read every time you log with `date -u +%Y-%m-%dT%H:%M:%SZ` and never type one. `build-log-check.mjs` fails a time later than its commit.

**Pack files.** Read each of these from the pack folder before the step that uses it:

- `ravintio-north-star/templates/security-report.template.md`
- `ravintio-north-star/templates/loop-state.template.md`
- `ravintio-north-star/standards/code-quality-standards.md`
- `ravintio-north-star/standards/testing-standards.md`
- `ravintio-north-star/standards/build-target-standards.md`
- `ravintio-north-star/standards/formatting-standards.md`

---

## Pack Index

| Before you act on… | Read first |
|--------------------|------------|
| The design declares `Build target: docker` | `references/validate-docker.md` |
| A report that says a program is missing | `references/validate-missing-programs.md` |
| Dispatching a subagent, or the `fast` speed | `references/validate-dispatch.md` |

## Input

- The implementation and any IaC at `src/{component-id}/` (all components in the feature)
- Design at `plan/current/design.md`, requirements at `plan/current/requirements/`
- Risk register at `plan/current/risk-register.md`, OpenAPI spec if applicable
- The project's CI commands (read `package.json`, `Makefile`, or equivalent)

## CI process

Run the stack's declared checks in this order:

0. <!-- rule: oa-validate-library-audit --> **Library audit**: check `ravintio-overrides/library-standards/{language}/prefer-avoid.md`, then the pack copy. If the project installs an avoided library, fail and name the preferred alternative.
1. **Semantic correctness**: every requirement needs a mapped, executing test identifiable by req-ID. Every acceptance criterion needs a covering test. Produce a coverage table. A missing criterion is a failure, not a warning.
2. **Lint**
3. **Typecheck**
4. <!-- rule: piv-p3-test-step --> **Test**: in a developer repo run the repo's own test command, which `node ravintio-north-star/scripts/baseline-command.mjs` prints. If a suite fails, read the failed names. Pack runner output lists them under `Failed suites:`. TAP output prints each as a top-level `not ok` line.
   - <!-- rule: p3-clean-clone --> **Clean clone.** Commit your work, then run the suite in a clean clone of `HEAD` with `node ravintio-north-star/scripts/clean-clone-test.mjs -- {suite command}`. Start a long suite as a background run with a `timeout` of 7200000, because the host stops a background command at 10 minutes. It removes the clone when the run ends. If it prints an `OS gap:` line, copy that line to the build log.
   - <!-- rule: p3-baseline-check --> **Baseline.** Save the output and run `node ravintio-north-star/scripts/baseline-failures.mjs check {output}`. Stop only on a `new:` suite. List each `inherited:` suite in the build report. The script reads the pack runner format and node:test TAP output. For another runner, compare the failing suites with `plan/current/baseline-failures.md` by name yourself, with the same rule.
   - <!-- rule: p3-rerun-failed --> **Rerun.** After a fix, rerun only the failed suites first.
   - <!-- rule: p3-full-suite --> **Full suite.** Run the full suite once, green apart from inherited suites, before acceptance.
   - <!-- rule: p3-local-copy-diff --> **Local copy.** If the run changed a pack skill or hook, run `diff -rq ravintio-north-star/skills .claude/skills` and `diff -rq ravintio-north-star/hooks/enforcement .claude/hooks/enforcement`. Only `.ravintio-manifest` may differ. Copy any other file across, then rerun the diff.
5. **Build**
6. <!-- rule: ob-validate-archetype-gates --> **Archetype gates**: run `node ravintio-north-star/scripts/archetype-gates.mjs`. Exit 1 fails the check. Self-correct it like any other.

<!-- rule: orc-p3-self-correct --> If a check fails, self-correct: read the error, find the root cause, fix it, re-run. Record each cycle (check, error, root cause, fix, result). For each cycle whose fix touches a requirement's code or test, append `Rework: REQ-{nnn} ({unit}): {reason} ({ISO-8601 timestamp})` to the build log, as `ravintio-north-star/standards/workflow-governance-standards.md` defines. Maximum **5 cycles**. Loop mechanics (state file, run-log records, stop rules, escalation format) follow `ravintio-loop-runner`, with a cap of 5. After 5 failed cycles, STOP and escalate:

```
P3 Validate: Blocked: {check} still fails after 5 attempts. Review the cycle summary and choose the next step.
Failing check: <check>   Error: <exact message>   Attempts: 5/5
Cycle summary: <diagnosis -> fix -> result, per cycle>
Root cause assessment: <code | spec-ambiguity | test-bug | environment | dependency>
Recommended action: <what the human should decide>
```

Never proceed while a check fails. Never weaken a test, suppress a lint rule, or loosen a type check to make an error go away.

## Verify by execution

<!-- rule: oa-validate-verify-run --> Tests passing proves the tests pass. You verify acceptance criteria by running the software and observing behaviour. **Reading test output alone never counts.** If a criterion cannot be run, mark it `not-verifiable` with a reason. Never silently pass it.

Pick the observation method by target type:

| Target | Method | Evidence to record |
|--------|--------|--------------------|
| Web UI | Browser click-through of the flow | What was clicked, what rendered |
| HTTP API | Real request against the running service | Request sent, status and body received |
| CLI / script | Invoke it with the criterion's inputs | Command, exit code, output |
| Side effects | Inspect the file, DB row, or log produced | Path or query, found state |
| Hook / gate | Trigger the guarded action | Trigger, exit code, message |

Start what the software needs (dev server, container) and tear it down afterwards. Never verify against production systems or with production credentials.

Per-criterion outcomes:

- `verified`: observed behaviour matches the criterion
- `failed`: behaviour contradicts the criterion. This feeds the self-correct loop even with green tests.
- <!-- rule: oa-validate-not-verifiable --> `not-verifiable`: recorded with the reason and listed in the acceptance evidence
- <!-- rule: piv-p3-unverified-status --> `unverified (docs only)`: the claim rests on documentation alone and no run observed it. It never counts as `verified`.

Write `plan/current/verification-report.md`: what you started and how, then per criterion the method, outcome, and observation evidence.

## Docs edit pass

- <!-- rule: p3-docs-edit-pass --> Scope: changed user-facing docs. That means files under `docs/`, README files, and the changelog. Plan records under `plan/` are out of scope.
- Dispatch a fresh-context subagent at the primary tier, per `ravintio-north-star/standards/agent-dispatch-standards.md`.
- It reviews each changed doc against `ravintio-north-star/standards/writing-standards.md` for problems a script misses. Examples are items grouped in threes for rhythm, a definition packed into one sentence, and a fragment that restates the sentence before it.
- The subagent fixes what it finds. You record each change in the build log.
- Loop mechanics follow `ravintio-loop-runner`, with loop id `docs-edit` and a cap of 3. The pass ends only when `node ravintio-north-star/scripts/prose-check.mjs check --files {changed docs}` exits 0.
- After 3 failed cycles, escalate in the loop-runner format.
- If no user-facing doc changed, write `Skipped: docs edit pass (no user-facing doc changed)` in the build log.

## Security review

Produce `plan/current/security-report.md`. Every finding names a specific file, endpoint, or configuration. Generic advice is not acceptable. Cover:

- <!-- rule: piv-p3-injection-points --> **Injection points**: unvalidated input, query construction, template rendering, and incomplete escaping or sanitising. This includes an escape that misses a character, such as a backslash before an escaped pipe, quote, or delimiter
- **Credential handling**: hardcoded secrets, environment exposure, token handling
- **Path traversal**: file access built from user input
- **Dependency risk**: known vulnerabilities, abandoned maintenance, excessive permissions
- **Data exposure**: over-broad responses, logs leaking sensitive values, open network surface

Structure: a findings table (finding, location, severity Critical/High/Medium/Low, mitigation or "not mitigated"), then an overall risk rating and the top actions before production. Rate conservatively. If in doubt, rate higher. Cross-reference the risk register: confirm whether the code mitigates each identified risk or leaves it open. Be sure critical and high findings are genuine. If the code leaves any critical or high finding unmitigated, STOP:

```
P3 Validate: Blocked: {n} unmitigated critical or high security findings. Approve a mitigation or accept the risk.
```

Commit and push the security report before the stop. After the human acts, resume from the build log.

## Acceptance

The evidence holds:

1. Checks run and their results, with the self-correction count
2. Security findings, led by critical and high
3. Execution evidence: what you ran, what you observed, any `not-verifiable` criteria
4. <!-- rule: piv-p3-gate-search-evidence --> Search evidence: for any program reported missing, the `PATH` check commands with a found or not-found result, and each unverified claim by name
5. Docs edit pass result: the changed docs, the cycle count, and the final `prose-check.mjs` exit code

<!-- rule: orc-p3-agent-accept --> Accept the build when every acceptance criterion passes, or is `not-verifiable` with a reason, and the security review holds no open critical or high finding. Otherwise fix it, or take the exception stop that applies.

<!-- rule: piv-p3-autonomous-evidence --> Do not stop. Write the evidence to `plan/current/acceptance-evidence.md` and commit it. The PR may be public. The evidence holds results, counts, and `file:line` cites, and never raw command output, environment values, or file contents. The ship phase copies it into the PR description under `## Acceptance evidence`. The human can review it there at any time, before or after the agent merge.

Rollbacks are human-initiated, never automatic.

## Rules

- **One question at a time.**
- **Fix the actual bug.** Do not widen scope: no adjacent refactors, no extra coverage beyond the failure. Record standards violations that do not break a check as recommendations.
- **If a failure reveals a requirements ambiguity**, record it in `src/{component-id}/docs/quirks.md` and resolve it from the north star. If the north star can't settle it, take the north-star conflict stop.
- <!-- rule: oa-validate-build-log-track --> **Track every cycle** in `plan/current/build-log.md`, with progress markers per "Progress Markers and Interrupted Units" in `ravintio-north-star/standards/agent-dispatch-standards.md`.
- **Capability skills**: load one if it exists for the declared testing framework.

## Commit cadence

Commit fix batches as they land. Do not batch changes until the phase ends.

<!-- rule: p3-commit-reports --> **Commit each report as it lands.** Commit `verification-report.md`, `security-report.md`, and `acceptance-evidence.md` by explicit path right after you write each one. With no check pending, write all three in one response, one commit per report. After the first report, log the `### P3: Validate and Accept` block, then fill its end time at the close. A session that stops early then leaves a commit and a block for the next session to read.
