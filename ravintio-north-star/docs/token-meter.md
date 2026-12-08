---
title: "Token meter"
summary: "The script that reports a run's input tokens per build-log phase from the Claude Code session transcripts."
status: "active"
version: "0.1.0"
---
# Token meter

`ravintio-north-star/scripts/token-meter.mjs` reports the input tokens of one pipeline run, per build-log phase and in total.

## Commands

- `node ravintio-north-star/scripts/token-meter.mjs {build-log}` reads the transcripts of the project in the working directory.
- `node ravintio-north-star/scripts/token-meter.mjs {build-log} --transcripts {dir}` reads the transcripts in `{dir}`.
- Add `--json` to get the same numbers as JSON.
- Add `--until {ISO-8601 UTC}` to count the work after the merge. Responses after the latest phase End count under a `post-merge` row, up to that time (ADR-0056).

The build log is `plan/current/build-log.md` during a run, or the archived log after ship.
Run the meter on the archived log after the merge to count P4 as well.
`plan/token-baseline.md` holds the baseline that each token cut compares against.
Each re-measure adds a section below the baseline in that file.
Each re-measure also compares the mean tokens per response with the baseline (ADR-0044).
Each re-measure starts after `/clear`, so no compacted summary inflates the mean (ADR-0047).
Each re-measure passes the next run's Pipeline start as `--until`. After the last run, it passes the time of the loop-end line.
Each re-measure records the total with and without `--until`, so it still compares with the records made before ADR-0056.
Two matching re-measures in a row show the spread between runs of the same change (ADR-0048).
Each re-measure plan names `U1 (living docs)` with `none` in its Writes cell because the run changes no doc (ADR-0053).

## What the script does

1. It reads the Pipeline start and the Start and End of each phase block from the build log. An End of `pending` reads as now.
2. It reads every `*.jsonl` file in the transcript folder and in each `{session}/subagents/` folder.
3. It keeps each `assistant` response with a `message.usage` field, and counts each `message.id` once.
4. It skips each response outside the run window. The window runs from the Pipeline start to the latest End.
5. It places each remaining response in the phase whose Start and End hold its timestamp. A response in the window but in no phase counts under `between phases`.
6. It prints one row per phase and a `Total` row. The `between phases` row appears only when it holds a response.

The default folder is `~/.claude/projects/{slug}`. The slug is the working directory with each `/` and `.` replaced by `-`.

## Columns

| Column | Source field |
|--------|--------------|
| Uncached | `input_tokens` |
| Cache read | `cache_read_input_tokens` |
| Cache write | `cache_creation_input_tokens` |
| Total | The sum of the three columns before it |
| Responses | The count of distinct `message.id` values |

## Limits

- The output shows counts only. It never shows message text.
- The script counts every session in the folder that writes inside the run window. Run one session per project during a measured run.
- A response count of 0 for a phase that ran can mean the transcript format changed.

## Exit codes

| Code | Meaning |
|------|---------|
| 0 | The script printed the report |
| 2 | The script cannot read the build log or the folder, you gave no build log, `--transcripts` has no value, or the log has no readable Pipeline start |
