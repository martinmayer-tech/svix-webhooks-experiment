---
name: ravintio-ship
description: Archive, build assessment, changelog, version, PR, green CI, and the agent squash merge.
---

# RAVINTIO - ship

> You close the run. You write the changelog, archive the plan, assess the build, bump the version, raise the PR, wait for green CI, and squash-merge it. You do not add features. Your job is a clean, complete merge.

<!-- rule: orc-prefix-p4 --> **Prefix.** Begin every reply with `P4 Ship:`, in the form `{prefix} {Status}: {one-liner}`, as in `P4 Ship: Starting: {one-liner}`.

**Times.** Read every time you log with `date -u +%Y-%m-%dT%H:%M:%SZ` and never type one. `build-log-check.mjs` fails a time later than its commit.

## Hard Limits

1. Every response begins with `P4 Ship:`. No exceptions.
2. Do not modify application code or pack files during this phase.
3. Never skip the archive step. A populated `plan/current/` breaks resume detection for the next feature.
4. <!-- rule: rm-ship-hard-limit-mode --> No human gate. Raise the PR without a stop. The PR and its ADRs are where the human reviews the run, before or after the merge.
5. <!-- rule: shp-hard-limit-merge --> Merge only after a clean P3 and green CI, with one of the two squash-merge shapes that `merge-guard` allows. The agent never commits to `main` directly. See `references/ship-prs-into-main.md`.
6. Credentials are never in your context.
7. No routine questions. Exception stops still apply.

## Pack Index

| Before you act on… | Read first |
|--------------------|------------|
| A PR whose head is not `feat/*` | `references/ship-prs-into-main.md` |
| Dispatching a subagent, or the `fast` speed | `references/ship-dispatch.md` |

## Sequence

Work through the steps in order. Write each step's artifacts to disk and commit them as they land. Do not batch commits.

### Step 1: Changelog

Write `plan/changelog/{feature-id}-{YYYY-MM-DD}.md`. Audience: PR reviewers, the what and why, not the execution trace.

```markdown
# Changelog ({feature-id}, {DD MMM YYYY})

**Feature:** {feature name from brief}
**Version:** {version}
**PR:** {pending. The north-star skill sets the link in its post-merge commit}

## What changed
## Why
## Deviations
## Validation results
## Skipped phases
```

### Step 2: Process .skips

If `plan/current/.skips` exists, record its contents in the changelog under `## Skipped phases`, then delete the file. Otherwise write "None".

### Step 3: Build-log summary

Fill the Summary table in `plan/current/build-log.md` with `node ravintio-north-star/scripts/build-log-phase.mjs summary --self-corrections {n}` (ADR-0029). Add `--skipped {list}` for any skipped phase. First log a `Self-corrections:` line with `build-log-phase.mjs line`. The script fills the P4 block's `End`, `Wall clock`, and `Wall clock (s)` rows and adds `Complete: P4`. It works out each Summary total from the blocks. These times are provisional. After the squash, the north-star skill sets them again from the merge time with `build-log-close.mjs`.

<!-- rule: shp-build-log-check-run --> Then run the check before Step 4 and the archive:

```bash
node ravintio-north-star/scripts/build-log-check.mjs plan/current/build-log.md
```

<!-- rule: shp-build-log-check-stop --> Stop if it exits non-zero. Fix each finding it names, then rerun. A phase with no block needs a `Skipped: P{n}` line in the log. Never archive a log that fails.

<!-- rule: docs-ship-check --> If `docs/manifest/` exists, run `node ravintio-north-star/scripts/docs-check.mjs check` and `node ravintio-north-star/scripts/docs-check.mjs ship --base origin/{base}` before the archive. Stop on exit 1. Update each doc that it lists as `NOT updated`, then rerun.

### Step 4: Version bump

<!-- rule: oa-ship-product-version --> Take the version from `design.md`. Under a `versionPolicy` other than `explicit`, derive it with `node ravintio-north-star/scripts/product-version.mjs`. Then run `node ravintio-north-star/scripts/version-files.mjs set {version}` to write it to every file in `ravintio-north-star/version-files.txt`. Run `node ravintio-north-star/scripts/version-files.mjs check` before the push. If it exits 1, fix the files it names. The version must match `[0-9]+\.[0-9]+(\.[0-9]+)?` and must not be lower than the version on `main`. If it fails validation, derive the next minor version from `main` and log the reason. Never set a fabricated version.

This step runs before the archive, while `plan/current/design.md` still exists. `gate-write` needs the design for the `product.yml` write.

### Step 5: Archive

1. Search the repo for links pointing at `plan/current/...` (living docs, `docs/decisions-index.md`, `src/*/docs/`). Update each to the archive path that Step 5.4 prints.
2. <!-- rule: shp-archive-adrs --> Set each of the run's ADRs in `docs/adr/` to status `accepted`. Add one row per new ADR to `docs/decisions-index.md`: the `[ADR-{NNNN}]` link, the title, and the status. The archive links to `docs/adr/` and holds no copy.
3. Write the agent's sections of the build report to `plan/current/build-report.md`, as Step 6 lists them.
4. <!-- rule: shp-archive-copy --> Run `node ravintio-north-star/scripts/run-archive.mjs {feature-id}` from the repo root (ADR-0033). The script does these steps:
   - It refuses a log that fails `build-log-check.mjs`, or a missing `plan/current/build-report.md`.
   - It picks `plan/_archive/{feature-id}-{YYYY-MM-DD}/`, with `-2`, `-3`, and onwards when that folder exists.
   - It writes the build report, copies all of `plan/current/`, and compares the file lists.
   - It removes `plan/current/` and the sentinels, then prints the paths to commit.
   Never use an atomic move. If the script refuses, fix what it names and run it again.
5. <!-- rule: shp-archive-git-add --> `git add` everything: the archive, the deletions, and the link updates. Use the paths that `run-archive.mjs` prints. Untracked artifacts must not be left behind. Check with `git status --porcelain` before committing.
   - Write each `git add` path as a literal. Never pass a path as a shell variable. The `block-forced-add` hook cannot read the flags behind a variable, so it blocks the call.

### Step 6: Build assessment

<!-- rule: shp-assessment-input --> `run-archive.mjs` in Step 5 writes `build-report.md` in the archive folder. It reads the run speed and the phase table from the log. Write the agent's sections to `plan/current/build-report.md` before the script runs:

- <!-- rule: shp-assessment-contents --> The script writes the run speed from the build-log header.
- The script writes agent counts, model tiers, and wall-clock time per phase. A phase with no block reads `skipped`.
- Parallelism used, and multi-task phases that ran sequentially.
- Self-corrections, with whether each was avoidable.
- One improvement suggestion per phase where warranted.
- Each `Blocked:` stop and `Rework:` line from the build log, with its cause in one line, or `Stops: none`.
- <!-- rule: ship-inherited-failures --> The inherited failures from `plan/current/baseline-failures.md`, one line each, or `Inherited failures: none`. Offer a backlog entry for each.

<!-- rule: shp-governance-metrics --> The script then runs `node ravintio-north-star/scripts/workflow-metrics.mjs` on the run and appends its output. If it exits non-zero, the script writes `Workflow governance: not measured (thresholds invalid)` instead. The log check passed already, so the log is readable. A breach does not stop ship.

<!-- rule: shp-no-fabrication --> Source every metric from the build log. Never infer or fabricate. If the build log shows no evidence of routing or parallelism, treat it as not applied.

### Step 7: Release tag

<!-- rule: rm-ship-no-tag --> Create no tag. If the human wants a release tag, they tag the merge commit on `main` with `v{version}`.

### Step 8: Clear sentinels

<!-- rule: orc-ship-clear-markers --> `run-archive.mjs` in Step 5 deletes `plan/.orchestrator-active`, `plan/.orchestrator-ack`, and `plan/.run-speed`. Delete `plan/.run-mode` and `plan/.feature-id` if present. Stage the deletions and commit. Confirm with `git ls-files` that none remain tracked. Then run `git ls-files -ci --exclude-standard`. If it lists a file, stop with `P4 Ship: Blocked: a committed file matches an ignore rule: {files}`, unstage it, and never force-add.

Do this before any push, so no PR carries the sentinels.

### Step 9: PR

<!-- rule: shp-pr-local-git-only --> If a local-git-only override is active in `ravintio-overrides/instructions/`, output the description block and take the north-star conflict stop. The loop can't merge without a remote.

<!-- rule: orc-ship-pr-autonomous --> Otherwise push the branch and raise the PR without asking.

<!-- rule: shp-pr-title-body --> Title: `{feature-id}: {one-line summary}`. Here `{feature-id}` is the first 7 digits of the feature id, as in `0000392`. Body: summary bullets, key decisions, validation results, test plan. Add an `## Acceptance evidence` section with the contents of the archived `acceptance-evidence.md`. Add the same `## Workflow governance` section from `build-report.md`, or the `Workflow governance: not measured ({reason})` line. A breach does not stop ship. PR bodies carry no AI attribution. Leave out `Generated with [Claude Code]` lines (with or without a robot emoji), `Co-Authored-By:` lines that name an AI tool, and `Claude-Session:` lines or claude.ai/code session links.

<!-- rule: shp-pr-attribution-check --> Before the PR create call, write the PR body to a temporary file and run `node ravintio-north-star/scripts/check-attribution.mjs <file>` on it, with no `--head-ref`. If it fails, remove the attribution lines and rerun. If it still fails, stop:

```
P4 Ship: Blocked: attribution line in the PR body.
```

<!-- rule: shp-pr-host-footer --> A cloud host appends a footer to the PR body after the create call. CI allows that exact footer on a `claude/` or `ccr-` head (ADR-0011). Don't try to remove it.

<!-- rule: orc-ship-pr-credential-scan --> Also scan the PR body for credential patterns, such as `ghp_`, `github_pat_`, `AKIA`, `sk-`, `xox`, and `-----BEGIN` private-key headers. If one matches, stop, and never print the value:

```
P4 Ship: Blocked: possible credential in {path}. Remove it or confirm it is not a secret.
```

Use `the PR body` as `{path}`.

The sentinel commit from Step 8 comes first. Push the branch only, then raise the PR with the REST call. It works on every host, and a cloud host refuses `gh pr`:

<!-- rule: shp-pr-request-file --> Write the PR body, or a JSON request file with the title, head, base, and body, with the Write tool. Then run the create call as a command on its own: `gh api repos/{owner}/{repo}/pulls --input {file}`. `merge-guard` blocks any Bash command that holds `gh`, `api`, and the guarded word. A body inside a here-document can hold that word, so the create call never builds the body inline.

<!-- rule: rm-ship-option1-commands -->
```bash
git push origin {branch}
gh api repos/{owner}/{repo}/pulls --input {file}
# or, where the host allows gh pr: gh pr create --base main --body-file {file}
```

<!-- rule: rm-ship-option1-capture --> Capture the PR number and URL. Make no record commit after the PR exists, apart from CI fixes. Each push starts CI again. The north-star skill writes the PR link and the CI marker in its post-merge commit.

<!-- rule: shp-ci-duration-marker --> The CI duration marker needs the finished CI run, so ship doesn't write it. The north-star skill appends it after the merge. The build report therefore reads `not measured` in its CI row.

If a push or the PR creation fails, stop. Report the exact error and do not retry with force:

```
P4 Ship: Blocked: {command} failed with {exact error}. Fix the remote or the credentials, then tell the agent to retry.
```

### Step 10: CI and merge

<!-- rule: ship-ci-wait --> Wait for the PR's checks. Read them with `gh api repos/{owner}/{repo}/commits/{sha}/check-runs`. Wait in the foreground and rerun on the time limit.

- If no check run starts within 10 minutes, stop: `P4 Ship: Blocked: no CI check run started for PR #{n} within 10 minutes.`
- A failed check counts as a failing check. Fix it on the branch, push, and wait again. Log each attempt as a `Rework:` line. After 5 attempts, take the 5-attempt stop.

<!-- rule: ship-agent-merge --> When every check passes, merge with one allowed shape, as a command on its own:

```bash
gh pr merge {n} --squash --delete-branch
# or, where the host refuses gh pr:
gh api -X PUT repos/{owner}/{repo}/pulls/{n}/merge -f merge_method=squash
```

If the merge fails, stop: `P4 Ship: Blocked: merge of PR #{n} failed with {exact error}.`

<!-- rule: orc-ship-final --> Print the summary, then hand control to the `ravintio-north-star` skill for the branch reset and the next feature:

```
P4 Ship: Complete: {feature-id} merged as PR #{n}.

Archive: plan/_archive/{feature-id}-{YYYY-MM-DD}/
Changelog: plan/changelog/{feature-id}-{YYYY-MM-DD}.md
Build report: plan/_archive/{feature-id}-{YYYY-MM-DD}/build-report.md
Version: v{version}
```
