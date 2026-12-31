# CI lanes

## Version Log

| Version | Change Description | Date | Changed By |
|---|---|---|---|
| 1 | First version | 2026-12-31 | RAVINTIO agent |

---

## Purpose

Use these steps in a product repo to keep slow suites out of the PR run. The rule is `ci-lanes` in the [testing standards](../testing-standards.md).

---

## Move the slow jobs

1. Measure the jobs:

   ```sh
   node ravintio-north-star/scripts/ci-lanes.mjs measure --repo <owner/repo>
   ```

2. Read `## Quality bar` in `plan/north-star.md`.
3. If the script prints `Move nothing`, stop.
4. If the quality bar requires the tests on every PR, write an ADR in the product repo that records the exception. Then stop.
5. Copy `ravintio-north-star/templates/nightly-workflow.template.yml` to `.github/workflows/nightly.yml`.
6. Move each flagged job to the new file unchanged. Keep its score floors, client counts, and durations.
7. Remove each moved job from the PR workflow.
8. If a required-check list names a moved job, ask the human to remove it. Only the human changes that list.
9. After the merge, run the `measure` command again. Older runs stay in the figures until newer PR runs replace them.

## Check the nightly run

1. Read the latest result:

   ```sh
   node ravintio-north-star/scripts/ci-lanes.mjs nightly --repo <owner/repo>
   ```

2. If the script exits 1, make that failure the first row of the next bundle.
3. If the script exits 2, the read failed. Do not count it as a pass.

## Read the figures

- The script flags a job by its name. If a slow suite has another name, the script leaves it on the PR.
- The saving comes from job start and end times. If a kept job waits for a moved one, the real saving can be higher.
