# North-star reference: loop files

> Read this file before you write `plan/north-star.md`, `plan/roadmap.md`, or `plan/north-star-report.md`. The `ravintio-north-star` `SKILL.md` points here from its Pack Index.

## Files

| File | Owner | Purpose |
|------|-------|---------|
| `plan/north-star.md` | the human | The goal, limits, quality bar, status, and speed. Template: `ravintio-north-star/templates/north-star.template.md` |
| `plan/roadmap.md` | this skill | Ordered features and their status. Template: `ravintio-north-star/templates/roadmap.template.md` |
| `plan/north-star-report.md` | this skill | The final report. Template: `ravintio-north-star/templates/north-star-report.template.md` |

The agent may update `status` in `plan/north-star.md`, and `goal-next.mjs` may move a queued goal. When the human states a goal or a limit in chat, the agent writes it there. The agent changes nothing else in that file.

The human queues goals as bullets under `## Next goals`. The loop starts each one without a stop.

- **`north star missing`:** ask one question, then wait. `hh:mm Supervise: Question: Write the north star for this repo: the goal, any limits, and the quality bar.` Write the answer to `plan/north-star.md` from the template, and commit it.

## Before the next bundle

1. If the resume finding reads `roadmap: records pending: {id}`, run `gh api 'repos/{owner}/{repo}/pulls?state=closed&head={owner}:{branch}'` for its PR. If the PR merged, cut the next branch and run Step 5 item 7 with its number and `head.sha`. If it did not merge, go on from Ship Step 9.
2. Run `node ravintio-north-star/scripts/ci-lanes.mjs nightly --repo {owner}/{repo}`. If it exits 1, the fix is the first row of the next bundle.
3. If the repo has no `.github/workflows/nightly.yml` and no ADR on CI lanes, follow `ravintio-north-star/standards/reference/ci-lanes.md`. A move is a feature of the next bundle.

## Next goal

`goal-next.mjs` moved a queued goal into the goal and printed it. Add its bundle rows to the roadmap, and commit both files on the current branch, so its PR carries them. After the merge, go back to Step 3. Write no report between goals.

## Loop end after a re-measure row

If the last shipped row is a re-measure, draft the records in one call after the merge record. Run `node ravintio-north-star/scripts/remeasure-draft.mjs {feature-id} --pr {n} --body {file}` (ADR-0073). Keep `{file}` in the scratchpad.

- The script appends the re-measure section to `plan/token-baseline.md`.
- It adds the run's rows, the `**Achieved:**` time, and the results bullets to `plan/north-star-report.md`.
- It writes the loop-end PR body to `{file}`.

Fix each `Review:` line it prints, then commit the records on the next bundle's branch. They ship in its PR. If the script exits 2, write the records by hand.

## Downloadable report

Write it from `ravintio-north-star/templates/north-star-review-report.template.md`. Source each number as the template says. Save it in the scratchpad as `north-star-{goal-slug}-report.md`, lowercase and hyphenated. Offer it to the human as a download. `plan/north-star-report.md` stays the repo record.
