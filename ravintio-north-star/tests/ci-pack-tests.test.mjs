// req-001-pack-tests-job and req-002-workflow-copy-and-live-run: CI runs the
// pack suite on every open or updated PR (feature 0000029).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PACK } from "./helpers.mjs";

const workflow = () => readFileSync(join(PACK, "hooks/ravintio.yml"), "utf8");

// The text of one top-level job, from its key to the next two-space key or comment.
function job(text, name) {
  const lines = text.split("\n");
  const start = lines.indexOf(`  ${name}:`);
  assert.ok(start >= 0, `the workflow has a ${name} job`);
  let end = start + 1;
  while (end < lines.length && !/^ {2}[#\w-]/.test(lines[end])) end++;
  return lines.slice(start, end).join("\n");
}

test("req-001-pack-tests-job: the pack-tests job runs the pack suite", () => {
  const j = job(workflow(), "pack-tests");
  assert.match(j, /uses: actions\/checkout@[0-9a-f]{40} # v4/);
  assert.match(j, /persist-credentials: false/);
  const runs = [...j.matchAll(/run: (.+)/g)].map((m) => m[1].trim());
  assert.equal(runs.at(-1), "node --test ravintio-north-star/tests/*.test.mjs");
});

test("req-001-pack-tests-job: the job skips the close event and reads the repo only", () => {
  const j = job(workflow(), "pack-tests");
  assert.match(j, /if: github\.event_name == 'pull_request' && github\.event\.action != 'closed'\n/);
  assert.match(j, /permissions:\n\s+contents: read\n/);
  assert.doesNotMatch(j, /: write/);
});

// A repo with no workflow copy has nothing to compare, so the test skips.
const COPY = join(PACK, "..", ".github/workflows/ravintio.yml");

test("req-002-workflow-copy-and-live-run: the repo workflow matches the pack file", { skip: !existsSync(COPY) }, () => {
  assert.equal(readFileSync(COPY, "utf8"), workflow());
});
