// Bundles, the goal queue, the lead-time script, and lean records (feature 0000103, ADR-0079).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK, runScript, tempDir } from "./helpers.mjs";

const read = (f) => readFileSync(join(PACK, f), "utf8");

test("req-001-bundles: the loop runs one bundle at a time and builds it with subagents", () => {
  const skill = read("skills/ravintio-north-star/SKILL.md");
  assert.match(skill, /\*\*One bundle at a time\.\*\*/);
  assert.doesNotMatch(skill, /One feature at a time/);
  assert.match(read("skills/ravintio-north-star/references/north-star-roadmap.md"), /rule: ns-bundle-rows/);
  assert.match(read("standards/agent-dispatch-standards.md"), /rule: ob-bundle-branch/);
});

test("req-001-bundles: the testing standard keeps slow suites out of the PR", () => {
  const lanes = read("standards/testing-standards.md").split("rule: ci-lanes")[1] ?? "";
  for (const word of ["mutation", "soak", "nightly", "timeout-minutes"]) assert.ok(lanes.includes(word), word);
});

const north = (queue) => `---\ntitle: "North Star"\nstatus: "achieved"\nspeed: "fast"\n---\n# North Star\n\n## Goal\n\nBuild a board.\n\n## Next goals\n\n${queue}\n\n## Limits\n\nNone.\n`;

function queueRepo(t, queue) {
  const dir = tempDir(t);
  mkdirSync(join(dir, "plan"));
  const path = join(dir, "plan/north-star.md");
  writeFileSync(path, north(queue));
  return { dir, path };
}

test("req-002-goal-queue: the first queued goal joins the goal and the rest stay", (t) => {
  const { dir, path } = queueRepo(t, "- Add voice chat.\n  Keep it under 200 ms.\n- Export to PDF.");
  const r = runScript("scripts/goal-next.mjs", [], { cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(path, "utf8");
  const [goal, rest] = text.split("## Next goals");
  assert.match(goal, /Build a board\.\n\nThen: Add voice chat\. Keep it under 200 ms\.\n/);
  assert.match(goal, /^status: "active"$/m);
  assert.doesNotMatch(rest, /voice/);
  assert.match(rest, /- Export to PDF\./);
  assert.match(rest, /## Limits\n\nNone\./);
});

test("req-002-goal-queue: the last goal leaves None, and an empty queue changes nothing", (t) => {
  const { dir, path } = queueRepo(t, "- Export to PDF.");
  assert.equal(runScript("scripts/goal-next.mjs", [], { cwd: dir }).status, 0);
  const text = readFileSync(path, "utf8");
  assert.match(text, /## Next goals\n\nNone\.\n\n## Limits/);
  assert.equal(runScript("scripts/goal-next.mjs", [], { cwd: dir }).status, 3);
  assert.equal(readFileSync(path, "utf8"), text);
});

// 0000110 REQ-002: the move skips code fences and keeps every other byte (ADR-0081).
const FENCED = "- Add a chart.\n  ```md\n- not a goal\n  ## Not a heading\n  ```\n- Export to PDF.";

test("req-002-goal-move: a heading or bullet in a code fence is text", (t) => {
  const { dir, path } = queueRepo(t, FENCED);
  const before = readFileSync(path, "utf8").replace("Build a board.", "Build a board.\n\n```md\n## Next goals\n\n- fake\n```");
  writeFileSync(path, before);
  const r = runScript("scripts/goal-next.mjs", [], { cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(path, "utf8");
  assert.ok(text.includes("- fake\n```\n\nThen: Add a chart.\n```md\n- not a goal\n## Not a heading\n```\n\n## Next goals\n\n- Export to PDF.\n\n## Limits"), text);
  assert.match(r.stdout, /^goal-next: Add a chart\.$/m);
  assert.match(r.stdout, /^Queued: 1$/m);
});

test("req-002-goal-move: a CRLF file keeps CRLF and its other bytes", (t) => {
  for (const queue of ["- Add café mode.\n  Keep it.\n- Export to PDF.", "- Add café mode."]) {
    const { dir, path } = queueRepo(t, queue);
    writeFileSync(path, readFileSync(path, "utf8").replaceAll("\n", "\r\n"));
    const r = runScript("scripts/goal-next.mjs", [], { cwd: dir });
    assert.equal(r.status, 0, r.stderr);
    const text = readFileSync(path, "utf8");
    assert.doesNotMatch(text, /[^\r]\n/);
    assert.match(text, /\r\n\r\nThen: Add café mode\./);
    assert.match(text, /^status: "active"\r$/m);
    assert.match(text, /## Limits\r\n\r\nNone\.\r\n$/);
    assert.match(r.stdout, /café/);
  }
});

test("req-002-goal-move: a fence with no end exits 2 and changes nothing", (t) => {
  const { dir, path } = queueRepo(t, "- Export to PDF.");
  const before = readFileSync(path, "utf8").replace("Build a board.", "Build a board.\n\n```md");
  writeFileSync(path, before);
  const r = runScript("scripts/goal-next.mjs", [], { cwd: dir });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /fence/);
  assert.equal(readFileSync(path, "utf8"), before);
});

test("req-002-goal-queue: the template holds the queue and defaults to fast", () => {
  const t = read("templates/north-star.template.md");
  assert.match(t, /^## Next goals$/m);
  assert.match(t, /^speed: "fast"$/m);
  assert.match(read("skills/ravintio-north-star/SKILL.md"), /goal-next\.mjs/);
});

const log = (day) => `| Pipeline start | \`${day}T10:00:00Z\` |

### P0: Discovery
| Start | \`${day}T10:00:00Z\` |
| End | \`${day}T10:10:00Z\` |
- Complete: P0 (${day}T10:10:00Z)
### P4: Ship
| Start | \`${day}T11:10:00Z\` |
| End | \`${day}T11:20:00Z\` |
- Merged: PR #1 (${day}T11:20:00Z)
- CI duration: 20s (run 1, ${day}T15:00:00Z)
`;

function archives(t) {
  const dir = tempDir(t);
  for (const [id, day] of [["0000001-one", "2026-12-01"], ["0000002-two", "2026-12-05"]]) {
    mkdirSync(join(dir, `${id}-${day}`));
    writeFileSync(join(dir, `${id}-${day}`, "build-log.md"), log(day));
  }
  return dir;
}

test("req-003-lead-time: a row holds lead, active, idle, and the Ship share", (t) => {
  const r = runScript("scripts/lead-time.mjs", [archives(t)]);
  assert.equal(r.status, 0, r.stderr);
  // 80 minutes to the merge, with one 60-minute gap. Ship took 10 of the 20 active minutes.
  assert.match(r.stdout, /\| 0000001-one-2026-12-01 \| 80 \| 20 \| 60 \| 50% \|/);
  assert.match(r.stdout, /Goal to merge: 97\.3 hours across 2 runs/);
});

test("req-003-lead-time: --since filters the runs, and a folder with no log exits 1", (t) => {
  const dir = archives(t);
  const r = runScript("scripts/lead-time.mjs", [dir, "--since", "2026-12-03"]);
  assert.doesNotMatch(r.stdout, /0000001/);
  assert.match(r.stdout, /0000002/);
  assert.equal(runScript("scripts/lead-time.mjs", [tempDir(t)]).status, 1);
});

function planDir(t, track) {
  const dir = tempDir(t);
  mkdirSync(join(dir, "requirements"));
  writeFileSync(join(dir, "design.md"), `# Design\n\n## Feature\n- Track: ${track}. Reason.\n\n## Scope\n- In: x\n`);
  writeFileSync(join(dir, "requirements/req-001-x.md"), "**Source:** US-001\n");
  return dir;
}

test("req-004-lean-records: only a light run may leave out the story map", (t) => {
  const light = runScript("scripts/consistency-check.mjs", [planDir(t, "light")]);
  assert.doesNotMatch(light.stdout, /story-map\.md: missing/);
  const full = runScript("scripts/consistency-check.mjs", [planDir(t, "full")]);
  assert.match(full.stdout, /story-map\.md: missing/);
});

test("req-004-lean-records: batched markers print a note and never fail the log", (t) => {
  const path = join(tempDir(t), "build-log.md");
  const lines = ["U1", "U2", "U3"].map((u) => `- RED: ${u} (2026-12-06T00:00:00Z)`).join("\n");
  writeFileSync(path, readFileSync(join(PACK, "tests/fixtures/0000014-build-log.md"), "utf8") + `\n${lines}\n`);
  const r = runScript("scripts/build-log-check.mjs", [path]);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /note: Batched markers: 3 units/);
});

test("req-004-lean-records: a record fault is not a stop", () => {
  assert.match(read("skills/ravintio-orchestrator/references/orchestrator-exception-stops.md"), /rule: stops-record-fault/);
});
