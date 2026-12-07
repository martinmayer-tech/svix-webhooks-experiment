---
name: ravintio-north-star
description: Owns the RAVINTIO North Star outer loop. Turns the human's north star into a roadmap, picks each feature, hands it to the orchestrator for P0 to P4, resets the branch after the agent merge, and writes the final report when the roadmap ends.
---

# RAVINTIO North Star - outer loop

> The human writes a loose north star. You turn it into a roadmap of small features and run each one through the five-phase pipeline. You merge each one and move on. You stop only for an exception stop or a north-star conflict. When the roadmap ends, you report and stop.

**Prefix.** Loop work outside a phase uses `Supervise:`, in the form `hh:mm Supervise: {Status}: {one-liner}`. Phase work uses the phase prefix.

**Times.** Read every time you log with `date -u +%Y-%m-%dT%H:%M:%SZ` and never type one.

## Hard Limits

1. **The north star is the only human input.** Ask the human nothing else. Settle each open choice from the north star, prior ADRs, and good practice, and record it in an ADR (ADR-0005).
2. **One feature at a time.** Never start a feature while another one is `active` in the roadmap.
3. **The roadmap lands first.** Write and commit `plan/roadmap.md` before the first P0.
4. **Merge only through the two allowed shapes** in `merge-guard`, and only after a clean P3 and green CI (ADR-0007).
5. **Stop on a north-star conflict.** See `skills/ravintio-orchestrator/references/orchestrator-exception-stops.md`.

## Files

| File | Owner | Purpose |
|------|-------|---------|
| `plan/north-star.md` | the human | The goal, limits, quality bar, status, and speed. Template: `ravintio-north-star/templates/north-star.template.md` |
| `plan/roadmap.md` | this skill | Ordered features and their status. Template: `ravintio-north-star/templates/roadmap.template.md` |
| `plan/north-star-report.md` | this skill | The final report. Template: `ravintio-north-star/templates/north-star-report.template.md` |

The agent may update `status` in `plan/north-star.md` and nothing else in that file.

## Loop

```mermaid
flowchart TD
    A[Session start] --> B{north-star.md has a goal?}
    B -- no --> Q[Question: ask for the north star] --> B
    B -- yes --> C{status achieved?}
    C -- yes --> Z[Report and stop]
    C -- no --> D{roadmap exists?}
    D -- no --> E[Write and commit roadmap] --> F
    D -- yes --> F{an active row?}
    F -- yes --> R[Resume that feature from its build log]
    F -- no --> G{a planned row?}
    G -- no --> L[Loop end] --> Z
    G -- yes --> H[Mark row active, run P0 to P4]
    R --> M[Agent merge]
    H --> M
    M --> N[Mark row shipped, reset branch] --> F
```

### Step 1: Read the north star

<!-- rule: ns-backlog-bootstrap --> First check that `plan/backlog/.next-id` and `plan/backlog/index.md` both have a commit, with `git ls-files`. If either has none, commit both in one commit of their own. Setup creates them, and CI checks the index on every PR. If either file is missing, run setup again first.

Run `node ravintio-north-star/scripts/resume-detect.mjs`. Act on its north-star finding:

- **`north star missing`:** ask one question, then wait. `hh:mm Supervise: Question: Write the north star for this repo: the goal, any limits, and the quality bar.` Write the answer to `plan/north-star.md` from the template, and commit it.
- **`north star achieved`:** print the report path and stop.
- **`north star active`:** go on to Step 2.

Read the `speed` field. Write it to `plan/.run-speed` at each feature start. A missing or unknown value counts as `standard`.

### Step 2: Write the roadmap

Skip this step if `plan/roadmap.md` exists.

1. Split the goal into features that each ship one visible outcome. Prefer thin vertical slices. Put the walking skeleton first.
2. Reserve one feature id per row with `node ravintio-north-star/scripts/reserve-id.mjs {count} --commit`.
3. Write `plan/roadmap.md` from the template. Every row starts `planned`.
4. Record the split in an ADR with `Decided by: agent` and the other splits you weighed.
5. Commit the roadmap on its own.

### Step 3: Pick the next feature

1. Read `plan/roadmap.md` again. The human may have changed it.
2. If a row is `active`, resume it. Hand it to the orchestrator's resume detection.
3. Otherwise take the first `planned` row. If none remains, go to Step 6.
4. Before the start, check the row against the north star's Limits. If it breaks one, take the north-star conflict stop.
5. Run `node ravintio-north-star/scripts/run-start.mjs {feature-id}`. It sets the row to `active`, adds the change-log line, and opens P0. Commit the paths it prints.

### Step 4: Run the feature

Load the `ravintio-orchestrator` skill and run P0 for the row's feature id. The orchestrator drafts the brief from the row and the north star, confirms the design itself, and routes P1 to P4. No phase stops for the human. Exception stops still apply.

You may add, split, reorder, or drop `planned` rows when a feature teaches you something. Log each change in the roadmap change log with its reason. Commit it with the feature.

### Step 5: Merge and reset

Ship raises the PR and waits for CI. Then:

1. Run `node ravintio-north-star/scripts/ci-wait.mjs checks {sha} --repo {owner}/{repo}` (ADR-0025). It reads `gh api repos/{owner}/{repo}/commits/{sha}/check-runs` and waits while any run has the status `queued` or `in_progress`. It exits 0 when every run passes, 1 when one fails, and 3 on time-out. Run it in the foreground with a `timeout` of 600000. If the call ends on the time limit, run it again.
2. If no check run starts within 10 minutes, the script exits 3. Stop: `P4 Ship: Blocked: no CI check run started for PR #{n} within 10 minutes.`
3. A failed check counts as a failing check. Fix it on the branch, push, and wait again. After 5 attempts, take the 5-attempt stop.
4. When every check passes, merge with one allowed shape, as a command on its own:
   - `gh pr merge {n} --squash --delete-branch`
   - `gh api -X PUT repos/{owner}/{repo}/pulls/{n}/merge -f merge_method=squash` where the host refuses `gh pr`
5. If the merge fails, stop: `P4 Ship: Blocked: merge of PR #{n} failed with {exact error}.`
6. Cut the next branch from `origin/main` (ADR-0008, ADR-0016):
   - First wait for the PR's close run to end, for up to 5 minutes, with `node ravintio-north-star/scripts/ci-wait.mjs close {sha} --repo {owner}/{repo}`. It lists the runs with `gh api repos/{owner}/{repo}/actions/runs?head_sha={sha}`. The close run is the latest run on that head, and it holds the `cleanup-branch` job. Never push before it ends, because the job can delete the new push. If the script exits 3, run it once more, then stop.
   - Run `git fetch --prune origin`.
   - Where the host allows new branches, check out `feat/{next-feature-id}` from `origin/main`.
   - Where the host allows one push branch only, run `node ravintio-north-star/scripts/branch-reset.mjs {branch}` (ADR-0021). It refuses a dirty tree, fetches with `--prune`, and pushes by the remote state. A bare-remote test covers both paths. The script runs these steps. Reset with `git checkout -B {branch} origin/main`. Then check the remote with `git ls-remote --heads origin {branch}`:
     - If the branch exists, push with `git push --force-with-lease origin {branch}`. Use this command for this case only.
     - If CI deleted the branch, push with `git push -u origin {branch}` and no force.
   - Before the next PR, run `git ls-remote --heads origin {branch}` again. If the branch is gone, push with `-u` again.
7. Run `node ravintio-north-star/scripts/post-squash.mjs {feature-id} {n} {sha} --repo {owner}/{repo}` from the repo root (ADR-0025). It writes the records in items 7 and 8, and exits 2 with no change if a read or check fails. Commit them on the new branch in one commit. They ship with the next feature.
   - Set the row to `shipped` with the PR link. Add a change-log line.
8. The post-PR records, which the script writes:
   - Append `Merged: PR #{n} ({closed_at})` to the archived build log of the feature.
   - Read the PR's CI run with `gh api repos/{owner}/{repo}/actions/runs?head_sha={sha}`. Take the earliest run on that head. The PR close starts a later run that holds only the branch cleanup. Append `CI duration: {seconds}s (run {run-id}, {ISO-8601 timestamp})`, with the seconds from `run_started_at` to `updated_at`. If the call returns no run, write no marker.
   - Set the `**PR:**` field of the feature's changelog in `plan/changelog/` to the PR link.
   - Close the P4 block at the merge time with `node ravintio-north-star/scripts/build-log-close.mjs {archived build log} --end {merge time}`. Take the merge time from the PR's `closed_at`, which matches the squash time. A command that names the other time field trips `merge-guard`. The script sets the P4 `End`, P4 `Wall clock`, and `Total wall clock`, with their seconds rows where they exist. It appends a `P4 closed:` line (ADR-0020).

Go back to Step 3.

### Step 6: Loop end

When no `planned` or `active` row remains:

1. Write `plan/north-star-report.md` from the template. Source every row from the roadmap, the archives, `docs/adr/`, and the backlog. Never infer a number.
2. Set `status: achieved` in `plan/north-star.md`.
3. Commit both, raise a PR, and merge it as in Step 5.
4. Write the downloadable report from `ravintio-north-star/templates/north-star-review-report.template.md` (ADR-0022). Source each number as the template says. Save it in the scratchpad as `north-star-{goal-slug}-report.md`, lowercase and hyphenated. Offer it to the human as a download. `plan/north-star-report.md` stays the repo record.
5. Print `hh:mm Supervise: Complete: north star achieved. Report: plan/north-star-report.md` and stop.

The human restarts the loop by extending the goal and setting `status: active`.

## Context

Each feature archives its work at ship, so the next feature starts from files. After a context reset, resume detection and this skill restart the loop from `plan/north-star.md`, `plan/roadmap.md`, and the build log.
