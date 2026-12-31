// req-003-feature-pr-records: no PR holds records alone (feature 0000105, ADR-0080).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK, runScript, tempDir } from "./helpers.mjs";

const read = (f) => readFileSync(join(PACK, f), "utf8");
const SKILL = "skills/ravintio-north-star/SKILL.md";

test("req-003-feature-pr-records: the loop end writes its records before the last push", () => {
  const text = read(SKILL);
  assert.doesNotMatch(text, /opens a PR for records alone/);
  assert.match(text, /rule: ns-no-records-pr/);
  const end = text.slice(text.indexOf("### Step 6"));
  assert.match(end, /before the push/);
  assert.doesNotMatch(end, /raise a PR/);
  assert.match(read("skills/ravintio-ship/SKILL.md"), /rule: ship-loop-end-records/);
  assert.match(read("skills/ravintio-orchestrator/references/orchestrator-light-discovery.md"), /Step 6/);
  assert.doesNotMatch(read("skills/ravintio-north-star/references/north-star-files.md"), /Raise the PR/);
});

test("req-003-feature-pr-records: a failed nightly run opens the next bundle", () => {
  const step3 = read(SKILL).split("### Step 3")[1].split("### Step 4")[0];
  assert.match(step3, /## Before the next bundle/);
  const steps = read("skills/ravintio-north-star/references/north-star-files.md").split("## Before the next bundle")[1];
  assert.match(steps, /records pending/);
  assert.match(steps, /ci-lanes\.mjs nightly/);
  assert.match(steps, /standards\/reference\/ci-lanes\.md/);
});

const ROW = "| 1 | 0000002-send | Send | sends | active | - |\n| 2 | 0000003-read | Read | reads | planned | - |\n";

function repo(t, archives) {
  const dir = tempDir(t);
  mkdirSync(join(dir, "plan/_archive"), { recursive: true });
  writeFileSync(join(dir, "plan/north-star.md"), '---\nstatus: "active"\n---\n# North Star\n\n## Goal\n\nA demo.\n');
  writeFileSync(join(dir, "plan/roadmap.md"), `# Roadmap\n\n| Order | Feature id | Title | Outcome | Status | PR |\n|---|---|---|---|---|---|\n${ROW}`);
  for (const name of archives) mkdirSync(join(dir, "plan/_archive", name));
  return dir;
}
const resume = (dir) => runScript("scripts/resume-detect.mjs", [], { cwd: dir }).stdout;

test("req-003-feature-pr-records: a merged row reads as records pending", (t) => {
  const out = resume(repo(t, ["0000002-send-2026-12-30"]));
  assert.match(out, /^roadmap: records pending: 0000002-send$/m);
  assert.match(out, /^roadmap: next feature: 0000003-read$/m);
  assert.doesNotMatch(out, /feature active/);
});

test("req-003-feature-pr-records: a running row still reads as active", (t) => {
  const open = repo(t, ["0000002-send-2026-12-30"]);
  mkdirSync(join(open, "plan/current"));
  writeFileSync(join(open, "plan/current/build-log.md"), "# Log\n");
  assert.match(resume(open), /^roadmap: feature active: 0000002-send$/m);
  // A longer id with the same start is another feature.
  assert.match(resume(repo(t, ["0000002-send-more-2026-12-30"])), /^roadmap: feature active: 0000002-send$/m);
});
